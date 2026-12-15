import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { FactCheckReport } from "../types.ts";
import { formatConsoleReport } from "./console.ts";
import { buildMarkdownReport } from "./markdown.ts";
import type { RunArtifactsResult, RunReportMeta } from "./types.ts";

/** Default root directory for saved run logs and reports. */
export const DEFAULT_RUNS_DIR: string = path.resolve(
  process.cwd(),
  "logs",
  "fact_checking_agent",
  "runs",
);

/** Options for persisting structured report and telemetry artifacts for a run. */
export interface SaveRunArtifactsOptions {
  report: FactCheckReport;
  meta: RunReportMeta;
  label?: string;
  terminalOutput?: string;
  runsDir?: string;
}

function sanitizeLabel(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "run";
}

function formatRunTimestamp(date: Date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, "-");
}

/**
 * Persists report.md, summary.json, responses.json, and terminal-output.log
 * into a timestamped run directory under logs/fact_checking_agent/runs/.
 */
export function saveRunArtifacts(
  options: SaveRunArtifactsOptions,
): RunArtifactsResult {
  const runsDir = options.runsDir ?? DEFAULT_RUNS_DIR;
  const label = sanitizeLabel(
    options.label ?? options.report.articleId.slice(0, 12),
  );
  const runDir = path.join(runsDir, `${formatRunTimestamp()}-${label}`);
  mkdirSync(runDir, { recursive: true });

  const reportMdPath = path.join(runDir, "report.md");
  const summaryJsonPath = path.join(runDir, "summary.json");
  const responsesJsonPath = path.join(runDir, "responses.json");
  const terminalLogPath = path.join(runDir, "terminal-output.log");

  const markdown = buildMarkdownReport(options.report, options.meta);
  const terminalOutput =
    options.terminalOutput ??
    formatConsoleReport(options.report, options.meta);

  const summaryPayload = {
    articleId: options.report.articleId,
    generatedAt: options.report.generatedAt,
    meta: options.meta,
    stats: options.report.stats,
    summary: options.report.summary,
    verdicts: options.report.verdicts.map((v) => ({
      claimId: v.claimId,
      claimText: v.claimText,
      finalVerdict: v.finalVerdict,
      confidence: v.confidence,
      completionRate: v.completionRate,
      voteCounts: v.voteCounts,
      justification: v.justification,
    })),
  };

  writeFileSync(reportMdPath, markdown, "utf8");
  writeFileSync(
    summaryJsonPath,
    JSON.stringify(summaryPayload, null, 2),
    "utf8",
  );
  writeFileSync(
    responsesJsonPath,
    JSON.stringify(options.report, null, 2),
    "utf8",
  );
  writeFileSync(terminalLogPath, `${terminalOutput}\n`, "utf8");

  return {
    runDir,
    reportMdPath,
    summaryJsonPath,
    responsesJsonPath,
    terminalLogPath,
  };
}
