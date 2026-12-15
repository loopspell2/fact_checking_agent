# Subtask: Weighted Majority Voting

**Module:** `aggregator.js`  
**Goal:** Aggregate valid sample verdicts into counts and weighted scores.

## What It Does
1. Tallies raw vote counts (`Supported`, `Refuted`, `Unverifiable`) and weighted totals using `sample.weight ?? 1.0`.
2. Finds the top verdict by weighted score and checks whether it holds a **strict majority** (no tie with the runner-up).
3. Computes the average confidence of the winning-verdict samples (`avgWinningConfidence`).

## Why It Matters
- Supports homogeneous voting (`weight = 1.0` across `K` Gemini calls) out of the box while remaining directly extensible to heterogeneous multi-model weighted voting (`gpt`, `claude`, `kimi` from the architecture diagram).
