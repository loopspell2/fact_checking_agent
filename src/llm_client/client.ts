import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { z } from "zod";
import type { TaskQueue } from "../queue/index.ts";
import type { TokenUsage } from "../types.ts";
import {
  createGeminiModel,
  DEFAULT_GEMINI_MODEL,
  extractResponseText,
  extractTokenUsage,
} from "./gemini.ts";
import { parseAndValidateJson } from "./parser.ts";
import {
  computeBackoffDelayMs,
  DEFAULT_BASE_DELAY_MS,
  DEFAULT_MAX_DELAY_MS,
  DEFAULT_MAX_RETRIES,
  isRateLimitError,
  isRetryableError,
  sleep,
} from "./retry.ts";

/** Hook signature for injecting a mock or custom model invoker (primarily for testing). */
export type ModelInvoker = (params: {
  model: string;
  temperature?: number;
  maxOutputTokens?: number;
  prompt: string;
  systemPrompt?: string;
}) => Promise<unknown>;

/** Options accepted by invokeText and invokeJson. */
export interface LlmCallOptions {
  prompt: string;
  systemPrompt?: string;
  model?: string;
  apiKey?: string;
  temperature?: number;
  maxOutputTokens?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  /** Optional queue handle notified on 429 rate limits so sibling workers pause too. */
  queue?: Pick<TaskQueue, "notifyRateLimit">;
  /** Optional custom invoker used in place of live ChatGoogleGenerativeAI calls. */
  invokeModel?: ModelInvoker;
}

/** Result returned by every LLM invocation, including timing and token telemetry. */
export interface LlmCallResult<T> {
  data: T;
  rawText: string;
  latencyMs: number;
  tokens: TokenUsage;
  attempts: number;
}

function addTokens(acc: TokenUsage, next: TokenUsage): TokenUsage {
  return {
    inputTokens: acc.inputTokens + next.inputTokens,
    outputTokens: acc.outputTokens + next.outputTokens,
    totalTokens: acc.totalTokens + next.totalTokens,
  };
}

async function runSingleModelAttempt(options: LlmCallOptions): Promise<unknown> {
  const modelName = options.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL;

  if (options.invokeModel) {
    return options.invokeModel({
      model: modelName,
      temperature: options.temperature,
      maxOutputTokens: options.maxOutputTokens,
      prompt: options.prompt,
      systemPrompt: options.systemPrompt,
    });
  }

  const model = createGeminiModel({
    model: modelName,
    apiKey: options.apiKey,
    temperature: options.temperature,
    maxOutputTokens: options.maxOutputTokens,
  });

  if (options.systemPrompt) {
    return model.invoke([
      new SystemMessage(options.systemPrompt),
      new HumanMessage(options.prompt),
    ]);
  }

  return model.invoke(options.prompt);
}

async function executeWithRetries<T>(
  options: LlmCallOptions,
  transform: (rawText: string) => T,
): Promise<LlmCallResult<T>> {
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  const startedAt = Date.now();

  let totalTokens: TokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await runSingleModelAttempt(options);
      const rawText = extractResponseText(response);
      totalTokens = addTokens(totalTokens, extractTokenUsage(response));
      const data = transform(rawText);

      return {
        data,
        rawText,
        latencyMs: Date.now() - startedAt,
        tokens: totalTokens,
        attempts: attempt + 1,
      };
    } catch (error) {
      const canRetry = attempt < maxRetries && isRetryableError(error);
      if (!canRetry) {
        throw error;
      }

      const delayMs = computeBackoffDelayMs(attempt, baseDelayMs, maxDelayMs);
      if (isRateLimitError(error)) {
        options.queue?.notifyRateLimit(delayMs);
      }

      await sleep(delayMs);
    }
  }

  throw new Error("Exhausted LLM retry loop unexpectedly.");
}

/**
 * Invokes the LLM for plain-text output with retries, backoff/jitter, and telemetry.
 */
export function invokeText(
  options: LlmCallOptions,
): Promise<LlmCallResult<string>> {
  return executeWithRetries(options, (rawText) => rawText.trim());
}

/**
 * Invokes the LLM for structured JSON output, stripping fences, normalizing keys,
 * and validating against the provided Zod schema (retrying malformed outputs).
 */
export function invokeJson<S extends z.ZodTypeAny>(
  options: LlmCallOptions,
  schema: S,
): Promise<LlmCallResult<z.infer<S>>> {
  return executeWithRetries(options, (rawText) =>
    parseAndValidateJson(rawText, schema),
  );
}
