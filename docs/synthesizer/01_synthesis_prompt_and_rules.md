# Subtask: Report Synthesis Prompt & Finality Rules

**Module:** `synthesizer.js`  
**Goal:** Generate a concise 2–4 sentence human-readable summary paragraph of the fact-check findings.

## What It Does
1. Renders the **Report Synthesis Prompt** from Section 7.3 of `docs/Fact_Checking_Agent.md` with `articleText` and `verdicts` JSON.
2. Enforces all synthesis rules at `temperature = 0`:
   - State how many claims were checked.
   - State counts of `Supported`, `Refuted`, and `Unverifiable`.
   - Highlight the most significant `Refuted` or `Unverifiable` claims.
   - Treat all verdicts as final (do not re-evaluate), do not quote the article verbatim, and return only the 2–4 sentence paragraph.
3. Handles the **0-claim edge case** locally without needing to invent findings.

## Why It Matters
- Turns structured JSON verdicts into an immediate executive takeaway for the reader.
