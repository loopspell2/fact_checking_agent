# Subtask: Article Normalization & SHA-256 Hashing

**Module:** `store.js`  
**Goal:** Generate a deterministic `articleId` from any input English article text.

## What It Does
1. Normalizes line endings (`\r\n` → `\n`) and trims leading/trailing whitespace so minor formatting differences don't create duplicate hashes.
2. Computes a `SHA-256` hex digest using Node's built-in `node:crypto` module.

## Why It Matters
- Enforces **Functional Requirement #3 (Idempotency per article hash)**: submitting the exact same article again always resolves to the same `articleId` and returns the exact same saved report with zero extra LLM calls.

## Inputs & Outputs
- **Input:** `articleText` (`string`)
- **Output:** `articleId` (`string`, 64-char SHA-256 hex)
