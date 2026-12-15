import type { FactCheckReport } from "../types.ts";
import type { RunReportMeta } from "./types.ts";

function escapeTableCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

/**
 * Builds a structured Markdown report covering run metadata, executive summary,
 * aggregate stats, and per-claim votes and justifications.
 */
export function buildMarkdownReport(
  report: FactCheckReport,
  meta: RunReportMeta,
): string {
  const heading = meta.title
    ? `# Fact-Check Report: ${meta.title}`
    : "# Fact-Check Report";

  const lines: string[] = [
    heading,
    "",
    "## Run Metadata",
    "",
    "| Field | Value |",
    "| :--- | :--- |",
    `| Article ID | \`${report.articleId}\` |`,
    `| Generated At | ${report.generatedAt} |`,
    `| Cache Status | ${meta.fromCache ? "Cache hit (`DONE`)" : "Executed pipeline"} |`,
    `| Model | \`${meta.config.model}\` |`,
    `| Config | \`k=${meta.config.k}\`, \`temp=${meta.config.verificationTemp}\`, \`batchSize=${meta.config.batchSize}\` |`,
    `| Duration | ${(meta.durationMs / 1000).toFixed(2)}s (${meta.durationMs} ms) |`,
    `| LLM Calls | ${meta.llmCalls} |`,
    `| Tokens | ${meta.tokens.totalTokens} total (${meta.tokens.inputTokens} in / ${meta.tokens.outputTokens} out) |`,
    "",
    "## Executive Summary",
    "",
    report.summary,
    "",
    "## Summary Statistics",
    "",
    "| Total Claims | Supported | Refuted | Unverifiable |",
    "| :---: | :---: | :---: | :---: |",
    `| ${report.stats.totalClaims} | ${report.stats.supported} | ${report.stats.refuted} | ${report.stats.unverifiable} |`,
  ];

  if (report.verdicts.length > 0) {
    lines.push("", "## Claim Verdicts", "");
    report.verdicts.forEach((item, index) => {
      const span =
        item.spanStart >= 0 && item.spanEnd > item.spanStart
          ? `\`${item.spanStart}..${item.spanEnd}\``
          : "`rewritten`";
      lines.push(
        `### ${index + 1}. ${item.finalVerdict} (${item.confidence.toFixed(2)})`,
      );
      lines.push("");
      lines.push(`- **Claim:** ${escapeTableCell(item.claimText)}`);
      lines.push(`- **Span:** ${span}`);
      lines.push(
        `- **Votes:** Supported=${item.voteCounts.Supported}, Refuted=${item.voteCounts.Refuted}, Unverifiable=${item.voteCounts.Unverifiable} (completion=${Math.round(item.completionRate * 100)}%)`,
      );
      lines.push(`- **Justification:** ${item.justification}`);

      if (item.votes.length > 0) {
        lines.push("- **Sample Votes:**");
        for (const vote of item.votes) {
          if (vote.ok) {
            lines.push(
              `  - Sample #${vote.sampleIndex}: **${vote.verdict}** (conf=${vote.confidence.toFixed(2)}, ${vote.latencyMs}ms) — ${vote.reasoning}`,
            );
          } else {
            lines.push(
              `  - Sample #${vote.sampleIndex}: **ERROR** (${vote.latencyMs}ms) — ${vote.error}`,
            );
          }
        }
      }
      lines.push("");
    });
  }

  return lines.join("\n");
}
