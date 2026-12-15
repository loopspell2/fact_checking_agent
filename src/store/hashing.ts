import { createHash } from "node:crypto";

/**
 * Normalizes article line endings and trims surrounding whitespace so minor
 * formatting differences map to the same deterministic article ID.
 */
export function normalizeArticleText(articleText: string): string {
  return articleText.replace(/\r\n?/g, "\n").trim();
}

/**
 * Computes a deterministic 64-character SHA-256 hex digest for an article.
 */
export function computeArticleId(articleText: string): string {
  const normalized = normalizeArticleText(articleText);
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}
