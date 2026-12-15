import type { ArticleConfig, TokenUsage } from "../types.ts";

/** Execution telemetry and configuration metadata attached to a fact-check report. */
export interface RunReportMeta {
  title?: string;
  fromCache: boolean;
  durationMs: number;
  llmCalls: number;
  tokens: TokenUsage;
  config: ArticleConfig;
}

/** Paths of all artifacts written by saveRunArtifacts. */
export interface RunArtifactsResult {
  runDir: string;
  reportMdPath: string;
  summaryJsonPath: string;
  responsesJsonPath: string;
  terminalLogPath: string;
}
