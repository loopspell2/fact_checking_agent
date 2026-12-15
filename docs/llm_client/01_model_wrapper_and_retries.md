# Subtask: Gemini Wrapper & Exponential Backoff Retries

**Module:** `llmClient.js`  
**Goal:** Execute LLM calls reliably despite `429` rate limits and transient network failures.

## What It Does
1. Wraps `createModel` and `extractResponseText` from `src/lib/gemini.js`.
2. Retries failed calls (HTTP `429`, `503`, timeouts, network resets, or invalid JSON) up to `maxRetries` (default `4`).
3. Computes delay with **exponential backoff + full jitter**:
   - `delay = min(maxDelayMs, baseDelayMs * 2^attempt) * (0.5 + Math.random())`
4. Calls `queue.notifyRateLimit(delay)` when a `429` is detected so sibling workers pause too.

## Why It Matters
- Implements **Section 6 of `Fact_Checking_Agent.md` ("Backpressure, 429, exponential backoff with jitter")** and prevents thundering-herd retries.
