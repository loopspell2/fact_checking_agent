# Fact-checking agent

Given an input passage, fact-check it.
Use model internal data plus majority voting.

- Correctness >>> even under partial failure and non-determinism.

- **Input English article:** 5 to 30 verifiable factual claims
- **checking fact =>** model's own knowledge.
  - **extension:** web search + maturity (prerequisite to be covered in session 2.)

- One article per minute. Assume it has 20 claims.
- **Peak load:** 10 articles.
- **Output:** `supported`, `refuted`, `unverifiable`
  - confidence score `[0, 1]`, a short justification source votes.

## Practical use cases

1. Medical symptom -> urgent, non-urgent
2. Code bug severity rating
3. Sentiment on ambiguous text
4. Data labeling and classification
5. Content moderation
6. Financial data extraction (extracting revenue)

## Solutioning

### 1. Functional and non-functional requirements

- **Functional requirements**
  1. Identify atomic checkable claim (not opinion)
  2. Low confidence score = unverifiable.
  3. Idempotent per article hash
     identical output.
  4. No starvation.

- **Non Functional requirements**
  1. not latency critical
  2. article per minute. assumtion 20 claim
  3. peak load, 10 articles
  4. P50 of 20-claim article: `< 90 seconds`
     P90 of 20-claim article: `< 3 minutes`
     Dominated by LLM inference time.

     - `3 simple * 20 claims = 60 LLM calls`
     - `3-way parallelism: 60 / 2 = 20 - 40 seconds`

- **Brainstorming**
  - Correctness: what is a factual claim, not any opinion
  - Latency
  - Cost: as minimum as possible
  - Availability
  - One duplicate claim
  - Multi-pass

### 2. Number crunching, LLM call per article

- LLM call per article = `1 extraction + n claims × k samples + 1 synthesis`
- For `n = 20, k = 3`, LLM calls = `1 + 3 × 20 + 1 = 62 calls`.
- for 10 concurrent articles, `620 calls`

### 3. Capacity estimation - storage

- Article metadata = `500 MB`.
- Claim: `n × 1 kB` -> Text board justification `20 × 1 = 20 GB`.
- Raw LLM response
  - `k` response per client: `2 KB` each
  - `60 × 2 = 120 KB`
- Total per article = `140 KB`.
- `1000 articles per day = 140 KB × 1000 = 140 MB per day`.

### 4. High-level design and pipeline

![alt text](<Screenshot 2026-12-12 013552.png>)

Pipeline has four logical components:
1. Article ingestion
2. Claim extraction
3. Verification by voting
4. Synthesis

### 5. Agentic loop pseudocode

![alt text](<Screenshot 2026-12-12 013701.png>)

### 6. Non-functional guarantee and pessimism

1. State management, checkpoint, and resume: make verification idempotent.
2. Backpressure, `429`, exponential backoff with jitter.
3. Failure mode: default unverifiable or more than 60% done -> show confidence and pick final verdict.

### 7. Prompts

#### 1. Claim Extraction Prompt

```text
You are a precise fact-seeking assistant.
Given the following article, extract every atomic verifiable factual claim.
Rules :
- include only objective, checkable facts ( names, dates, numbers, events, attributions)
- Exclude opinions, predictions, rhetorical questions, tautologies
- Each claim must be self-contained -- do not use pronouns that refer outside the claim.
- Return only a JSON array. No preamble. No markdown fences.
Schema:
[
    {
        Claim ID: "<UUID>",
        text: "<the claim as a standalone sentence>"
        span_start: <character offset in original article>
        span_end: <character offset in original article>
    }
]

Articles:
{{article_text}}
```

#### 2. verification Prompt

```text
You are a fact-checking agent with broad world knowledge.
Evaluate the following claim and return a verdict.
Claim: {{Claim text}}

Verdicts:
1. Supported: the claim is accurate based on your knowledge.
2. Refute it: the claim is demonstrably false based on your knowledge
3. unverifiable: you lack sufficient knowledge to evaluate the claim, or it is ambiguous.

Rules:
- Do not hedge -- Pick the single best verdict.
- If you are uncertain prefer unverifiable over low confidence, supported, or refuted.
- Return only valid JSON. No preamble. No markdown fences.

Schema:{
    Verdict: "Supported" | "Refuted" | "Unverifiable",
    Confidence: <Float 0.0 to 1.0>,
    Reasoning: "<One to three sentences explaining your verdict>"
}
```

#### 3. Report synthesis Prompt

```text
You are a fact-checking editor writing a summary of findings.
Below is an article followed by the verified verdict for each factual claim extracted from it.

Your job is to write a 2-4 sentence summary paragraph for a reader who wants to know:
- how many claims were checked
- how many were supported, refuted, or verifiable
- which reputed or unverifiable claims are most significant.

Rules:
- Do not re-educate any verdict -- treat all verdicts as final.
- Do not quote the article verbatim.
- be concise and natural in tone.
- Return only the summary paragraph. No preambles.

Articles:
{{article_text}}

Verdicts:
{{verdicts_json}}
```