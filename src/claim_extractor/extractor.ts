import { invokeJson, type ModelInvoker } from "../llm_client/index.ts";
import type { TaskQueue } from "../queue/index.ts";
import { saveExtractedClaims } from "../store/index.ts";
import type { ArticleCheckpoint, Claim, TokenUsage } from "../types.ts";
import { deduplicateClaims } from "./dedupe.ts";
import {
  buildClaimExtractionPrompt,
  ensureClaimUuid,
  ExtractedClaimsResponseSchema,
} from "./prompt.ts";
import { repairClaimSpan } from "./spans.ts";

/** Options for extracting verifiable factual claims from an article. */
export interface ExtractClaimsOptions {
  articleId: string;
  articleText: string;
  model?: string;
  apiKey?: string;
  storeDir?: string;
  queue?: TaskQueue;
  invokeModel?: ModelInvoker;
}

/** Output returned after claim extraction and checkpointing. */
export interface ExtractClaimsResult {
  claims: Claim[];
  checkpoint: ArticleCheckpoint;
  latencyMs: number;
  tokens: TokenUsage;
  attempts: number;
}

/**
 * Extracts atomic factual claims at temperature = 0, repairs character spans,
 * deduplicates claims, handles 0-claim articles cleanly, and persists the VERIFYING checkpoint.
 */
export async function extractClaims(
  options: ExtractClaimsOptions,
): Promise<ExtractClaimsResult> {
  const prompt = buildClaimExtractionPrompt(options.articleText);

  const runExtraction = () =>
    invokeJson(
      {
        prompt,
        model: options.model,
        apiKey: options.apiKey,
        temperature: 0,
        queue: options.queue,
        invokeModel: options.invokeModel,
      },
      ExtractedClaimsResponseSchema,
    );

  const response = options.queue
    ? await options.queue.enqueue(options.articleId, runExtraction)
    : await runExtraction();

  const repairedClaims: Claim[] = response.data.map((raw) => {
    const span = repairClaimSpan(
      options.articleText,
      raw.text,
      raw.spanStart ?? -1,
      raw.spanEnd ?? -1,
    );

    return {
      claimId: ensureClaimUuid(raw.claimId),
      text: raw.text.trim(),
      spanStart: span.spanStart,
      spanEnd: span.spanEnd,
    };
  });

  const claims = deduplicateClaims(repairedClaims);
  const checkpoint = saveExtractedClaims(
    options.articleId,
    claims,
    options.storeDir,
  );

  return {
    claims,
    checkpoint,
    latencyMs: response.latencyMs,
    tokens: response.tokens,
    attempts: response.attempts,
  };
}
