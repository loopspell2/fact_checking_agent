import type { Claim, ClaimVerdict, SampleVote, VoteCounts } from "../types.ts";
import {
  checkCompletionThreshold,
  DEFAULT_MIN_COMPLETION_RATE,
} from "./threshold.ts";
import { tallyWeightedVotes } from "./voting.ts";

/** Minimum average winning confidence required to accept Supported or Refuted. */
export const DEFAULT_MIN_CONFIDENCE = 0.6;

/** Optional tuning parameters for conservative verdict aggregation. */
export interface PessimismOptions {
  minCompletionRate?: number;
  minConfidence?: number;
}

function roundScore(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function countValidVotes(samples: SampleVote[]): VoteCounts {
  const counts: VoteCounts = { Supported: 0, Refuted: 0, Unverifiable: 0 };
  for (const sample of samples) {
    if (sample.ok) {
      counts[sample.verdict] += 1;
    }
  }
  return counts;
}

/**
 * Resolves a single claim's final verdict by enforcing completion threshold,
 * strict weighted majority, and minimum confidence pessimism fallbacks.
 */
export function resolveClaimVerdict(
  claim: Claim,
  samples: SampleVote[],
  k: number,
  options: PessimismOptions = {},
): ClaimVerdict {
  const minCompletionRate =
    options.minCompletionRate ?? DEFAULT_MIN_COMPLETION_RATE;
  const minConfidence = options.minConfidence ?? DEFAULT_MIN_CONFIDENCE;

  const threshold = checkCompletionThreshold(samples, k, minCompletionRate);
  if (!threshold.passed) {
    const pctDone = Math.round(threshold.completionRate * 100);
    const pctRequired = Math.round(minCompletionRate * 100);
    return {
      claimId: claim.claimId,
      claimText: claim.text,
      spanStart: claim.spanStart,
      spanEnd: claim.spanEnd,
      finalVerdict: "Unverifiable",
      confidence: 0,
      justification: `Insufficient completed verification samples (${threshold.validSamples.length}/${k}, ${pctDone}% < ${pctRequired}% threshold); defaulted to Unverifiable.`,
      completionRate: roundScore(threshold.completionRate),
      voteCounts: countValidVotes(samples),
      votes: samples,
    };
  }

  const tally = tallyWeightedVotes(threshold.validSamples);
  const completionRate = roundScore(threshold.completionRate);

  if (!tally.hasStrictMajority || tally.topVerdict === null) {
    const { Supported, Refuted, Unverifiable } = tally.voteCounts;
    return {
      claimId: claim.claimId,
      claimText: claim.text,
      spanStart: claim.spanStart,
      spanEnd: claim.spanEnd,
      finalVerdict: "Unverifiable",
      confidence: 0,
      justification: `Verification votes were split without a strict majority (Supported: ${Supported}, Refuted: ${Refuted}, Unverifiable: ${Unverifiable}); defaulted to Unverifiable.`,
      completionRate,
      voteCounts: tally.voteCounts,
      votes: samples,
    };
  }

  const confidence = roundScore(tally.avgWinningConfidence);

  if (tally.topVerdict === "Unverifiable") {
    return {
      claimId: claim.claimId,
      claimText: claim.text,
      spanStart: claim.spanStart,
      spanEnd: claim.spanEnd,
      finalVerdict: "Unverifiable",
      confidence,
      justification:
        tally.topReasoning ||
        "Majority of verification samples judged the claim Unverifiable.",
      completionRate,
      voteCounts: tally.voteCounts,
      votes: samples,
    };
  }

  if (tally.avgWinningConfidence < minConfidence) {
    return {
      claimId: claim.claimId,
      claimText: claim.text,
      spanStart: claim.spanStart,
      spanEnd: claim.spanEnd,
      finalVerdict: "Unverifiable",
      confidence,
      justification: `Majority voted ${tally.topVerdict}, but average confidence (${confidence.toFixed(2)}) is below the ${minConfidence.toFixed(2)} threshold; defaulted to Unverifiable.`,
      completionRate,
      voteCounts: tally.voteCounts,
      votes: samples,
    };
  }

  return {
    claimId: claim.claimId,
    claimText: claim.text,
    spanStart: claim.spanStart,
    spanEnd: claim.spanEnd,
    finalVerdict: tally.topVerdict,
    confidence,
    justification: tally.topReasoning,
    completionRate,
    voteCounts: tally.voteCounts,
    votes: samples,
  };
}
