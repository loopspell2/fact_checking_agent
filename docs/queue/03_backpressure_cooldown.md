# Subtask: Shared Backpressure Cooldown on `429`

**Module:** `queue.js`  
**Goal:** Slow down all workers together when rate limiting (`429`) occurs.

## What It Does
1. Exposes `notifyRateLimit(cooldownMs)` which sets a shared `pausedUntil` timestamp (`Date.now() + cooldownMs`, keeping the max if already paused).
2. Before any worker dispatches a queued task, if `Date.now() < pausedUntil`, it awaits the remaining cooldown window before running.

## Why It Matters
- When worker #1 hits a `429`, workers #2 and #3 shouldn't immediately fire new requests into the same rate-limit window. Shared cooldown acts as smooth backpressure across the entire queue.
