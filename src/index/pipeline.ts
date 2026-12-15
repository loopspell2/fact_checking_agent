import { aggregateArticleVerdicts } from "../aggregator/index.ts";
import { extractClaims } from "../claim_extractor/index.ts";
import type { ModelInvoker } from "../llm_client/index.ts";
import { createTaskQueue, type TaskQueue } from "../queue/index.ts";
import {
  printConsoleReport,
  saveRunArtifacts,
  type RunArtifactsResult,
  type RunReportMeta,
} from "../reporter/index.ts";
import {
  clearArticleState,
  computeArticleId,
  getOrInitArticleState,
} from "../store/index.ts";
import { synthesizeReport } from "../synthesizer/index.ts";
import type {
  ArticleConfig,
  FactCheckReport,
  TokenUsage,
} from "../types.ts";
import { verifyClaims } from "../verifier/index.ts";
import type { ArticleInput } from "./cli.ts";

/** Options for processing a single article through the checkpointed pipeline. */
export interface ProcessArticleOptions {
  input: ArticleInput;
  config: ArticleConfig;
  force?: boolean;
  queue: TaskQueue;
  storeDir?: string;
  apiKey?: string;
  invokeModel?: ModelInvoker;
}

/** Result produced by processing one article. */
export interface ProcessArticleResult {
  report: FactCheckReport;
  meta: RunReportMeta;
}

/** Options for running a single or concurrent batch of articles. */
export interface BatchRunOptions {
  config: ArticleConfig;
  force?: boolean;
  storeDir?: string;
  runsDir?: string;
  apiKey?: string;
  silent?: boolean;
  invokeModel?: ModelInvoker;
}

/** Result for each article in a batch run, including persisted artifact paths. */
export interface BatchArticleRunResult extends ProcessArticleResult {
  input: ArticleInput;
  artifacts: RunArtifactsResult;
}

function addTokens(acc: TokenUsage, next: TokenUsage): TokenUsage {
  return {
    inputTokens: acc.inputTokens + next.inputTokens,
    outputTokens: acc.outputTokens + next.outputTokens,
    totalTokens: acc.totalTokens + next.totalTokens,
  };
}

/**
 * Runs one article through the idempotent, checkpoint-resumable fact-checking loop:
 * DONE cache hit -> return immediately; otherwise resume from EXTRACTING / VERIFYING / AGGREGATING.
 */
export async function processArticle(
  options: ProcessArticleOptions,
): Promise<ProcessArticleResult> {
  const startedAt = Date.now();
  const articleId = computeArticleId(options.input.articleText);

  if (options.force) {
    clearArticleState(articleId, options.storeDir);
  }

  let checkpoint = getOrInitArticleState(
    options.input.articleText,
    options.config,
    options.storeDir,
  );

  if (checkpoint.status === "DONE" && checkpoint.report !== null) {
    return {
      report: checkpoint.report,
      meta: {
        title: options.input.title,
        fromCache: true,
        durationMs: Date.now() - startedAt,
        llmCalls: 0,
        tokens: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        config: checkpoint.config,
      },
    };
  }

  let llmCalls = 0;
  let tokens: TokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

  if (checkpoint.status === "EXTRACTING") {
    const extracted = await extractClaims({
      articleId: checkpoint.articleId,
      articleText: checkpoint.articleText,
      model: options.config.model,
      apiKey: options.apiKey,
      storeDir: options.storeDir,
      queue: options.queue,
      invokeModel: options.invokeModel,
    });
    checkpoint = extracted.checkpoint;
    llmCalls += 1;
    tokens = addTokens(tokens, extracted.tokens);
  }

  if (checkpoint.status === "VERIFYING") {
    const verified = await verifyClaims({
      articleId: checkpoint.articleId,
      claims: checkpoint.claims,
      samplesByClaimId: checkpoint.samplesByClaimId,
      k: options.config.k,
      verificationTemp: options.config.verificationTemp,
      model: options.config.model,
      apiKey: options.apiKey,
      storeDir: options.storeDir,
      queue: options.queue,
      invokeModel: options.invokeModel,
    });

    llmCalls += verified.executed;
    tokens = addTokens(tokens, verified.tokens);

    const aggregated = aggregateArticleVerdicts({
      articleId: checkpoint.articleId,
      claims: checkpoint.claims,
      samplesByClaimId: verified.samplesByClaimId,
      k: options.config.k,
      storeDir: options.storeDir,
    });
    checkpoint = aggregated.checkpoint;
  }

  if (checkpoint.status === "AGGREGATING") {
    const synthesized = await synthesizeReport({
      articleId: checkpoint.articleId,
      articleText: checkpoint.articleText,
      verdicts: checkpoint.verdicts,
      model: options.config.model,
      apiKey: options.apiKey,
      storeDir: options.storeDir,
      queue: options.queue,
      invokeModel: options.invokeModel,
    });
    checkpoint = synthesized.checkpoint;
    if (synthesized.attempts > 0) {
      llmCalls += 1;
      tokens = addTokens(tokens, synthesized.tokens);
    }
  }

  if (!checkpoint.report) {
    throw new Error(
      `Pipeline finished in unexpected state "${checkpoint.status}" without a final report for articleId "${checkpoint.articleId}".`,
    );
  }

  return {
    report: checkpoint.report,
    meta: {
      title: options.input.title,
      fromCache: false,
      durationMs: Date.now() - startedAt,
      llmCalls,
      tokens,
      config: options.config,
    },
  };
}

/**
 * Executes one or multiple articles concurrently through a shared fair round-robin
 * TaskQueue, prints console reports, and saves structured run artifacts.
 */
export async function runFactCheckBatch(
  inputs: ArticleInput[],
  options: BatchRunOptions,
): Promise<BatchArticleRunResult[]> {
  const queue = createTaskQueue({ concurrency: options.config.batchSize });

  const processed = await Promise.all(
    inputs.map(async (input) => {
      const result = await processArticle({
        input,
        config: options.config,
        force: options.force,
        queue,
        storeDir: options.storeDir,
        apiKey: options.apiKey,
        invokeModel: options.invokeModel,
      });

      const terminalOutput = options.silent
        ? undefined
        : printConsoleReport(result.report, result.meta);

      const artifacts = saveRunArtifacts({
        report: result.report,
        meta: result.meta,
        label: input.id,
        terminalOutput,
        runsDir: options.runsDir,
      });

      if (!options.silent) {
        console.log(`Saved run artifacts to: ${artifacts.runDir}`);
      }

      return {
        input,
        ...result,
        artifacts,
      };
    }),
  );

  await queue.onIdle();
  return processed;
}
