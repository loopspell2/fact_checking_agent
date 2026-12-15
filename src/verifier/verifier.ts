import { invokeJson, type ModelInvoker } from "../llm_client/index.ts";
import type { TaskQueue } from "../queue/index.ts";
import { getArticleState, saveClaimSample } from "../store/index.ts";
import type {
  ArticleCheckpoint,
  Claim,
  SampleVote,
  TokenUsage,
} from "../types.ts";
import {
  buildVerificationPrompt,
  VerificationResponseSchema,
} from "./prompt.ts";
import { buildPendingVerificationTasks } from "./tasks.ts";

/** Default independent verification sample count per claim. */
export const DEFAULT_VERIFICATION_K = 3;

/** Default non-zero sampling temperature so independent draws scatter on uncertainty. */
export const DEFAULT_VERIFICATION_TEMP = 0.5;

/** Options for running parallel independent verification across extracted claims. */
export interface VerifyClaimsOptions {
  articleId: string;
  claims: Claim[];
  samplesByClaimId?: Record<string, SampleVote[]>;
  k?: number;
  verificationTemp?: number;
  model?: string;
  apiKey?: string;
  storeDir?: string;
  queue: TaskQueue;
  invokeModel?: ModelInvoker;
}

/** Summary of verification execution, cache hits, failures, and token usage. */
export interface VerifyClaimsResult {
  samplesByClaimId: Record<string, SampleVote[]>;
  checkpoint: ArticleCheckpoint | null;
  totalExpected: number;
  resumedFromCache: number;
  executed: number;
  succeeded: number;
  failed: number;
  tokens: TokenUsage;
}

/**
 * Runs K independent verification calls per claim through the fair bounded queue,
 * isolates per-sample errors, and checkpoints each completed sample immediately.
 */
export async function verifyClaims(
  options: VerifyClaimsOptions,
): Promise<VerifyClaimsResult> {
  const k = options.k ?? DEFAULT_VERIFICATION_K;
  const verificationTemp =
    options.verificationTemp ?? DEFAULT_VERIFICATION_TEMP;

  if (!Number.isFinite(verificationTemp) || verificationTemp <= 0) {
    throw new Error(
      `Verification temperature must be > 0 for independent sampling, received: ${verificationTemp}`,
    );
  }

  const initialSamples = options.samplesByClaimId ?? {};
  const totalExpected = options.claims.length * k;
  const pendingTasks = buildPendingVerificationTasks(
    options.claims,
    initialSamples,
    k,
  );
  const resumedFromCache = totalExpected - pendingTasks.length;

  let succeeded = 0;
  let failed = 0;
  const totalTokens: TokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  await Promise.all(
    pendingTasks.map((task) =>
      options.queue.enqueue(options.articleId, async () => {
        const startedAt = Date.now();
        let sampleResult: SampleVote;

        try {
          const response = await invokeJson(
            {
              prompt: buildVerificationPrompt(task.claim.text),
              model: options.model,
              apiKey: options.apiKey,
              temperature: verificationTemp,
              queue: options.queue,
              invokeModel: options.invokeModel,
            },
            VerificationResponseSchema,
          );

          totalTokens.inputTokens += response.tokens.inputTokens;
          totalTokens.outputTokens += response.tokens.outputTokens;
          totalTokens.totalTokens += response.tokens.totalTokens;
          succeeded += 1;

          sampleResult = {
            sampleIndex: task.sampleIndex,
            ok: true,
            verdict: response.data.verdict,
            confidence: response.data.confidence,
            reasoning: response.data.reasoning,
            weight: 1.0,
            latencyMs: response.latencyMs,
            tokens: response.tokens,
          };
        } catch (error) {
          failed += 1;
          sampleResult = {
            sampleIndex: task.sampleIndex,
            ok: false,
            error: error instanceof Error ? error.message : String(error),
            weight: 1.0,
            latencyMs: Date.now() - startedAt,
          };
        }

        saveClaimSample(
          options.articleId,
          task.claim.claimId,
          sampleResult,
          options.storeDir,
        );
      }),
    ),
  );

  const latestCheckpoint = getArticleState(options.articleId, options.storeDir);
  return {
    samplesByClaimId: latestCheckpoint?.samplesByClaimId ?? initialSamples,
    checkpoint: latestCheckpoint,
    totalExpected,
    resumedFromCache,
    executed: pendingTasks.length,
    succeeded,
    failed,
    tokens: totalTokens,
  };
}
