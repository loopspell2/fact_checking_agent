import type {
  ArticleCheckpoint,
  ArticleConfig,
  Claim,
  ClaimVerdict,
  FactCheckReport,
  SampleVote,
} from "../types.ts";
import { computeArticleId, normalizeArticleText } from "./hashing.ts";
import {
  DEFAULT_STORE_DIR,
  getArticleState,
  saveArticleState,
} from "./persistence.ts";

function requireArticleState(
  articleId: string,
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint {
  const state = getArticleState(articleId, storeDir);
  if (!state) {
    throw new Error(`Checkpoint not found for articleId "${articleId}"`);
  }
  return state;
}

/**
 * Initializes and persists a fresh EXTRACTING checkpoint for an article.
 */
export function initArticleState(
  articleText: string,
  config: ArticleConfig,
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint {
  const normalizedText = normalizeArticleText(articleText);
  const articleId = computeArticleId(normalizedText);
  const now = new Date().toISOString();

  const state: ArticleCheckpoint = {
    articleId,
    status: "EXTRACTING",
    createdAt: now,
    updatedAt: now,
    config,
    articleText: normalizedText,
    claims: [],
    samplesByClaimId: {},
    verdicts: [],
    report: null,
  };

  saveArticleState(state, storeDir);
  return state;
}

/**
 * Loads an existing checkpoint for the article or initializes a new one.
 */
export function getOrInitArticleState(
  articleText: string,
  config: ArticleConfig,
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint {
  const articleId = computeArticleId(articleText);
  const existing = getArticleState(articleId, storeDir);
  if (existing) {
    return existing;
  }
  return initArticleState(articleText, config, storeDir);
}

/**
 * Saves extracted claims and transitions the checkpoint to VERIFYING.
 */
export function saveExtractedClaims(
  articleId: string,
  claims: Claim[],
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint {
  const state = requireArticleState(articleId, storeDir);
  const samplesByClaimId: Record<string, SampleVote[]> = {};
  for (const claim of claims) {
    samplesByClaimId[claim.claimId] = [];
  }

  const updated: ArticleCheckpoint = {
    ...state,
    status: "VERIFYING",
    updatedAt: new Date().toISOString(),
    claims,
    samplesByClaimId,
    verdicts: [],
    report: null,
  };

  saveArticleState(updated, storeDir);
  return updated;
}

/**
 * Upserts a single verification sample vote for a claim and persists the checkpoint.
 */
export function saveClaimSample(
  articleId: string,
  claimId: string,
  sampleResult: SampleVote,
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint {
  const state = requireArticleState(articleId, storeDir);
  const existingSamples = state.samplesByClaimId[claimId] ?? [];
  const filtered = existingSamples.filter(
    (s) => s.sampleIndex !== sampleResult.sampleIndex,
  );
  const nextSamples = [...filtered, sampleResult].sort(
    (a, b) => a.sampleIndex - b.sampleIndex,
  );

  const updated: ArticleCheckpoint = {
    ...state,
    updatedAt: new Date().toISOString(),
    samplesByClaimId: {
      ...state.samplesByClaimId,
      [claimId]: nextSamples,
    },
  };

  saveArticleState(updated, storeDir);
  return updated;
}

/**
 * Saves aggregated claim verdicts and transitions the checkpoint to AGGREGATING.
 */
export function saveVerdicts(
  articleId: string,
  verdicts: ClaimVerdict[],
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint {
  const state = requireArticleState(articleId, storeDir);
  const updated: ArticleCheckpoint = {
    ...state,
    status: "AGGREGATING",
    updatedAt: new Date().toISOString(),
    verdicts,
  };

  saveArticleState(updated, storeDir);
  return updated;
}

/**
 * Saves the synthesized final report and transitions the checkpoint to DONE.
 */
export function saveFinalReport(
  articleId: string,
  report: FactCheckReport,
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint {
  const state = requireArticleState(articleId, storeDir);
  const updated: ArticleCheckpoint = {
    ...state,
    status: "DONE",
    updatedAt: new Date().toISOString(),
    report,
  };

  saveArticleState(updated, storeDir);
  return updated;
}
