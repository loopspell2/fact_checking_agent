# Subtask: Atomic Checkpoint Persistence

**Module:** `store.js`  
**Goal:** Safely read, write, and clear `<articleId>.json` state files on disk.

## What It Does
1. Stores each article's checkpoint file at `logs/fact_checking_agent/store/<articleId>.json` (inside `logs/`, which is already gitignored).
2. Writes updates **atomically** (write to `<articleId>.json.tmp`, then `fs.renameSync` over the target file) so a mid-write crash never leaves a corrupted half-written JSON file.
3. Provides `getArticleState(articleId)`, `saveArticleState(state)`, and `clearArticleState(articleId)` (used by `--force`).

## Why It Matters
- Multiple concurrent verification workers update sample results; atomic writes and clean file helpers keep checkpoint state intact and easy to inspect.

## Edge Cases
- Creates the store directory automatically (`fs.mkdirSync(..., { recursive: true })`) if it doesn't exist yet.
- Returns `null` cleanly if no checkpoint exists for `articleId`.
