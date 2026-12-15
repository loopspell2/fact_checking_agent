# Subtask: JSON Cleanup, Key Normalization & Zod Validation

**Module:** `llmClient.js`  
**Goal:** Guarantee every structured LLM response matches the expected schema before downstream modules use it.

## What It Does
1. Strips accidental markdown code fences (` ```json ... ``` `) and leading/trailing text around `{...}` or `[...]` when parsing JSON.
2. Normalizes mixed-case/spaced keys from the prompt specs (e.g., `"Claim ID"` / `"claimId"` / `"claim_id"`, `"Verdict"` / `"verdict"`, `"Confidence"` / `"confidence"`, `"Reasoning"` / `"reasoning"`).
3. Validates the normalized payload with a caller-supplied `zod` schema; if validation fails, triggers a retry (up to `maxRetries`).

## Why It Matters
- LLMs occasionally wrap JSON in markdown or vary key casing; normalizing + validating inside `llmClient.js` keeps downstream stages clean and crash-free.
