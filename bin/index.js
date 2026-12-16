#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";
import { presets, resolveFeatures } from "../src/features/presets.js";

const addUsage = `Usage: npx create-xpress add <module-name> [--dry-run]

Run from the generated project root. Creates and registers a CRUD module.
  --dry-run     Preview files and registration without writing
  -h, --help   Show this help`;

const usage = `Usage: npx create-xpress [project-name] [options]
       npx create-xpress add <module-name> [--dry-run]

Use . as the project name to scaffold in the current directory.

Options:
  --language <js|ts>                     Choose JavaScript or TypeScript (default: js)
  --typescript                           Shorthand for --language ts
  --template <minimal|api|full>          Choose a starter preset (default: minimal)
  --docker, --no-docker                  Include or omit Docker files
  --ci, --no-ci                          Include or omit GitHub Actions CI
  --eslint, --no-eslint                  Include or skip ESLint (default: include)
  --git, --no-git                        Initialize or skip Git (default: initialize)
  --package-manager <npm|pnpm|yarn|bun>   Select a package manager (default: detected, or npm)
  --install, --no-install                Install or skip dependencies (default: install)
  --dry-run                              Preview changes without writing files or running commands
  --verbose                              Show subprocess output and detailed errors
  -y, --yes                              Use defaults for unspecified options without prompting
  -v, --version                          Show version
  -h, --help                             Show help`;

function parseCli(args, parseArgs) {
  const { values, positionals, tokens } = parseArgs({
    args,
    strict: true,
    allowPositionals: true,
    tokens: true,
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      yes: { type: "boolean", short: "y" },
      typescript: { type: "boolean" },
      language: { type: "string" },
      template: { type: "string" },
      docker: { type: "boolean" },
      "no-docker": { type: "boolean" },
      ci: { type: "boolean" },
      "no-ci": { type: "boolean" },
      eslint: { type: "boolean" },
      "no-eslint": { type: "boolean" },
      git: { type: "boolean" },
      "no-git": { type: "boolean" },
      install: { type: "boolean" },
      "no-install": { type: "boolean" },
      "package-manager": { type: "string" },
      "dry-run": { type: "boolean" },
      verbose: { type: "boolean" },
    },
  });

  if (positionals.length > 1)
    throw new Error("Only one project name may be provided.");
  if (
    values.language !== undefined &&
    !["js", "ts"].includes(values.language)
  ) {
    throw new Error("--language must be js or ts.");
  }
  const packageManager = values["package-manager"];
  if (
    packageManager !== undefined &&
    !["npm", "pnpm", "yarn", "bun"].includes(packageManager)
  ) {
    throw new Error("--package-manager must be npm, pnpm, yarn, or bun.");
  }

  const bool = (name) => {
    const token = tokens.findLast(
      (entry) =>
        entry.kind === "option" &&
        (entry.name === name || entry.name === `no-${name}`),
    );
    return token && token.name === name;
  };

  return {
    help: values.help,
    version: values.version,
    yes: values.yes,
    projectName: positionals[0],
    language: values.language ?? (values.typescript ? "ts" : undefined),
    template: values.template,
    docker: bool("docker"),
    ci: bool("ci"),
    eslint: bool("eslint"),
    git: bool("git"),
    packageManager,
    dryRun: values["dry-run"] ?? false,
    install: bool("install") ?? true,
    verbose: values.verbose ?? false,
  };
}

