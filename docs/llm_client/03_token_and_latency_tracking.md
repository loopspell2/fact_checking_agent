# Subtask: Token Usage & Latency Tracking

**Module:** `llmClient.js`  
**Goal:** Capture per-call timing and token counts for observability and cost estimation.

## What It Does
1. Measures wall-clock duration (`latencyMs`) around each LLM call attempt.
2. Extracts `inputTokens`, `outputTokens`, and `totalTokens` using `extractTokenUsage(response)` from `src/lib/gemini.js`.
3. Returns `{ data, rawText, latencyMs, tokens, attempts }` consistently for JSON or plain-text calls.

## Why It Matters
- Lets us verify our `< 90s` P50 / `< 3m` P90 latency targets and inspect token usage per article in `reporter.js`.
