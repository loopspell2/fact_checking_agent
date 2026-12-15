import type { ClaimVerdict } from "../types.ts";

/** Deterministic summary returned when an article yields 0 verifiable factual claims. */
export const ZERO_CLAIMS_SUMMARY =
  "Zero verifiable factual claims were identified in this article, so no fact-checking verdicts were required. The passage appears to consist entirely of non-factual statements such as opinions, predictions, or general commentary.";

/**
 * Builds the Report Synthesis prompt (temp = 0) aligned with Section 7.3 of
 * Fact_Checking_Agent.md and Section 8.3 of system_design.md.
 */
export function buildSynthesisPrompt(
  articleText: string,
  verdicts: ClaimVerdict[],
): string {
  const compactVerdicts = verdicts.map((verdict) => ({
    claimId: verdict.claimId,
    claimText: verdict.claimText,
    finalVerdict: verdict.finalVerdict,
    confidence: verdict.confidence,
    justification: verdict.justification,
    voteCounts: verdict.voteCounts,
  }));

  return [
    "You are a fact-checking editor writing a summary of findings.",
    "Below is an article followed by the verified verdict for each factual claim extracted from it.",
    "",
    "Your job is to write a 2-4 sentence summary paragraph for a reader who wants to know:",
    "- how many claims were checked",
    "- how many were supported, refuted, or unverifiable",
    "- which refuted or unverifiable claims are most significant.",
    "",
    "Rules:",
    "- Do not re-evaluate any verdict -- treat all verdicts as final.",
    "- Do not quote the article verbatim.",
    "- Be concise and natural in tone.",
    "- Return only the summary paragraph. No preambles.",
    "",
    "Article:",
    articleText,
    "",
    "Verdicts:",
    JSON.stringify(compactVerdicts, null, 2),
  ].join("\n");
}
