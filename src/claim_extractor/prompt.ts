import { randomUUID } from "node:crypto";
import { z } from "zod";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Zod schema for one raw claim object returned by the extraction LLM call. */
export const RawExtractedClaimSchema = z.object({
  claimId: z.string().optional(),
  text: z.string().trim().min(1),
  spanStart: z.coerce.number().int().nullish(),
  spanEnd: z.coerce.number().int().nullish(),
});

/** Zod schema for the full JSON array returned by claim extraction. */
export const ExtractedClaimsResponseSchema = z.array(RawExtractedClaimSchema);

export type RawExtractedClaim = z.infer<typeof RawExtractedClaimSchema>;

/**
 * Builds the Claim Extraction prompt (temp = 0) aligned with Section 7.1 of Fact_Checking_Agent.md.
 */
export function buildClaimExtractionPrompt(articleText: string): string {
  return [
    "You are a precise fact-seeking assistant.",
    "Given the following article, extract every atomic verifiable factual claim.",
    "Rules:",
    "- Include only objective, checkable facts (names, dates, numbers, events, attributions).",
    "- Exclude opinions, predictions, rhetorical questions, and tautologies.",
    "- Each claim must be self-contained -- do not use pronouns that refer outside the claim.",
    "- If the article contains no verifiable factual claims, return [].",
    "- Return only a JSON array. No preamble. No markdown fences.",
    "Schema:",
    "[",
    "  {",
    '    "claim_id": "<UUID>",',
    '    "text": "<the claim as a standalone sentence>",',
    '    "span_start": <character offset in original article>,',
    '    "span_end": <character offset in original article>',
    "  }",
    "]",
    "",
    "Article:",
    articleText,
  ].join("\n");
}

/**
 * Preserves a valid UUID from the LLM response or generates a fresh UUID v4.
 */
export function ensureClaimUuid(maybeId?: string): string {
  const trimmed = maybeId?.trim();
  if (trimmed && UUID_REGEX.test(trimmed)) {
    return trimmed;
  }
  return randomUUID();
}
