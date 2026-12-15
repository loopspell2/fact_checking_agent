# Subtask: Console Summary Printer

**Module:** `reporter.js`  
**Goal:** Display clear, human-readable fact-check results in the terminal.

## What It Does
1. Prints article metadata (`articleId`, cache hit vs. fresh run, duration, total LLM calls/tokens).
2. Prints the 2–4 sentence synthesis summary paragraph.
3. Prints a per-claim breakdown table/list showing:
   - Claim text & character span
   - Final verdict (`Supported` / `Refuted` / `Unverifiable`) & confidence
   - Vote counts (e.g., `3S / 0R / 0U`) and short justification

## Why It Matters
- Makes verification results immediately readable during CLI runs and demos.
