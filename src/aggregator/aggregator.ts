import { saveVerdicts } from "../store/index.ts";
import type {
  ArticleCheckpoint,
  Claim,
  ClaimVerdict,
  SampleVote,
} from "../types.ts";
import { resolveClaimVerdict } from "./pessimism.ts";

/** Options for aggregating per-sample verification votes across an article's claims. */
export interface AggregateVerdictsOptions {
  articleId: string;
  claims: Claim[];
  samplesByClaimId: Record<string, SampleVote[]>;
  k: number;
  minCompletionRate?: number;
  minConfidence?: number;
  storeDir?: string;
}

/** Output returned after aggregation and AGGREGATING checkpoint persistence. */
export interface AggregateVerdictsResult {
  verdicts: ClaimVerdict[];
  checkpoint: ArticleCheckpoint;
}

/**
 * Aggregates per-claim sample votes into final verdicts using completion-rate,
 * strict weighted majority, and confidence pessimism rules, then saves AGGREGATING state.
 */
export function aggregateArticleVerdicts(
  options: AggregateVerdictsOptions,
): AggregateVerdictsResult {
  const verdicts = options.claims.map((claim) => {
    const samples = options.samplesByClaimId[claim.claimId] ?? [];
    return resolveClaimVerdict(claim, samples, options.k, {
      minCompletionRate: options.minCompletionRate,
      minConfidence: options.minConfidence,
    });
  });

  const checkpoint = saveVerdicts(
    options.articleId,
    verdicts,
    options.storeDir,
  );

  return {
    verdicts,
    checkpoint,
  };
}