async function main() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 12)) {
    console.error(
      `create-xpress requires Node.js 22.12.0 or newer (found ${process.versions.node}).`,
    );
    process.exitCode = 1;
    return;
  }

  const { parseArgs } = await import("node:util");
  const args = process.argv.slice(2);
  if (args[0] === "add") {
    const { values, positionals } = parseArgs({
      args: args.slice(1),
      allowPositionals: true,
      options: {
        "dry-run": { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
    });
    if (values.help) {
      console.log(addUsage);
      return;
    }
    if (positionals.length !== 1) throw new Error(addUsage);
    const { addModule } = await import("../src/addModule.js");
    const controller = new AbortController();
    let interruption;
    const interrupt = (code) => {
      interruption ??= code;
      controller.abort(new Error("Module generation interrupted."));
    };
    const onInt = () => interrupt(130);
    const onTerm = () => interrupt(143);
    process.on("SIGINT", onInt);
    process.on("SIGTERM", onTerm);
    try {
      const result = await addModule({
        name: positionals[0],
        dryRun: values["dry-run"],
        signal: controller.signal,
      });
      console.log(
        `${values["dry-run"] ? "Dry run: would add" : "Added"} CRUD module at ${result.route}`,
      );
      for (const file of result.files) console.log(`  + ${file}`);
      console.log(`  ~ ${result.registry}`);
    } catch (error) {
      console.error(error.message);
      process.exitCode = interruption ?? 1;
    } finally {
      process.off("SIGINT", onInt);
      process.off("SIGTERM", onTerm);
    }
    return;
  }
  let cli;
  try {
    cli = parseCli(args, parseArgs);
    resolveFeatures(cli);
  } catch (error) {
    console.error(`${error.message}\nRun create-xpress --help for usage.`);
    process.exitCode = 1;
    return;
  }

  if (cli.help) {
    console.log(usage);
    return;
  }
  if (cli.version) {
    const pkg = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8"),
    );
    console.log(`create-xpress v${pkg.version}`);
    return;
  }

  const { createApp } = await import("../src/createApp.js");
  const { detectPackageManager, nextCommands } =
    await import("../src/packageManagers.js");
  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const useSpinner = interactive && !cli.dryRun && !cli.verbose;
  const shouldPrompt = interactive && !cli.yes && !cli.dryRun;
  const p =
    useSpinner || shouldPrompt ? await import("@clack/prompts") : undefined;

  const defaults = {
    projectName: "server",
    language: "js",
    eslint: true,
    git: true,
  };
  const options = {
    projectName: cli.projectName ?? defaults.projectName,
    language: cli.language ?? defaults.language,
    template: cli.template ?? "minimal",
    docker: cli.docker,
    ci: cli.ci,
    eslint: cli.eslint ?? defaults.eslint,
    git: cli.git ?? defaults.git,
    packageManager: cli.packageManager ?? detectPackageManager(),
    dryRun: cli.dryRun,
    install: cli.install,
    verbose: cli.verbose,
  };

  if (shouldPrompt) {
    const prompts = {};
    if (cli.projectName === undefined) {
      prompts.projectName = () =>
        p.text({
          message: "Project name:",
          defaultValue: defaults.projectName,
        });
    }
    if (cli.language === undefined) {
      prompts.language = () =>
        p.select({
          message: "Choose language:",
          options: [
            { value: "ts", label: "TypeScript" },
            { value: "js", label: "JavaScript" },
          ],
          initialValue: defaults.language,
        });
    }
    if (cli.template === undefined) {
      prompts.template = () =>
        p.select({
          message: "Choose a starter preset:",
          options: Object.keys(presets).map((value) => ({
            value,
            label: value,
          })),
          initialValue: options.template,
        });
    }
    if (cli.eslint === undefined) {
      prompts.eslint = () =>
        p.confirm({
          message: "Include ESLint?",
          initialValue: defaults.eslint,
        });
    }
    if (cli.git === undefined) {
      prompts.git = () =>
        p.confirm({ message: "Initialize Git?", initialValue: defaults.git });
    }
    if (Object.keys(prompts).length) {
      p.intro("Create Xpress");
      for (const [name, prompt] of Object.entries(prompts)) {
        const answer = await prompt();
        if (p.isCancel(answer)) {
          p.cancel("Operation cancelled.");
          process.exitCode = 130;
          return;
        }
        options[name] = answer;
      }
    }
  }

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

  const spinner = useSpinner
    ? p.spinner({
        cancelMessage: "Cancelling project creation...",
        onCancel: onSigint,
      })
    : undefined;
  spinner?.start("Scaffolding your Express app...");
  try {
    const result = await createApp(options, {
      signal: controller.signal,
      onProgress: spinner
        ? (message) => spinner.message(message)
        : cli.verbose && !cli.dryRun
          ? (message) => console.log(message)
          : undefined,
    });
    const { projectPath, files, commands = [] } = result;
    if (cli.dryRun) {
      console.log(`Dry run: would scaffold an Express app in ${projectPath}`);
      console.log(`Package manager: ${options.packageManager}`);
      console.log(
        `Files to create:\n${files.map((file) => `  ${file}`).join("\n")}`,
      );
      if (commands.length)
        console.log(
          `Commands that would run:\n${commands.map((command) => `  ${command}`).join("\n")}`,
        );
    } else if (spinner) {
      spinner.stop("Project created successfully!");
    } else {
      console.log(`Project created successfully in ${projectPath}`);
    }

    const nextSteps = nextCommands(options.packageManager, {
      ...options,
      ...resolveFeatures(options),
    });
    const relativePath = path.relative(process.cwd(), projectPath);
    if (relativePath) {
      // Only print a copyable cd command when the path is safe across common shells.
      const cdPath = relativePath.split(path.sep).join("/");
      if (
        !path.isAbsolute(relativePath) &&
        /^[a-zA-Z0-9_./ -]+$/.test(cdPath)
      ) {
        nextSteps.unshift(
          `cd "${cdPath.startsWith("-") ? `./${cdPath}` : cdPath}"`,
        );
      } else {
        nextSteps.unshift(`Project directory: ${JSON.stringify(projectPath)}`);
      }
    }
    console.log(
      `\n${cli.dryRun ? "Next steps after scaffolding" : "Next steps"}:\n${nextSteps.map((command) => `  ${command}`).join("\n")}`,
    );
  } catch (error) {
    if (controller.signal.aborted && !(error instanceof AggregateError)) {
      if (spinner) spinner.cancel("Project creation cancelled.");
      else console.error("Project creation cancelled.");
      if (error.code === "EXISTING_DESTINATION_PRESERVED")
        console.error(error.message);
      process.exitCode = exitOnInterrupt;
      return;
    }

    spinner?.error("Failed to create project.");
    console.error(
      cli.verbose || error instanceof AggregateError ? error : error.message,
    );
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
