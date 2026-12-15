# Fact-Checking Agent — System Design

> **Source specification:** [Fact_Checking_Agent.md](./Fact_Checking_Agent.md)
> **Design principle:** *Correctness above all — even under partial failure and non-determinism.*

---

## 1. Overview & Goal

Given an English input article (typically **5 to 30 verifiable factual claims**), the Fact-Checking Agent verifies each factual claim using the LLM's internal knowledge combined with **independent majority voting** (`K` samples per claim), and produces:

1. **Per-claim verdicts:** `Supported`, `Refuted`, or `Unverifiable`
   - Confidence score in `[0, 1]`
   - Short justification
   - Individual source votes (`K` samples)
2. **Executive summary:** A concise 2–4 sentence human-readable report summarizing findings without altering any verdict.

> **Out of scope (Session 2 extension):** Live web search / external retrieval grounding. This agent relies on model internal knowledge + multi-sample voting.

---

## 2. Requirements

### 2.1 Functional Requirements
1. **Atomic factual claims only:** Extract standalone, checkable facts (names, dates, numbers, events, attributions). Exclude opinions, predictions, rhetorical questions, and tautologies. No unresolved pronouns.
2. **Conservative uncertainty:** Low confidence, ambiguous claims, or insufficient votes default to `Unverifiable` rather than guessing `Supported` or `Refuted`.
3. **Idempotency per article hash:** Identical input articles produce identical output from the checkpoint store without re-running LLM calls.
4. **No starvation:** Bounded batch concurrency and fair task scheduling across claims/samples.

### 2.2 Non-Functional Requirements
- **Latency targets (20-claim article):**
  - P50: `< 90 seconds`
  - P90: `< 3 minutes`
  - **System bottleneck:** Memory & network-I/O bound (`mem` + `ntw` in architecture diagram), dominated by LLM inference latency.
  - Default **`BATCH_SIZE = 3`** (`3`-way parallelism from spec, configurable via `--batch-size`), keeping `60` verification calls within ~20–40 seconds.
- **Throughput & peak load:** Baseline 1 article/min (~20 claims); peak 10 concurrent articles (`620` calls).
- **Cost & availability:** Minimize redundant calls (idempotency + checkpoint resume); avoid failing whole articles on partial LLM errors.
- **Duplicate prevention:** Deduplicate identical or overlapping claims during extraction.
- **0-claim edge case:** If an article contains only opinions and 0 verifiable claims, skip verification cleanly and synthesize a summary noting 0 verifiable claims were found.

---

## 3. Capacity & Call Math

### 3.1 LLM Calls per Article
$$\text{Total calls} = 1\text{ (extraction)} + (n\text{ claims} \times k\text{ samples}) + 1\text{ (synthesis)}$$

- For `n = 20` claims and `k = 3` samples:
  `1 + (20 × 3) + 1 = 62 calls`
- At peak load (10 concurrent articles):
  `62 × 10 = 620 calls`

### 3.2 Storage Estimation (per `docs/Fact_Checking_Agent.md`)
- Claims & justifications: ~`20 KB` (`~1 KB` per claim)
- Raw LLM vote responses: `60 × ~2 KB = ~120 KB`
- **Total per article:** ~`140 KB`
- **At 1,000 articles/day:** ~`140 MB/day`

---

## 4. High-Level Architecture & Pipeline

Matches the architecture in [Screenshot 2026-12-12 013552.png](./Screenshot%202026-12-12%20013552.png) and [Screenshot 2026-12-12 013701.png](./Screenshot%202026-12-12%20013701.png):

```mermaid
flowchart TD
    U["Users / CLI Requests"] --> A["1. Article Ingestion<br/>Normalize text & compute SHA-256 article_id"]
    A --> B{"2. Store / Idempotency Check<br/>store.get(article_id).status == DONE?"}
    B -- Yes --> Z["Return Saved Report Immediately"]
    B -- No --> Q1["Article / Job Queue<br/>(FIFO + Fair Scheduling, No Starvation)"]

    Q1 --> W1["Worker Stage 1 & 2: Get Article & Extract Claims<br/>(1 LLM call, temp = 0, skip if already saved)"]
    W1 --> DB1["3. Store Claims in Checkpoint Store<br/>status = VERIFYING"]

    DB1 --> Q2["Verification Task Queue<br/>Enqueues (claim, sampleIndex) tasks<br/>Fair round-robin across articles + bounded concurrency"]
    Q2 --> W2["4. Check Factual Correctness (Workers)<br/>K independent samples (temp > 0, NO shared history)<br/>Backpressure pause + exponential backoff + jitter on 429"]
    W2 --> DB2["Checkpoint Each Completed Sample"]

    DB2 --> W3["Vote Aggregator<br/>Majority vote + >=60% completion check + pessimism rules"]
    W3 --> DB3["Save Verdicts in Store<br/>status = AGGREGATING"]

    DB3 --> W4["5. Synthesis Worker (1 LLM call, temp = 0)<br/>2-4 sentence summary treating verdicts as final"]
    W4 --> DB4["6. Done / Save Final Report in Store<br/>status = DONE"]
    DB4 --> Z
```

