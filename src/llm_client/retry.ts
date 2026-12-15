import { JsonParseValidationError } from "./parser.ts";

/** Default retry and backoff settings for LLM requests. */
export const DEFAULT_MAX_RETRIES = 4;
export const DEFAULT_BASE_DELAY_MS = 1000;
export const DEFAULT_MAX_DELAY_MS = 30000;

function extractErrorText(error: unknown): string {
  if (error instanceof Error) {
    const code =
      "code" in error && typeof (error as { code: unknown }).code === "string"
        ? (error as { code: string }).code
        : "";
    const status =
      "status" in error &&
      (typeof (error as { status: unknown }).status === "number" ||
        typeof (error as { status: unknown }).status === "string")
        ? String((error as { status: unknown }).status)
        : "";
    return `${error.name} ${code} ${status} ${error.message}`.toLowerCase();
  }
  return String(error).toLowerCase();
}

/**
 * Returns true if the error indicates an HTTP 429 or quota/rate-limit condition.
 */
export function isRateLimitError(error: unknown): boolean {
  const text = extractErrorText(error);
  return (
    text.includes("429") ||
    text.includes("resource_exhausted") ||
    text.includes("rate limit") ||
    text.includes("too many requests") ||
    text.includes("quota")
  );
}

/**
 * Classifies whether a failed LLM attempt is transient/formatting-related and safe to retry.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof JsonParseValidationError) {
    return true;
  }

  if (isRateLimitError(error)) {
    return true;
  }

  const text = extractErrorText(error);
  if (
    text.includes("401") ||
    text.includes("403") ||
    text.includes("api_key_invalid") ||
    text.includes("missing gemini api key")
  ) {
    return false;
  }

  return (
    text.includes("503") ||
    text.includes("502") ||
    text.includes("504") ||
    text.includes("500") ||
    text.includes("etimedout") ||
    text.includes("econnreset") ||
    text.includes("eai_again") ||
    text.includes("timeout") ||
    text.includes("timed out") ||
    text.includes("fetch failed") ||
    text.includes("network") ||
    text.includes("unavailable") ||
    text.includes("overloaded")
  );
}

/**
 * Computes exponential backoff delay with full jitter:
 * min(maxDelayMs, baseDelayMs * 2^attempt) * (0.5 + Math.random()).
 */
export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs: number = DEFAULT_BASE_DELAY_MS,
  maxDelayMs: number = DEFAULT_MAX_DELAY_MS,
): number {
  const capped = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
  return Math.round(capped * (0.5 + Math.random()));
}

/**
 * Async sleep helper used between retry attempts.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
