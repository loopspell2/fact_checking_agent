# Subtask: Claim Deduplication & Checkpoint Save

**Module:** `claimExtractor.js`  
**Goal:** Remove duplicate claims, handle 0-claim articles, and save extracted claims to `store.js`.

## What It Does
1. Normalizes each claim text (lowercase, collapsed whitespace, stripped trailing punctuation) and removes exact or near-identical duplicates (implementing `"One duplicate claim"` from `Fact_Checking_Agent.md`).
2. Handles the **0-claim edge case** cleanly (returns `[]` without crashing if the article is pure opinion).
3. Saves the final claim list via `store.saveExtractedClaims(articleId, claims)` which transitions the article to `status = "VERIFYING"`.

## Why It Matters
- Deduplicating upfront avoids wasting `K` LLM verification calls on the same fact twice, and checkpointing ensures extraction only runs once per article.
