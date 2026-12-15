# Subtask: Fair Round-Robin Task Scheduler

**Module:** `queue.js`  
**Goal:** Schedule queued tasks fairly across concurrent articles so no article starves.

## What It Does
1. Accepts tasks tagged with a `groupKey` (e.g., `articleId`) into per-group FIFO queues.
2. Uses a **round-robin pointer** across active groups whenever a worker becomes free:
   - Pulls 1 task from Article A, then 1 task from Article B, then 1 from Article C, etc.
   - Removes empty groups automatically once all their tasks finish.

## Why It Matters
- Directly satisfies **Functional Requirement #4 ("No starvation")**: if a 30-claim article is queued right before a 5-claim article, the smaller article still makes steady progress instead of waiting for all 90 calls of the bigger article to finish first.

## Inputs & Outputs
- **Input:** `enqueue(groupKey, taskFn)` returning a Promise for that task's result.
- **Output:** Promise resolving (or rejecting/capturing error) when that specific task completes.
