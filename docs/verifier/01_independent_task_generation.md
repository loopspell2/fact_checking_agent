# Subtask: Independent Task Generation & Resume Filter

**Module:** `verifier.js`  
**Goal:** Expand extracted claims into `n × K` verification tasks while skipping already-checkpointed votes.

## What It Does
1. Loops over each extracted `claim` and `sampleIndex` from `0` to `K - 1` (default `K = 3`).
2. Checks `state.samplesByClaimId[claim.claimId]` in `store.js`:
   - If a successful sample (`ok: true`) already exists for `sampleIndex`, skips creating a new task.
3. Produces the remaining list of `{ claim, sampleIndex }` tasks (empty list if 0 claims or all already verified).

## Why It Matters
- Makes verification resumable down to the exact `(claimId, sampleIndex)` level—never re-paying for votes that already succeeded before a crash.
