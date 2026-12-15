# Subtask: Bounded Worker Pool

**Module:** `queue.js`  
**Goal:** Cap concurrent in-flight LLM calls at `BATCH_SIZE` (default `3`).

## What It Does
1. Maintains an `activeCount` of currently running tasks and a `concurrency` limit (`BATCH_SIZE`, default `3` per `3-way parallelism` in `Fact_Checking_Agent.md`).
2. Starts new workers up to `concurrency`, and whenever one finishes, immediately pulls the next task via the fair scheduler until all queues are empty.

## Why It Matters
- Keeps latency within `< 90s` P50 for a 20-claim article (`60` verification calls / `3` workers = ~20 rounds) while preventing 60–620 simultaneous requests from flooding the API at peak load.
