# Subtask: Markdown Report & Run Artifact Logger

**Module:** `reporter.js`  
**Goal:** Save structured JSON and Markdown reports using the repo's existing `runLogger.js`.

## What It Does
1. Builds a Markdown report (`buildMarkdownReport`) containing run configuration, timing/token stats, synthesis summary, and per-claim verdict + vote details.
2. Uses `createRunLogger("fact_checking_agent")` from `src/lib/runLogger.js` to write:
   - `report.md`
   - `summary.json`
   - `responses.json`
   - `terminal-output.log`

## Why It Matters
- Matches the exact logging convention of `experiments/sycophancy/` so all experiments in the repository store reproducible results in `logs/`.
