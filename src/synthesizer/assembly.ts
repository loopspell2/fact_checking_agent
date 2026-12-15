import type { ClaimVerdict, FactCheckReport, ReportStats } from "../types.ts";

/**
 * Computes summary verdict counts across all aggregated claims.
 */
export function computeReportStats(verdicts: ClaimVerdict[]): ReportStats {
  let supported = 0;
  let refuted = 0;
  let unverifiable = 0;

  for (const verdict of verdicts) {
    if (verdict.finalVerdict === "Supported") {
      supported += 1;
    } else if (verdict.finalVerdict === "Refuted") {
      refuted += 1;
    } else {
      unverifiable += 1;
    }
  }

  return {
    totalClaims: verdicts.length,
    supported,
    refuted,
    unverifiable,
  };
}

/**
 * Assembles the final FactCheckReport structure from summary text and verdicts.
 */
export function assembleFactCheckReport(params: {
  articleId: string;
  summary: string;
  verdicts: ClaimVerdict[];
  generatedAt?: string;
}): FactCheckReport {
  return {
    articleId: params.articleId,
    summary: params.summary.trim(),
    stats: computeReportStats(params.verdicts),
    verdicts: params.verdicts,
    generatedAt: params.generatedAt ?? new Date().toISOString(),
  };
}
