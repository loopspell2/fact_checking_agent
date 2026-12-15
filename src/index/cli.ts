import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  getDefaultSampleArticle,
  getSampleArticle,
  listSampleArticles,
} from "../articles/index.ts";
import { DEFAULT_GEMINI_MODEL } from "../llm_client/index.ts";
import { DEFAULT_BATCH_SIZE } from "../queue/index.ts";
import type { ArticleConfig } from "../types.ts";
import {
  DEFAULT_VERIFICATION_K,
  DEFAULT_VERIFICATION_TEMP,
} from "../verifier/index.ts";

/** Parsed and validated CLI options for running the Fact-Checking Agent. */
export interface ParsedCliOptions {
  help: boolean;
  all: boolean;
  force: boolean;
  articleId?: string;
  filePath?: string;
  config: ArticleConfig;
}

/** Normalized article input passed into the pipeline orchestrator. */
export interface ArticleInput {
  id: string;
  title?: string;
  articleText: string;
}

function parsePositiveInt(raw: string, flagName: string): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1) {
    throw new Error(
      `Invalid ${flagName} value "${raw}". Expected a positive integer.`,
    );
  }
  return num;
}

function parsePositiveFloat(raw: string, flagName: string): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error(
      `Invalid ${flagName} value "${raw}". Expected a number > 0.`,
    );
  }
  return num;
}

/**
 * Formats CLI usage instructions, flag descriptions, and available sample IDs.
 */
export function formatCliHelp(): string {
  const sampleList = listSampleArticles()
    .map((article) => `    - ${article.id}: ${article.title}`)
    .join("\n");

  return [
    "Fact-Checking Agent CLI",
    "",
    "Usage:",
    "  node src/index.ts [options]",
    "  npm start -- [options]",
    "",
    "Options:",
    "  --article <id>       Run a built-in sample article (default: mixed-tech-science)",
    "  --file <path>        Fact-check an English article from a local .txt or .md file",
    "  --all                Queue all built-in sample articles concurrently",
    `  --k <number>         Independent verification votes per claim (default: ${DEFAULT_VERIFICATION_K})`,
    `  --batch-size <num>   Max concurrent LLM calls in fair queue (default: ${DEFAULT_BATCH_SIZE})`,
    `  --temp <number>      Verification sampling temperature > 0 (default: ${DEFAULT_VERIFICATION_TEMP})`,
    `  --model <name>       Gemini model override (default: GEMINI_MODEL or ${DEFAULT_GEMINI_MODEL})`,
    "  --force              Clear cached DONE checkpoint and re-run from scratch",
    "  -h, --help           Show this help message",
    "",
    "Built-in sample articles:",
    sampleList,
  ].join("\n");
}

/**
 * Parses and validates CLI arguments against Node's util.parseArgs and .env defaults.
 */
export function parseCliArgs(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
): ParsedCliOptions {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      article: { type: "string" },
      file: { type: "string" },
      all: { type: "boolean", default: false },
      k: { type: "string" },
      "batch-size": { type: "string" },
      temp: { type: "string" },
      model: { type: "string" },
      force: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    return {
      help: true,
      all: false,
      force: false,
      config: {
        model: (env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL).trim(),
        k: DEFAULT_VERIFICATION_K,
        verificationTemp: DEFAULT_VERIFICATION_TEMP,
        batchSize: DEFAULT_BATCH_SIZE,
      },
    };
  }

  const modeCount =
    Number(Boolean(values.article)) +
    Number(Boolean(values.file)) +
    Number(Boolean(values.all));

  if (modeCount > 1) {
    throw new Error(
      "Flags --article, --file, and --all are mutually exclusive. Choose only one.",
    );
  }

  const k = parsePositiveInt(
    values.k ?? env.FACT_CHECK_K ?? String(DEFAULT_VERIFICATION_K),
    "--k",
  );
  const batchSize = parsePositiveInt(
    values["batch-size"] ??
      env.FACT_CHECK_BATCH_SIZE ??
      String(DEFAULT_BATCH_SIZE),
    "--batch-size",
  );
  const verificationTemp = parsePositiveFloat(
    values.temp ?? env.FACT_CHECK_TEMP ?? String(DEFAULT_VERIFICATION_TEMP),
    "--temp",
  );
  const model = (
    values.model ??
    env.GEMINI_MODEL ??
    DEFAULT_GEMINI_MODEL
  ).trim();

  if (!model) {
    throw new Error("Model name cannot be empty.");
  }

  return {
    help: false,
    all: Boolean(values.all),
    force: Boolean(values.force),
    articleId: values.article,
    filePath: values.file,
    config: {
      model,
      k,
      verificationTemp,
      batchSize,
    },
  };
}

/**
 * Resolves the target article text(s) from --all, --file, --article, or default sample.
 */
export function resolveArticleInputs(
  options: ParsedCliOptions,
): ArticleInput[] {
  if (options.all) {
    return listSampleArticles().map((sample) => ({
      id: sample.id,
      title: sample.title,
      articleText: sample.text,
    }));
  }

  if (options.filePath) {
    const resolvedPath = path.resolve(process.cwd(), options.filePath);
    if (!existsSync(resolvedPath)) {
      throw new Error(`Input file not found: ${resolvedPath}`);
    }
    const articleText = readFileSync(resolvedPath, "utf8");
    if (!articleText.trim()) {
      throw new Error(`Input file is empty: ${resolvedPath}`);
    }
    const fileName = path.basename(resolvedPath);
    return [
      {
        id: path.basename(resolvedPath, path.extname(resolvedPath)) || "file",
        title: fileName,
        articleText,
      },
    ];
  }

  if (options.articleId) {
    const sample = getSampleArticle(options.articleId);
    if (!sample) {
      const available = listSampleArticles()
        .map((s) => s.id)
        .join(", ");
      throw new Error(
        `Unknown sample article "${options.articleId}". Available IDs: ${available}`,
      );
    }
    return [
      {
        id: sample.id,
        title: sample.title,
        articleText: sample.text,
      },
    ];
  }

  const fallback = getDefaultSampleArticle();
  return [
    {
      id: fallback.id,
      title: fallback.title,
      articleText: fallback.text,
    },
  ];
}
