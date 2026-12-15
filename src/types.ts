/** Lifecycle states for an article in the checkpoint store. */
export type ArticleStatus = "EXTRACTING" | "VERIFYING" | "AGGREGATING" | "DONE";

/** Canonical verdict values produced by verification and aggregation. */
export type Verdict = "Supported" | "Refuted" | "Unverifiable";

/** Token usage metadata captured from an LLM invocation. */
export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

/** Run configuration stored alongside an article checkpoint. */
export interface ArticleConfig {
  model: string;
  k: number;
  verificationTemp: number;
  batchSize: number;
}

/** An atomic, self-contained factual claim extracted from an article. */
export interface Claim {
  claimId: string;
  text: string;
  spanStart: number;
  spanEnd: number;
}

/** Result of a successful independent verification sample. */
export interface SampleVoteSuccess {
  sampleIndex: number;
  ok: true;
  verdict: Verdict;
  confidence: number;
  reasoning: string;
  /** Optional reliability weight for heterogeneous multi-model voting (defaults to 1.0). */
  weight?: number;
  latencyMs: number;
  tokens: TokenUsage;
}

/** Result of a failed verification sample, isolated so partial errors do not crash the batch. */
export interface SampleVoteFailure {
  sampleIndex: number;
  ok: false;
  error: string;
  weight?: number;
  latencyMs: number;
  tokens?: TokenUsage;
}

/** Discriminated union representing one verification sample outcome. */
export type SampleVote = SampleVoteSuccess | SampleVoteFailure;

/** Per-verdict vote counts (or weighted totals) for a single claim. */
export interface VoteCounts {
  Supported: number;
  Refuted: number;
  Unverifiable: number;
}

/** Aggregated final verdict and supporting evidence for a single claim. */
export interface ClaimVerdict {
  claimId: string;
  claimText: string;
  spanStart: number;
  spanEnd: number;
  finalVerdict: Verdict;
  confidence: number;
  justification: string;
  completionRate: number;
  voteCounts: VoteCounts;
  votes: SampleVote[];
}

/** Summary counts across all claims in an article report. */
export interface ReportStats {
  totalClaims: number;
  supported: number;
  refuted: number;
  unverifiable: number;
}

/** Final fact-checking report returned by the pipeline and persisted at DONE. */
export interface FactCheckReport {
  articleId: string;
  summary: string;
  stats: ReportStats;
  verdicts: ClaimVerdict[];
  generatedAt: string;
}

/** Full checkpoint record persisted at logs/fact_checking_agent/store/<articleId>.json. */
export interface ArticleCheckpoint {
  articleId: string;
  status: ArticleStatus;
  createdAt: string;
  updatedAt: string;
  config: ArticleConfig;
  articleText: string;
  claims: Claim[];
  samplesByClaimId: Record<string, SampleVote[]>;
  verdicts: ClaimVerdict[];
  report: FactCheckReport | null;
}
