# Subtask: Pessimism Fallback, Justification & Checkpoint

**Module:** `aggregator.js`  
**Goal:** Apply conservative uncertainty rules and persist final per-claim verdicts.

## What It Does
1. Forces `finalVerdict = "Unverifiable"` if:
   - Votes are tied for first place, OR
   - `avgWinningConfidence < 0.6` (confidence cutoff), OR
   - The winning majority itself voted `Unverifiable`.
2. Picks a concise `justification` from the winning sample with highest confidence (or summarizes why votes disagreed/failed).
3. Attaches `voteCounts` and raw `votes` for full transparency and saves via `store.saveVerdicts(articleId, verdicts)` (`status = "AGGREGATING"`).

## Why It Matters
- Enforces **Functional Requirement #2 ("Low confidence score = unverifiable")** and **Correctness >>> partial failure**: never guesses when evidence is weak or split.
