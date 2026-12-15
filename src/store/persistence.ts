import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import type { ArticleCheckpoint } from "../types.ts";

/** Default directory where per-article checkpoint JSON files are persisted. */
export const DEFAULT_STORE_DIR: string = path.resolve(
  process.cwd(),
  "logs",
  "fact_checking_agent",
  "store",
);

function resolveCheckpointPath(articleId: string, storeDir: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(articleId)) {
    throw new Error(`Invalid articleId format: "${articleId}"`);
  }
  return path.join(storeDir, `${articleId}.json`);
}

/**
 * Reads an existing article checkpoint from disk, or returns null if none exists.
 */
export function getArticleState(
  articleId: string,
  storeDir: string = DEFAULT_STORE_DIR,
): ArticleCheckpoint | null {
  const filePath = resolveCheckpointPath(articleId, storeDir);
  if (!existsSync(filePath)) {
    return null;
  }

  const raw = readFileSync(filePath, "utf8");
  return JSON.parse(raw) as ArticleCheckpoint;
}

/**
 * Persists an article checkpoint atomically via temp-file write + rename.
 */
export function saveArticleState(
  state: ArticleCheckpoint,
  storeDir: string = DEFAULT_STORE_DIR,
): void {
  mkdirSync(storeDir, { recursive: true });

  const filePath = resolveCheckpointPath(state.articleId, storeDir);
  const tempPath = `${filePath}.${process.pid}.tmp`;
  const payload = JSON.stringify(state, null, 2);

  try {
    writeFileSync(tempPath, payload, "utf8");
    renameSync(tempPath, filePath);
  } catch (error) {
    rmSync(tempPath, { force: true });
    throw error;
  }
}

/**
 * Deletes a persisted checkpoint for an article (used by --force runs).
 * Returns true if a checkpoint file existed and was removed.
 */
export function clearArticleState(
  articleId: string,
  storeDir: string = DEFAULT_STORE_DIR,
): boolean {
  const filePath = resolveCheckpointPath(articleId, storeDir);
  if (!existsSync(filePath)) {
    return false;
  }

  rmSync(filePath, { force: true });
  return true;
}
