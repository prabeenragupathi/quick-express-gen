#!/usr/bin/env node

import * as p from "@clack/prompts";
import chalk from "chalk";
import { readFile } from "node:fs/promises";
import { createApp, DestinationExistsError } from "../src/createApp.js";

const rawArgs = process.argv.slice(2);
const flags = {
  version: rawArgs.includes("--version") || rawArgs.includes("-v"),
  help: rawArgs.includes("--help") || rawArgs.includes("-h"),
  yes: rawArgs.includes("--yes") || rawArgs.includes("-y"),
  typescript: rawArgs.includes("--typescript"),
  noEslint: rawArgs.includes("--no-eslint"),
  noGit: rawArgs.includes("--no-git"),
};
const projectName = rawArgs.find((arg) => !arg.startsWith("-"));

async function main() {
  if (flags.version) {
    const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf-8"));
    console.log(`create-xpress v${pkg.version}`);
    return;
  }

  if (flags.help) {
    console.log(`Usage: npx create-xpress [project-name] [options]

Options:
  --typescript   Use TypeScript
  --no-eslint    Skip ESLint setup
  --no-git       Skip Git initialization
  -y, --yes      Accept generator defaults (ESLint setup may still prompt)
  -v, --version  Show version
  -h, --help     Show help`);
    return;
  }

  const defaults = {
    projectName: projectName || "server",
    language: flags.typescript ? "ts" : "js",
    eslint: !flags.noEslint,
    git: !flags.noGit,
  };

  let answers = {};
  if (!flags.yes && !(projectName && (flags.typescript || flags.noEslint || flags.noGit))) {
    p.intro(chalk.bgCyan.black(" 🚀 Create Xpress "));
    answers = await p.group(
      {
        projectName: () => projectName ?? p.text({
          message: "Project name:",
          initialValue: defaults.projectName,
        }),
        language: () => p.select({
          message: "Choose language:",
          options: [
            { value: "ts", label: "TypeScript" },
            { value: "js", label: "JavaScript" },
          ],
          initialValue: defaults.language,
        }),
        eslint: () => p.confirm({ message: "Include ESLint?", initialValue: defaults.eslint }),
        git: () => p.confirm({ message: "Initialize Git?", initialValue: defaults.git }),
      },
      {
        onCancel: () => {
          p.cancel("Operation cancelled.");
          process.exit(130);
        },
      },
    );
  }

  const finalOptions = { ...defaults, ...answers };
  finalOptions.projectName ||= defaults.projectName;
  const controller = new AbortController();
  let exitOnInterrupt;
  const interrupt = (code) => {
    exitOnInterrupt ??= code;
    controller.abort();
  };
  const onSigint = () => interrupt(130);
  const onSigterm = () => interrupt(143);
  process.on("SIGINT", onSigint);
  process.on("SIGTERM", onSigterm);

  const spinner = p.spinner({ cancelMessage: "Cancelling project creation...", onCancel: onSigint });
  spinner.start("Scaffolding your Express app...");
  try {
    await createApp(finalOptions, {
      signal: controller.signal,
      onProgress: (message) => spinner.message(message),
    });
    spinner.stop(chalk.green("Project created successfully!"));
    p.note(`cd ${JSON.stringify(finalOptions.projectName)}\nnpm run dev`, "Next steps:");
  } catch (error) {
    if (controller.signal.aborted && !(error instanceof AggregateError)) {
      spinner.stop("Project creation cancelled.");
      process.exitCode = exitOnInterrupt;
      return;
    }

    spinner.stop("Failed to create project.");
    if (error instanceof DestinationExistsError) console.error(chalk.red(error.message));
    else console.error(error);
    process.exitCode = exitOnInterrupt ?? 1;
  } finally {
    process.off("SIGINT", onSigint);
    process.off("SIGTERM", onSigterm);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
