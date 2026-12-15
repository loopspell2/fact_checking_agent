# Subtask: State Lifecycle & Resume Support

**Module:** `store.js`  
**Goal:** Track article progress across `EXTRACTING → VERIFYING → AGGREGATING → DONE` so interrupted runs resume cleanly.

## What It Does
1. Initializes a fresh state record with `status = "EXTRACTING"`, `claims = []`, `samplesByClaimId = {}`, `verdicts = []`, and `report = null`.
2. Exposes explicit stage checkpoint helpers:
   - `saveExtractedClaims(articleId, claims)` → sets `status = "VERIFYING"`
   - `saveClaimSample(articleId, claimId, sampleResult)` → appends/updates one sample vote in `samplesByClaimId[claimId]`
   - `saveVerdicts(articleId, verdicts)` → sets `status = "AGGREGATING"`
   - `saveFinalReport(articleId, report)` → sets `status = "DONE"`

## Why It Matters
- Implements **Section 6 of `Fact_Checking_Agent.md` ("State management, checkpoint, and resume")**:
  - If `status === "DONE"`, return the saved report immediately.
  - If stopped during `VERIFYING`, skip claim extraction and only re-run missing `(claimId, sampleIndex)` samples.
  - If stopped during `AGGREGATING`, skip straight to synthesis.
