# Subtask: Character Span Verification & Repair

**Module:** `claimExtractor.js`  
**Goal:** Ensure `spanStart` and `spanEnd` accurately locate each claim in the original `articleText`.

## What It Does
1. Checks whether `articleText.slice(spanStart, spanEnd)` is valid and matches the claim text.
2. If the LLM's offsets are missing, out of bounds, or inaccurate (common with LLMs counting characters):
   - Searches `articleText` for an exact substring match, then a case-insensitive match, or a key-phrase anchor match.
   - Falls back to `spanStart = -1, spanEnd = -1` if the claim was rewritten from a pronoun-heavy sentence and has no exact contiguous span.

## Why It Matters
- Keeps character-offset metadata trustworthy for UI highlighting or audit logs without throwing away valid rewritten claims.
