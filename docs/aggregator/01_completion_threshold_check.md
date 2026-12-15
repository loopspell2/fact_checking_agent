# Subtask: 60% Completion Threshold Check

**Module:** `aggregator.js`  
**Goal:** Prevent unreliable verdicts when too many verification samples failed.

## What It Does
1. Counts valid succeeded samples (`sample.ok === true`) out of `K` total expected samples for a claim.
2. Computes `completionRate = validSamples.length / K`.
3. If `completionRate < 0.6` (for example, fewer than `2` out of `3` succeeded), skips voting and marks the claim `Unverifiable` with confidence `0` and an explanation noting insufficient completed samples.

## Why It Matters
- Implements **Section 6.3 of `Fact_Checking_Agent.md`**: *"default unverifiable or more than 60% done -> show confidence and pick final verdict"*.
