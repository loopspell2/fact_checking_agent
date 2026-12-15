import type { FactCheckReport, Verdict, VoteCounts } from "../types.ts";
import type { RunReportMeta } from "./types.ts";

function formatSpan(spanStart: number, spanEnd: number): string {
  return spanStart >= 0 && spanEnd > spanStart
    ? `[${spanStart}..${spanEnd}]`
    : "[rewritten]";
}

function formatVotes(voteCounts: VoteCounts): string {
  return `${voteCounts.Supported}S / ${voteCounts.Refuted}R / ${voteCounts.Unverifiable}U`;
}

function verdictTag(verdict: Verdict): string {
  if (verdict === "Supported") {
    return "[SUPPORTED]";
  }
  if (verdict === "Refuted") {
    return "[REFUTED]";
  }
  return "[UNVERIFIABLE]";
}

/**
 * Formats a human-readable terminal summary for a completed fact-check report.
 */
export function formatConsoleReport(
  report: FactCheckReport,
  meta: RunReportMeta,
): string {
  const divider = "=".repeat(72);
  const lines: string[] = [
    divider,
    meta.title ? `Fact-Check Report: ${meta.title}` : "Fact-Check Report",
    divider,
    `Article ID : ${report.articleId}`,
    `Source     : ${meta.fromCache ? "Checkpoint Cache (DONE)" : "Fresh Pipeline Run"}`,
    `Model      : ${meta.config.model} (k=${meta.config.k}, temp=${meta.config.verificationTemp}, batch=${meta.config.batchSize})`,
    `Duration   : ${(meta.durationMs / 1000).toFixed(2)}s (${meta.durationMs} ms)`,
    `LLM Usage  : ${meta.llmCalls} call(s) | ${meta.tokens.totalTokens} tokens (in=${meta.tokens.inputTokens}, out=${meta.tokens.outputTokens})`,
    "",
    "Executive Summary:",
    report.summary,
    "",
    `Stats: ${report.stats.totalClaims} claims | Supported=${report.stats.supported} | Refuted=${report.stats.refuted} | Unverifiable=${report.stats.unverifiable}`,
  ];

  if (report.verdicts.length > 0) {
    lines.push("", "Claim Verdicts:");
    report.verdicts.forEach((item, index) => {
      lines.push(
        `  ${index + 1}. ${verdictTag(item.finalVerdict)} (conf=${item.confidence.toFixed(2)}, votes=${formatVotes(item.voteCounts)}, completion=${Math.round(item.completionRate * 100)}%) ${formatSpan(item.spanStart, item.spanEnd)}`,
      );
      lines.push(`     Claim: ${item.claimText}`);
      lines.push(`     Reason: ${item.justification}`);
    });
  }

  lines.push(divider);
  return lines.join("\n");
}

/**
 * Prints the formatted fact-check report to stdout and returns the output string.
 */
export function printConsoleReport(
  report: FactCheckReport,
  meta: RunReportMeta,
): string {
  const formatted = formatConsoleReport(report, meta);
  console.log(formatted);
  return formatted;
}
