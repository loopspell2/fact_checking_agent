import type { SampleVote, SampleVoteSuccess } from "../types.ts";

/** Minimum fraction of K verification samples that must succeed (60% per spec). */
export const DEFAULT_MIN_COMPLETION_RATE = 0.6;

/** Result of evaluating whether enough verification samples succeeded for a claim. */
export interface CompletionThresholdResult {
  validSamples: SampleVoteSuccess[];
  completionRate: number;
  passed: boolean;
}

/**
 * Checks whether at least minCompletionRate (default 0.6) of K samples succeeded.
 */
export function checkCompletionThreshold(
  samples: SampleVote[],
  k: number,
  minCompletionRate: number = DEFAULT_MIN_COMPLETION_RATE,
): CompletionThresholdResult {
  const validSamples = samples.filter(
    (sample): sample is SampleVoteSuccess => sample.ok,
  );
  const completionRate = k > 0 ? Math.min(1, validSamples.length / k) : 0;
  const passed = validSamples.length > 0 && completionRate >= minCompletionRate;

  return {
    validSamples,
    completionRate,
    passed,
  };
}
