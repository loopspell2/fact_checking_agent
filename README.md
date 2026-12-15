# Fact-Checking Agent

A standalone TypeScript Fact-Checking Agent built for **Node.js v22+** native `.ts` execution. Given an English article, it extracts atomic verifiable factual claims, verifies each claim using **K independent Gemini samples** (`temperature > 0`, zero shared history), aggregates votes with conservative uncertainty rules, and synthesizes a concise 2–4 sentence executive summary.

> **Design specs:** [docs/Fact_Checking_Agent.md](./docs/Fact_Checking_Agent.md) and [docs/system_design.md](./docs/system_design.md)

---

## Key Capabilities

- **Atomic Claim Extraction (`temp = 0`):** Extracts standalone, self-contained factual claims (no unresolved pronouns, opinions, predictions, or rhetorical questions), repairs character offsets against the source article, and deduplicates near-identical claims.
- **Independent Majority Voting (`temp > 0`):** Runs `K` isolated single-claim verification calls per claim (`Supported`, `Refuted`, or `Unverifiable`) so true facts converge while hallucinations scatter.
- **Pessimism & Partial-Failure Safety:** Defaults a claim to `Unverifiable` if `< 60%` of samples succeed, votes have no strict majority (tie/split), or average winning confidence is `< 0.6`.
- **SHA-256 Idempotency & Checkpoint Resume:** Persists article state atomically across `EXTRACTING → VERIFYING → AGGREGATING → DONE`. Repeated runs of an identical article return the saved `DONE` report with `0` LLM calls; interrupted runs resume from the exact unfinished `(claimId, sampleIndex)` samples.
- **Fair Bounded Queue & `429` Backpressure:** Uses a round-robin scheduler across queued articles (`--all`) with bounded concurrency (`--batch-size`, default `3`), exponential backoff + jitter retries, and a shared cooldown gate on HTTP `429` responses.

---

## Prerequisites & Setup

- **Node.js:** `v22.18+` (verified on `v22.22.2` with native `.ts` type stripping)
- **API Key:** A Google Gemini API key

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from [.env.example](./.env.example) and set your key:
   ```dotenv
   GOOGLE_API_KEY=your_google_api_key_here
   GEMINI_MODEL=gemini-2.5-flash

   # Optional runtime defaults
   FACT_CHECK_K=3
   FACT_CHECK_BATCH_SIZE=3
   FACT_CHECK_TEMP=0.5
   ```
   *(Both `GOOGLE_API_KEY` and `GEMINI_API_KEY` are supported.)*

3. Verify strict TypeScript types:
   ```bash
   npm run typecheck
   ```

---

## Usage

Show CLI help and available built-in sample articles:
```bash
node src/index.ts --help
```

Run the default built-in sample (`mixed-tech-science`):
```bash
npm start
```

Run a specific built-in sample article:
```bash
node src/index.ts --article mixed-tech-science
node src/index.ts --article pronouns-duplicates
node src/index.ts --article pure-opinions
```

Run all built-in sample articles concurrently through the shared fair queue:
```bash
node src/index.ts --all --k 3 --batch-size 3 --temp 0.5
```

Fact-check a local `.txt` or `.md` file:
```bash
node src/index.ts --file path/to/article.txt
```

Bypass the cached `DONE` checkpoint and re-run from scratch:
```bash
node src/index.ts --article mixed-tech-science --force
```

### CLI Options

| Flag | Description | Default |
| :--- | :--- | :--- |
| `--article <id>` | Built-in sample article ID | `mixed-tech-science` |
| `--file <path>` | Local `.txt` or `.md` article file | — |
| `--all` | Queue all built-in sample articles concurrently | `false` |
| `--k <number>` | Independent verification samples per claim | `3` (or `FACT_CHECK_K`) |
| `--batch-size <num>` | Max concurrent LLM calls in the fair queue | `3` (or `FACT_CHECK_BATCH_SIZE`) |
| `--temp <number>` | Verification sampling temperature (`> 0`) | `0.5` (or `FACT_CHECK_TEMP`) |
| `--model <name>` | Gemini model override | `GEMINI_MODEL` or `gemini-2.5-flash` |
| `--force` | Clear existing checkpoint and re-run | `false` |
| `-h, --help` | Print usage instructions and exit | `false` |

---

## Project Structure

```text
fact_checking_agent/
├── docs/                     # Requirements, architecture diagrams, and module breakdowns
├── src/
│   ├── types.ts              # Shared TypeScript interfaces and pipeline contracts
│   ├── index.ts              # CLI entrypoint
│   ├── store/                # SHA-256 hashing, atomic JSON persistence, state lifecycle
│   ├── queue/                # Round-robin fair scheduler, bounded pool, 429 cooldown gate
│   ├── llm_client/           # Standalone @langchain/google-genai wrapper, JSON/Zod parser, retries
│   ├── claim_extractor/      # Extraction prompt (temp=0), span repair, deduplication
│   ├── verifier/             # Resume task builder, isolated prompt (temp>0), per-sample save
│   ├── aggregator/           # 60% completion check, weighted majority vote, pessimism rules
│   ├── synthesizer/          # Synthesis prompt (temp=0), stats & DONE report assembly
│   ├── articles/             # Built-in sample English article corpus
│   ├── reporter/             # Console summary printer, Markdown builder, run artifact logger
│   └── index/                # CLI argument parsing and end-to-end pipeline orchestration
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

---

## Output & Artifacts

All runtime data is written under `logs/fact_checking_agent/` (gitignored):

- **Checkpoints:** `logs/fact_checking_agent/store/<articleId>.json`
  Stores normalized article text, lifecycle `status`, extracted `claims`, per-sample `samplesByClaimId`, aggregated `verdicts`, and the final `report`.
- **Run Artifacts:** `logs/fact_checking_agent/runs/<timestamp>-<label>/`
  - `report.md` — Formatted Markdown report with metadata, summary, stats, and sample votes
  - `summary.json` — Structured summary metadata, counts, and per-claim verdicts
  - `responses.json` — Complete `FactCheckReport` including raw sample votes/errors
  - `terminal-output.log` — Captured terminal report output
