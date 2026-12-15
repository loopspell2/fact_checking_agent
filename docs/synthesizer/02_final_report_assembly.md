# Subtask: Final Report Assembly & `DONE` Checkpoint

**Module:** `synthesizer.js`  
**Goal:** Build the complete report object and mark the article `DONE` in `store.js`.

## What It Does
1. Computes summary stats (`totalClaims`, `supported`, `refuted`, `unverifiable`) from the aggregated verdicts.
2. Builds the final `report` object (`articleId`, `summary`, `stats`, `verdicts`, `generatedAt`).
3. Saves it via `store.saveFinalReport(articleId, report)` which sets `status = "DONE"`.

## Why It Matters
- Once `status = "DONE"` is saved, every future request for the same article returns this exact `report` immediately (100% idempotent).
