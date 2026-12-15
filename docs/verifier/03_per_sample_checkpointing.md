# Subtask: Queued Execution & Per-Sample Checkpointing

**Module:** `verifier.js`  
**Goal:** Run verification tasks through `queue.js` and save each result as soon as it finishes.

## What It Does
1. Enqueues each pending `(claim, sampleIndex)` task into `queue.enqueue(articleId, ...)` so concurrency is bounded (`BATCH_SIZE = 3`) and fair across articles.
2. Wraps each call in a `try/catch` so an exhausted failure produces `{ sampleIndex, ok: false, error }` instead of aborting sibling tasks.
3. Calls `store.saveClaimSample(articleId, claim.claimId, result)` immediately upon completion of every sample.

## Why It Matters
- Isolates partial failures (`Batch -> partial failures` in diagram) and preserves progress incrementally on disk.
