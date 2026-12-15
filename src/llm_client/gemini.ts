import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import dotenv from "dotenv";
import type { TokenUsage } from "../types.ts";

let envLoaded = false;

function ensureEnvLoaded(): void {
  if (!envLoaded) {
    dotenv.config();
    envLoaded = true;
  }
}

/** Default Gemini model used when GEMINI_MODEL is not configured. */
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

/** Resolved Gemini credentials and model selection. */
export interface GeminiConfig {
  apiKey: string;
  model: string;
}

/** Options for creating a ChatGoogleGenerativeAI model instance. */
export interface CreateGeminiModelOptions {
  model?: string;
  apiKey?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

/**
 * Resolves Gemini API key and model name from explicit overrides or environment variables.
 */
export function resolveGeminiConfig(
  overrides: { model?: string; apiKey?: string } = {},
): GeminiConfig {
  ensureEnvLoaded();

  const apiKey = (
    overrides.apiKey ??
    process.env.GOOGLE_API_KEY ??
    process.env.GEMINI_API_KEY ??
    ""
  ).trim();

  if (!apiKey || apiKey === "your_google_api_key_here") {
    throw new Error(
      "Missing Gemini API key. Set GOOGLE_API_KEY (or GEMINI_API_KEY) in .env.",
    );
  }

  const model = (
    overrides.model ??
    process.env.GEMINI_MODEL ??
    DEFAULT_GEMINI_MODEL
  ).trim();

  return { apiKey, model };
}

/**
 * Creates a standalone ChatGoogleGenerativeAI instance configured for fact-checking calls.
 */
export function createGeminiModel(
  options: CreateGeminiModelOptions = {},
): ChatGoogleGenerativeAI {
  const config = resolveGeminiConfig({
    model: options.model,
    apiKey: options.apiKey,
  });

  return new ChatGoogleGenerativeAI({
    model: config.model,
    apiKey: config.apiKey,
    temperature: options.temperature,
    maxOutputTokens: options.maxOutputTokens,
  });
}

/**
 * Extracts plain text from a LangChain AIMessage / AIMessageChunk or raw string response.
 */
export function extractResponseText(response: unknown): string {
  if (typeof response === "string") {
    return response;
  }

  if (response && typeof response === "object" && "content" in response) {
    const content = (response as { content: unknown }).content;
    if (typeof content === "string") {
      return content;
    }
    if (Array.isArray(content)) {
      return content
        .map((part) => {
          if (typeof part === "string") {
            return part;
          }
          if (
            part &&
            typeof part === "object" &&
            "text" in part &&
            typeof (part as { text: unknown }).text === "string"
          ) {
            return (part as { text: string }).text;
          }
          return "";
        })
        .join("");
    }
  }

  return "";
}

function asNonNegativeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

/**
 * Extracts token usage counts from a LangChain response, defaulting missing fields to 0.
 */
export function extractTokenUsage(response: unknown): TokenUsage {
  if (!response || typeof response !== "object") {
    return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  }

  const record = response as Record<string, unknown>;
  const usageMeta = record.usage_metadata as Record<string, unknown> | undefined;
  if (usageMeta && typeof usageMeta === "object") {
    const inputTokens = asNonNegativeNumber(usageMeta.input_tokens);
    const outputTokens = asNonNegativeNumber(usageMeta.output_tokens);
    const totalTokens =
      asNonNegativeNumber(usageMeta.total_tokens) || inputTokens + outputTokens;
    return { inputTokens, outputTokens, totalTokens };
  }

  const responseMeta = record.response_metadata as
    | Record<string, unknown>
    | undefined;
  const tokenUsage = responseMeta?.tokenUsage as
    | Record<string, unknown>
    | undefined;
  if (tokenUsage && typeof tokenUsage === "object") {
    const inputTokens = asNonNegativeNumber(tokenUsage.promptTokens);
    const outputTokens = asNonNegativeNumber(tokenUsage.completionTokens);
    const totalTokens =
      asNonNegativeNumber(tokenUsage.totalTokens) || inputTokens + outputTokens;
    return { inputTokens, outputTokens, totalTokens };
  }

  return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
}
