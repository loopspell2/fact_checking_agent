import { z } from "zod";
import type { Verdict } from "../types.ts";

const VerdictSchema = z
  .string()
  .trim()
  .transform((value, ctx): Verdict => {
    const normalized = value.toLowerCase();
    if (normalized === "supported") {
      return "Supported";
    }
    if (
      normalized === "refuted" ||
      normalized === "refute" ||
      normalized === "refute it"
    ) {
      return "Refuted";
    }
    if (normalized === "unverifiable") {
      return "Unverifiable";
    }

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid verdict "${value}". Expected Supported, Refuted, or Unverifiable.`,
    });
    return z.NEVER;
  });

/** Zod schema validating and normalizing one independent verification vote. */
export const VerificationResponseSchema = z.object({
  verdict: VerdictSchema,
  confidence: z.coerce.number().min(0).max(1),
  reasoning: z.string().trim().min(1),
});

export type VerificationResponse = z.infer<typeof VerificationResponseSchema>;

/**
 * Builds an isolated single-claim Verification Prompt (Section 7.2 of Fact_Checking_Agent.md)
 * with zero shared conversation history.
 */
export function buildVerificationPrompt(claimText: string): string {
  return [
    "You are a fact-checking agent with broad world knowledge.",
    "Evaluate the following claim and return a verdict.",
    `Claim: ${claimText}`,
    "",
    "Verdicts:",
    "1. Supported: the claim is accurate based on your knowledge.",
    "2. Refuted: the claim is demonstrably false based on your knowledge.",
    "3. Unverifiable: you lack sufficient knowledge to evaluate the claim, or it is ambiguous.",
    "",
    "Rules:",
    "- Do not hedge -- pick the single best verdict.",
    "- If you are uncertain, prefer Unverifiable over low-confidence Supported or Refuted.",
    "- Return only valid JSON. No preamble. No markdown fences.",
    "",
    "Schema:",
    "{",
    '  "Verdict": "Supported" | "Refuted" | "Unverifiable",',
    '  "Confidence": <Float 0.0 to 1.0>,',
    '  "Reasoning": "<One to three sentences explaining your verdict>"',
    "}",
  ].join("\n");
}
