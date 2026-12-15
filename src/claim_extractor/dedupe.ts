import type { Claim } from "../types.ts";

/**
 * Normalizes claim text for duplicate detection (lowercase, collapsed whitespace,
 * and stripped trailing punctuation).
 */
export function normalizeClaimForDedupe(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?;:,]+$/g, "")
    .trim();
}

/**
 * Removes exact and near-identical duplicate claims while preserving first-seen order.
 */
export function deduplicateClaims(claims: Claim[]): Claim[] {
  const seen = new Set<string>();
  const unique: Claim[] = [];

  for (const claim of claims) {
    const normalized = normalizeClaimForDedupe(claim.text);
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    unique.push(claim);
  }

  return unique;
}
