import type { SampleVoteSuccess, Verdict, VoteCounts } from "../types.ts";

const VERDICTS: readonly Verdict[] = ["Supported", "Refuted", "Unverifiable"];

/** Weighted and raw vote tally across successful verification samples. */
export interface VoteTallyResult {
  voteCounts: VoteCounts;
  weightedScores: VoteCounts;
  totalWeight: number;
  hasStrictMajority: boolean;
  topVerdict: Verdict | null;
  avgWinningConfidence: number;
  topReasoning: string;
}

/**
 * Tallies raw counts and weighted scores (using sample.weight ?? 1.0) across valid votes
 * and checks whether one verdict holds a strict majority (> 50% of total weight).
 */
export function tallyWeightedVotes(
  validSamples: SampleVoteSuccess[],
): VoteTallyResult {
  const voteCounts: VoteCounts = {
    Supported: 0,
    Refuted: 0,
    Unverifiable: 0,
  };
  const weightedScores: VoteCounts = {
    Supported: 0,
    Refuted: 0,
    Unverifiable: 0,
  };

  for (const sample of validSamples) {
    const weight =
      typeof sample.weight === "number" &&
      Number.isFinite(sample.weight) &&
      sample.weight > 0
        ? sample.weight
        : 1.0;

    voteCounts[sample.verdict] += 1;
    weightedScores[sample.verdict] += weight;
  }

  const totalWeight =
    weightedScores.Supported +
    weightedScores.Refuted +
    weightedScores.Unverifiable;

  const ranked = [...VERDICTS].sort(
    (a, b) => weightedScores[b] - weightedScores[a],
  );
  const candidate = ranked[0] ?? null;
  const candidateScore = candidate ? weightedScores[candidate] : 0;
  const hasStrictMajority =
    candidate !== null && totalWeight > 0 && candidateScore > totalWeight / 2;

  if (!hasStrictMajority || candidate === null) {
    return {
      voteCounts,
      weightedScores,
      totalWeight,
      hasStrictMajority: false,
      topVerdict: null,
      avgWinningConfidence: 0,
      topReasoning: "",
    };
  }

  const winningSamples = validSamples.filter((s) => s.verdict === candidate);
  let confidenceWeightedSum = 0;
  let winningWeightSum = 0;
  let bestSample: SampleVoteSuccess | undefined;

  for (const sample of winningSamples) {
    const weight =
      typeof sample.weight === "number" &&
      Number.isFinite(sample.weight) &&
      sample.weight > 0
        ? sample.weight
        : 1.0;

    confidenceWeightedSum += sample.confidence * weight;
    winningWeightSum += weight;

    if (!bestSample || sample.confidence > bestSample.confidence) {
      bestSample = sample;
    }
  }

  const avgWinningConfidence =
    winningWeightSum > 0 ? confidenceWeightedSum / winningWeightSum : 0;

  return {
    voteCounts,
    weightedScores,
    totalWeight,
    hasStrictMajority: true,
    topVerdict: candidate,
    avgWinningConfidence,
    topReasoning: bestSample?.reasoning ?? "",
  };
}
