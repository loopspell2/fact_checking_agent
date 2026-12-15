# Subtask: Isolated Verification Prompt (`temp > 0`)

**Module:** `verifier.js`  
**Goal:** Evaluate each `(claim, sampleIndex)` independently with zero shared conversation history.

## What It Does
1. Renders the **Verification Prompt** from Section 7.2 of `docs/Fact_Checking_Agent.md` using only the single `claim.text`.
2. Calls `llmClient.generateJson(...)` with `temperature > 0` (default `0.5`) as a fresh single-turn request—no article history, no previous sample votes.
3. Validates the response against `{ verdict: "Supported" | "Refuted" | "Unverifiable", confidence: 0..1, reasoning: string }`.

## Why It Matters
- Matches the agentic loop diagram (`no shared conv history`, `independent (temp > 0)`): **truth converges across independent draws while hallucinations scatter**.
