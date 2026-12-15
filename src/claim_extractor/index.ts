export { deduplicateClaims, normalizeClaimForDedupe } from "./dedupe.ts";
export {
  extractClaims,
  type ExtractClaimsOptions,
  type ExtractClaimsResult,
} from "./extractor.ts";
export {
  buildClaimExtractionPrompt,
  ensureClaimUuid,
  ExtractedClaimsResponseSchema,
  RawExtractedClaimSchema,
  type RawExtractedClaim,
} from "./prompt.ts";
export { repairClaimSpan, type ClaimSpan } from "./spans.ts";
