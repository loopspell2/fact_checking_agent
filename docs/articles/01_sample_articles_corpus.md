# Subtask: Built-in Sample Articles Corpus

**Module:** `articles.js`  
**Goal:** Provide repeatable, realistic English test articles covering every edge case in the spec.

## What It Does
Exports a curated set of sample articles (each with `id`, `title`, and `text`):
1. **Mixed Tech & Science Article (~8–12 claims):** Contains clearly `Supported` facts, deliberately false `Refuted` claims (wrong dates/numbers/attributions), opinions (which extractor must ignore), and obscure/recent statements (`Unverifiable`).
2. **Duplicate & Pronoun Stress Article:** Tests pronoun resolution and claim deduplication.
3. **Pure Opinion Article (0 factual claims):** Tests the 0-claim edge case cleanly.

## Why It Matters
- Lets us test accuracy, opinion filtering, deduplication, and multi-article fair queuing (`--all`) consistently without hunting for text every time.
