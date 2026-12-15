import type { z } from "zod";

/**
 * Error thrown when an LLM response cannot be parsed as JSON or fails Zod validation.
 * Treated as retryable so transient formatting slips trigger another attempt.
 */
export class JsonParseValidationError extends Error {
  readonly rawText: string;

  constructor(message: string, rawText: string) {
    super(message);
    this.name = "JsonParseValidationError";
    this.rawText = rawText;
  }
}

/**
 * Strips markdown code fences and extracts the outermost JSON object or array
 * when surrounding prose is present.
 */
export function stripMarkdownFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const unfenced = (fenceMatch?.[1] ?? trimmed).trim();

  if (unfenced.startsWith("{") || unfenced.startsWith("[")) {
    return unfenced;
  }

  const firstObj = unfenced.indexOf("{");
  const firstArr = unfenced.indexOf("[");
  const startCandidates = [firstObj, firstArr].filter((idx) => idx >= 0);
  if (startCandidates.length === 0) {
    return unfenced;
  }

  const start = Math.min(...startCandidates);
  const openChar = unfenced[start];
  const closeChar = openChar === "[" ? "]" : "}";
  const end = unfenced.lastIndexOf(closeChar);

  if (end > start) {
    return unfenced.slice(start, end + 1).trim();
  }

  return unfenced;
}

/**
 * Converts mixed prompt-spec keys (e.g. "Claim ID", "span_start", "Verdict") to camelCase.
 */
export function normalizeKeyToCamelCase(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) {
    return trimmed;
  }

  if (/[\s_-]/.test(trimmed)) {
    const parts = trimmed.split(/[\s_-]+/).filter(Boolean);
    return parts
      .map((part, index) => {
        const lower = part.toLowerCase();
        if (index === 0) {
          return lower;
        }
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      })
      .join("");
  }

  if (trimmed === trimmed.toUpperCase()) {
    return trimmed.toLowerCase();
  }

  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

/**
 * Recursively normalizes object keys across parsed JSON arrays and nested objects.
 */
export function normalizeKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeKeysDeep(item));
  }

  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(
      value as Record<string, unknown>,
    )) {
      result[normalizeKeyToCamelCase(key)] = normalizeKeysDeep(entryValue);
    }
    return result;
  }

  return value;
}

/**
 * Parses raw LLM text into JSON, normalizes keys, and validates against a Zod schema.
 */
export function parseAndValidateJson<S extends z.ZodTypeAny>(
  rawText: string,
  schema: S,
): z.infer<S> {
  const cleaned = stripMarkdownFences(rawText);

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new JsonParseValidationError(
      `Invalid JSON from LLM: ${detail}`,
      rawText,
    );
  }

  const normalized = normalizeKeysDeep(parsed);
  const validation = schema.safeParse(normalized);
  if (!validation.success) {
    const issues = validation.error.issues
      .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
      .join("; ");
    throw new JsonParseValidationError(
      `LLM JSON failed schema validation: ${issues}`,
      rawText,
    );
  }

  return validation.data;
}
