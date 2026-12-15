# Subtask: Extraction Prompt & Schema Parsing

**Module:** `claimExtractor.js`  
**Goal:** Extract atomic, standalone verifiable factual claims from an article using `temp = 0`.

## What It Does
1. Builds the **Claim Extraction Prompt** from Section 7.1 of `docs/Fact_Checking_Agent.md`:
   - Include only objective, checkable facts (names, dates, numbers, events, attributions).
   - Exclude opinions, predictions, rhetorical questions, and tautologies.
   - Require each claim to be self-contained (no unresolved pronouns).
2. Calls `llmClient.generateJson(...)` at `temperature = 0` with a `zod` schema expecting an array of `{ claimId, text, spanStart, spanEnd }`.
3. Assigns a valid UUID (`crypto.randomUUID()`) if the model omits or returns a non-UUID `claimId`.

## Why It Matters
- Clean, standalone claims are critical so each downstream verifier call can judge a claim accurately without needing extra context.
