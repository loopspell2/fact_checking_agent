export {
  aggregateArticleVerdicts,
  type AggregateVerdictsOptions,
  type AggregateVerdictsResult,
} from "./aggregator.ts";
export {
  DEFAULT_MIN_CONFIDENCE,
  resolveClaimVerdict,
  type PessimismOptions,
} from "./pessimism.ts";
export {
  checkCompletionThreshold,
  DEFAULT_MIN_COMPLETION_RATE,
  type CompletionThresholdResult,
} from "./threshold.ts";
export { tallyWeightedVotes, type VoteTallyResult } from "./voting.ts";
