import { invokeText, type ModelInvoker } from "../llm_client/index.ts";
import type { TaskQueue } from "../queue/index.ts";
import { saveFinalReport } from "../store/index.ts";
import type {
  ArticleCheckpoint,
  ClaimVerdict,
  FactCheckReport,
  TokenUsage,
} from "../types.ts";
import { assembleFactCheckReport } from "./assembly.ts";
import { buildSynthesisPrompt, ZERO_CLAIMS_SUMMARY } from "./prompt.ts";

/** Options for synthesizing the executive summary and finalizing the report. */
export interface SynthesizeReportOptions {
  articleId: string;
  articleText: string;
  verdicts: ClaimVerdict[];
  model?: string;
  apiKey?: string;
  storeDir?: string;
  queue?: TaskQueue;
  invokeModel?: ModelInvoker;
}

/** Output returned after synthesis and DONE checkpoint persistence. */
export interface SynthesizeReportResult {
  report: FactCheckReport;
  checkpoint: ArticleCheckpoint;
  latencyMs: number;
  tokens: TokenUsage;
  attempts: number;
}

/**
 * Generates a concise 2-4 sentence executive summary at temperature = 0
 * (or uses a deterministic summary for 0-claim articles), assembles the final
 * report, and saves DONE state in the checkpoint store.
 */
export async function synthesizeReport(
  options: SynthesizeReportOptions,
): Promise<SynthesizeReportResult> {
  let summary = ZERO_CLAIMS_SUMMARY;
  let latencyMs = 0;
  let tokens: TokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  let attempts = 0;

  if (options.verdicts.length > 0) {
    const prompt = buildSynthesisPrompt(options.articleText, options.verdicts);
    const runSynthesis = () =>
      invokeText({
        prompt,
        model: options.model,
        apiKey: options.apiKey,
        temperature: 0,
        queue: options.queue,
        invokeModel: options.invokeModel,
      });

    const response = options.queue
      ? await options.queue.enqueue(options.articleId, runSynthesis)
      : await runSynthesis();

    summary = response.data;
    latencyMs = response.latencyMs;
    tokens = response.tokens;
    attempts = response.attempts;
  }

  const report = assembleFactCheckReport({
    articleId: options.articleId,
    summary,
    verdicts: options.verdicts,
  });

  const checkpoint = saveFinalReport(
    options.articleId,
    report,
    options.storeDir,
  );

  return {
    report,
    checkpoint,
    latencyMs,
    tokens,
    attempts,
  };
}
