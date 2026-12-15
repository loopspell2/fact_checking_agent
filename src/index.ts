import dotenv from "dotenv";
import {
  formatCliHelp,
  parseCliArgs,
  resolveArticleInputs,
  runFactCheckBatch,
} from "./index/index.ts";

async function main(): Promise<void> {
  dotenv.config();

  const parsed = parseCliArgs(process.argv.slice(2));
  if (parsed.help) {
    console.log(formatCliHelp());
    return;
  }

  const inputs = resolveArticleInputs(parsed);
  await runFactCheckBatch(inputs, {
    config: parsed.config,
    force: parsed.force,
  });
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