### Why Use a Queue (`queue.js`)?
1. **No starvation (Functional Requirement #4):** If Article A has 30 claims and Article B arrives right after with 5 claims, a fair queue (round-robin across queued articles/jobs + bounded worker pool) ensures Article B isn't stuck waiting forever behind Article A.
2. **Backpressure & rate-limit safety (Peak Load = 10 articles / 620 calls):** Instead of firing 620 LLM requests at once and getting flooded with `429` errors, the queue caps in-flight worker concurrency (`BATCH_SIZE`) and applies a shared cooldown pause when rate limits occur.
3. **Decoupled pipeline stages:** Ingestion immediately enqueues work and checks idempotency against the Store, while workers pull tasks cleanly and checkpoint after every stage.

### Why Independent Samples (`temp > 0`, No Shared History)?
- **Facts converge, hallucinations scatter:** If `K` independent calls (`temperature > 0`, fresh prompt per call) agree on a verdict, confidence is high. If they disagree or scatter, the aggregator flags the claim as `Unverifiable`.
- Sharing conversation history would anchor later votes to the first vote and defeat majority voting.

### Homogeneous vs. Heterogeneous Voting (`HOMOG` vs. `HET` in Diagram)
- **Homogeneous mode (Current implementation):** All `K` independent votes run on the configured Gemini model (`GEMINI_MODEL`) with equal weight (`1.0`).
- **Heterogeneous mode (Architectural extension):** As shown in the architecture diagram (`gpt | claude | kimi` → `weighted`), `aggregator.js` will accept an optional per-vote `weight` (default `1.0`) so different models with different reliability weights can plug in without changing aggregation logic.

---

## 5. State Machine & Checkpoint Recovery

Each article is persisted at `logs/fact_checking_agent/store/<article_id>.json` and moves through four lifecycle states:

```mermaid
stateDiagram-v2
    [*] --> EXTRACTING: New article_id
    EXTRACTING --> VERIFYING: Claims extracted & saved
    VERIFYING --> VERIFYING: Individual sample votes saved
    VERIFYING --> AGGREGATING: Verdicts aggregated & saved
    AGGREGATING --> DONE: Summary synthesized & saved
    DONE --> DONE: Cache hit (idempotent return)
```

### Resume Rules on Failure / Restart
- **`DONE`:** Return saved `report` immediately (0 LLM calls).
- **`AGGREGATING`:** Skip extraction & verification; run synthesis only.
- **`VERIFYING`:** Skip extraction; run only missing `(claimId, sampleIndex)` pairs.
- **`EXTRACTING`:** Start from claim extraction.

---

## 6. Module Design (`experiments/fact_checking_agent/`)

| File | Responsibility |
| :--- | :--- |
| `store.js` | SHA-256 `article_id` hashing, atomic JSON checkpoint read/write/clear, state lifecycle management. |
| `queue.js` | In-process fair task queue (`FIFO` / round-robin across articles so no job starves), bounded worker pool (`BATCH_SIZE`), and shared backpressure cooldown on `429`. |
| `llmClient.js` | Wrapper over `src/lib/gemini.js` with `429`/transient retry using exponential backoff + full jitter, markdown-fence stripping, `zod` schema validation, and token/latency tracking. |
| `claimExtractor.js` | Runs Claim Extraction prompt (`temp = 0`), validates schema, verifies/repairs `span_start` & `span_end` offsets against the original article, and deduplicates duplicate claims. |
| `verifier.js` | Builds `(claim, sampleIndex)` matrix (`K` samples, `temp > 0`), runs bounded parallel batches (`BATCH_SIZE`), skips completed samples on resume, and checkpoints each sample result safely. |
| `aggregator.js` | Aggregates votes per claim using majority voting + pessimism thresholds (`>= 60%` valid samples required, confidence floor, tie handling → `Unverifiable`). |
| `synthesizer.js` | Runs Report Synthesis prompt (`temp = 0`) using final verdicts + article text to produce a 2–4 sentence summary. |
| `articles.js` | Built-in sample English articles (mix of true facts, false claims, opinions, and obscure/unverifiable statements) for repeatable testing. |
| `reporter.js` | Console summary printer + Markdown report builder (compatible with `src/lib/runLogger.js`). |
| `index.js` | CLI entrypoint (`--article`, `--file`, `--all`, `--k`, `--batch-size`, `--temp`, `--force`, `--help`) supporting single or concurrent queued articles and logging runs. |

---

## 7. Data Schemas

### 7.1 Checkpoint Record (`<article_id>.json`)
```json
{
  "articleId": "sha256-hex",
  "status": "EXTRACTING | VERIFYING | AGGREGATING | DONE",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "config": { "model": "...", "k": 3, "verificationTemp": 0.5, "batchSize": 3 },
  "articleText": "...",
  "claims": [
    {
      "claimId": "uuid",
      "text": "Standalone factual sentence.",
      "spanStart": 0,
      "spanEnd": 28
    }
  ],
  "samplesByClaimId": {
    "<claimId>": [
      {
        "sampleIndex": 0,
        "ok": true,
        "verdict": "Supported | Refuted | Unverifiable",
        "confidence": 0.92,
        "reasoning": "1-3 sentences...",
        "latencyMs": 840,
        "tokens": { "inputTokens": 120, "outputTokens": 45, "totalTokens": 165 }
      }
    ]
  },
  "verdicts": [
    {
      "claimId": "uuid",
      "claimText": "...",
      "spanStart": 0,
      "spanEnd": 28,
      "finalVerdict": "Supported | Refuted | Unverifiable",
      "confidence": 0.91,
      "justification": "...",
      "completionRate": 1.0,
      "voteCounts": { "Supported": 3, "Refuted": 0, "Unverifiable": 0 },
      "votes": []
    }
  ],
  "report": {
    "articleId": "sha256-hex",
    "summary": "2-4 sentence summary paragraph...",
    "stats": {
      "totalClaims": 10,
      "supported": 6,
      "refuted": 2,
      "unverifiable": 2
    },
    "verdicts": [],
    "generatedAt": "ISO-8601"
  }
}
```

---

## 8. Reliability, Backpressure & Pessimism Rules

1. **Backpressure & Rate Limits (`429`):**
   - Bounded concurrency via `BATCH_SIZE` (default `3`, matching `3`-way parallelism in spec) prevents flooding the API.
   - Retryable errors (`429`, `503`, timeouts, network resets, or malformed JSON) retry up to `maxRetries` (e.g., `4`) with **exponential backoff + random jitter**:
     $$\text{delay} = \min(\text{maxDelay},\ \text{baseDelay} \times 2^{\text{attempt}}) \times (0.5 + \text{rand}())$$
2. **Partial Failure & Pessimism (`aggregator.js`):**
   - Each sample failure is isolated (`ok: false, error: ...`) and does **not** crash the batch.
   - **Minimum sample threshold (`>= 60%`):** Per spec (*"default unverifiable or more than 60% done -> show confidence and pick final verdict"*), if fewer than `60%` of the `K` samples succeeded (e.g., `< 2` out of `3`), the claim defaults to `Unverifiable`.
   - **Majority & tie rule (weighted):**
     - Sums vote weights (default `1.0` per sample in homogeneous mode) across valid votes.
     - Strict majority of successful votes wins (`Supported` or `Refuted`), **provided** average winning confidence meets the threshold (e.g., `>= 0.6`).
     - Ties (e.g., `1 Supported`, `1 Refuted`, `1 Unverifiable`) or low winning confidence (`< 0.6`) automatically fall back to `Unverifiable`.
3. **Prompt Contracts & Output Consistency:**
   - Prompts follow Section 7 of `docs/Fact_Checking_Agent.md`:
     - **Claim Extraction (`temp = 0`):** JSON array with `claim_id` (or `Claim ID`), `text`, `span_start`, `span_end`. Offsets are verified/repaired against `articleText`, and duplicate claims are removed.
     - **Verification (`temp > 0`):** JSON object with `Verdict` (`Supported` | `Refuted` | `Unverifiable`), `Confidence` (`0.0`–`1.0`), and `Reasoning` (1–3 sentences).
     - **Report Synthesis (`temp = 0`):** 2–4 sentence plain-text summary covering total claims checked, counts of Supported/Refuted/Unverifiable, and most significant Refuted/Unverifiable claims, treating all verdicts as final (fixes typos in source doc: *"re-evaluate"* instead of *"re-educate"*, *"refuted"* instead of *"reputed"*, *"unverifiable"* instead of *"verifiable"*).
   - Validation uses `zod` with case-insensitive key & verdict normalization (e.g., accepting both `"Verdict"` and `"verdict"`, `"Supported"` and `"supported"`) before rejecting malformed responses.

---

## 9. Step-by-Step Implementation Roadmap

1. **Step 1 — Checkpoint Store (`store.js`):** Article SHA-256 hashing + JSON state persistence & resume helpers.
2. **Step 2 — Fair Task Queue (`queue.js`) & Resilient LLM Client (`llmClient.js`):** Bounded concurrency queue with fair scheduling (no starvation) + backoff/jitter retries + strict JSON/Zod parsing.
3. **Step 3 — Claim Extractor (`claimExtractor.js`):** Extraction prompt, span validation, deduplication, and `VERIFYING` checkpoint.
4. **Step 4 — Parallel Verifier (`verifier.js`):** `K` independent `temp > 0` calls dispatched through `queue.js` with per-sample checkpointing.
5. **Step 5 — Vote Aggregator (`aggregator.js`):** Majority voting + 60% completion rule + pessimism fallback to `Unverifiable`.
6. **Step 6 — Report Synthesizer (`synthesizer.js`):** Summary prompt generating 2–4 sentence overview + `DONE` checkpoint.
7. **Step 7 — CLI, Sample Articles & E2E Test (`articles.js`, `reporter.js`, `index.js`, `package.json`):** Wire CLI (supporting single or multi-article queued runs), run live verification, and verify idempotency.
