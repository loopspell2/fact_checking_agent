import type { Claim, SampleVote } from "../types.ts";

/** A single independent verification unit for one claim and one sample index. */
export interface VerificationTask {
  claim: Claim;
  sampleIndex: number;
}

/**
 * Expands extracted claims into (claim, sampleIndex) tasks for 0..k-1 while
 * skipping any sample that already succeeded (ok: true) in the checkpoint store.
 */
export function buildPendingVerificationTasks(
  claims: Claim[],
  samplesByClaimId: Record<string, SampleVote[]>,
  k: number,
): VerificationTask[] {
  if (!Number.isInteger(k) || k < 1) {
    throw new Error(`Sample count k must be a positive integer, received: ${k}`);
  }

  const tasks: VerificationTask[] = [];

  for (const claim of claims) {
    const existingSamples = samplesByClaimId[claim.claimId] ?? [];
    const completedIndices = new Set(
      existingSamples.filter((sample) => sample.ok).map((s) => s.sampleIndex),
    );

    for (let sampleIndex = 0; sampleIndex < k; sampleIndex += 1) {
      if (!completedIndices.has(sampleIndex)) {
        tasks.push({ claim, sampleIndex });
      }
    }
  }

  return tasks;
}
