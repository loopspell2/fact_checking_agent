# Subtask: End-to-End Pipeline Orchestration

**Module:** `index.js`  
**Goal:** Connect ingestion, idempotency check, queue, extractor, verifier, aggregator, synthesizer, and reporter into one agentic loop.

## What It Does
For each submitted article:
1. Computes `articleId = store.hashArticle(articleText)`.
2. Checks `store.getArticleState(articleId)`:
   - If `status === "DONE"` (and not `--force`), returns cached report immediately.
3. Otherwise runs the remaining stages from the current checkpoint:
   - `EXTRACTING` → `claimExtractor.extractClaims(...)`
   - `VERIFYING` → `verifier.verifyClaims(...)` (via shared `queue.js`)
   - `AGGREGATING` → `aggregator.aggregateClaims(...)`
   - `DONE` → `synthesizer.synthesizeReport(...)`
4. When `--all` is passed, runs all articles concurrently through the shared `queue.js` instance, then prints and saves logs via `reporter.js`.

## Why It Matters
- Implements the exact agentic loop from `docs/Screenshot 2026-12-12 013701.png` cleanly end-to-end.
