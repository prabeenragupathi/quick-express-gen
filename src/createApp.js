import { constants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { packageManagers } from "./packageManagers.js";
import { apiFeature } from "./features/api.js";
import { resolveFeatures } from "./features/presets.js";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const templatesDir = path.join(rootDir, "templates");
const folders = [
  "routes",
  "controllers",
  "models",
  "middlewares",
  "config",
  "services",
  "utils",
];

export class DestinationExistsError extends Error {
  constructor(projectPath, options) {
    super(
      `Destination already exists and is not an empty directory: ${projectPath}`,
      options,
    );
    this.name = "DestinationExistsError";
    this.code = "EEXIST";
    this.path = projectPath;
  }
}

function packageName(projectPath) {
  const name = path
    .basename(projectPath)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 214);
  return !name || ["node_modules", "favicon.ico"].includes(name)
    ? "express-app"
    : name;
}

function createManifest(name, isTS, eslint, api) {
  const entry = isTS ? "dist/server.js" : "src/server.js";
  return {
    name,
    version: "1.0.0",
    private: true,
    type: "module",
    main: entry,
    engines: { node: ">=22.12.0" },
    scripts: {
      start: `node ${entry}`,
      dev: isTS ? "tsx watch src/server.ts" : "node --watch src/server.js",
      ...(isTS && {
        build: "tsc -p tsconfig.json",
        typecheck: "tsc --noEmit -p tsconfig.json",
      }),
      ...(eslint && { lint: "eslint ." }),
      format: "prettier --write .",
      test: isTS ? "tsc -p tsconfig.json && node --test" : "node --test",
    },
    dependencies: {
      cors: "^2.8.6",
      dotenv: "^16.6.1",
      express: "^5.3.0",
      ...api?.dependencies,
    },
    devDependencies: {
      prettier: "^3.10.3",
      ...(isTS && {
        "@types/cors": "^2.8.19",
        "@types/express": "^5.0.6",
        "@types/node": "^22.20.8",
        tsx: "^4.23.0",
        typescript: "^5.9.3",
      }),
      ...(eslint && {
        "@eslint/js": "^9.39.5",
        eslint: "^9.39.5",
        globals: "^16.5.0",
        ...(isTS && { "typescript-eslint": "^8.76.0" }),
      }),
      ...api?.devDependencies,
    },
  };
}

async function inspectDestination(projectPath) {
  let entry;
  try {
    entry = await fs.lstat(projectPath);
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  if (!entry.isDirectory() || (await fs.readdir(projectPath)).length !== 0) {
    throw new DestinationExistsError(projectPath);
  }
  return true;
}

async function checkWorkspaceIsolation(projectPath, manager) {
  if (manager !== "bun" && manager !== "yarn") return;
  const parent = path.dirname(projectPath);
  let resolvedParent;
  try {
    resolvedParent = await fs.realpath(parent);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return;
  }
  for (let dir = resolvedParent; ; dir = path.dirname(dir)) {
    const manifestPath = path.join(dir, "package.json");
    try {
      const { workspaces } = JSON.parse(
        await fs.readFile(manifestPath, "utf8"),
      );
      const packages = Array.isArray(workspaces)
        ? workspaces
        : workspaces?.packages;
      if (packages?.length) {
        throw new Error(
          `Cannot safely auto-install with ${manager} under the workspace at ${manifestPath}. Use --no-install to scaffold only, or select npm or pnpm for an isolated install.`,
        );
      }
    } catch (error) {
      if (error.code !== "ENOENT" && !(error instanceof SyntaxError))
        throw error;
    }
    if (path.dirname(dir) === dir) break;
  }
}

async function planProject({
  projectPath,
  isTS,
  eslint,
  git,
  packageManager,
  manager,
  install,
  features,
}) {
  const ext = isTS ? "ts" : "js";
  const templateDir = path.join(templatesDir, ext);
  const api = features.api ? apiFeature(templatesDir, ext) : undefined;
  const app = (await fs.readFile(path.join(templateDir, `app.${ext}`), "utf8"))
    .replace(
      "/* @xpress:middleware-import */",
      api?.middlewareImport ?? 'import cors from "cors";',
    )
    .replace(
      "/* @xpress:middleware */",
      api?.middleware ??
        'app.use(cors({ exposedHeaders: ["X-Request-Id"] }));\napp.use(express.json());',
    );
  const delivery =
    features.docker || features.ci
      ? await (
          await import("./features/delivery.js")
        ).renderDelivery({
          language: ext,
          packageManager,
          docker: features.docker,
          ci: features.ci,
          eslint,
        })
      : [];
  const copy = (destination, source) => [destination, { source }];
  const env = `PORT=3000\nNODE_ENV=development\n${api?.env ?? ""}`;
  const testRoot = isTS ? "../dist" : "../src";
  const statusTest = (
    await fs.readFile(
      path.join(templatesDir, "status.test.js.template"),
      "utf8",
    )
  )
    .replace("__APP_PATH__", `${testRoot}/app.js`)
    .replace("__ERROR_PATH__", `${testRoot}/utils/error.js`);
  const entries = [
    copy(".gitignore", path.join(rootDir, "gitignore")),
    [`src/app.${ext}`, { contents: app }],
    copy(
      `src/modules/index.${ext}`,
      path.join(templatesDir, "modules.index.js.template"),
    ),
    copy(`src/server.${ext}`, path.join(templateDir, `server.${ext}`)),
    copy(`src/config/env.${ext}`, path.join(templateDir, `env.${ext}`)),
    ...["error", "asynHandler", "shutdown", "requestLogger"].map((name) =>
      copy(
        `src/utils/${name}.${ext}`,
        path.join(templatesDir, "utils", `${name}.${ext}`),
      ),
    ),
    ...[
      ["routes", "status.routes"],
      ["controllers", "status.controller"],
      ["services", "status.service"],
    ].map(([folder, name]) =>
      copy(
        `src/${folder}/${name}.${ext}`,
        path.join(templatesDir, "features", "base", `${name}.${ext}`),
      ),
    ),
    [".env", { contents: env }],
    [".env.example", { contents: env }],
    [
      ".prettierignore",
      {
        contents:
          "dist/\ncoverage/\n.yarn/\n.env\npackage-lock.json\npnpm-lock.yaml\nyarn.lock\nbun.lock\nbun.lockb\n",
      },
    ],
    ["test/status.test.js", { contents: statusTest }],
    [
      "package.json",
      {
        contents: `${JSON.stringify(createManifest(packageName(projectPath), isTS, eslint, api), null, 2)}\n`,
      },
    ],
    ...(api?.entries ?? []),
    ...delivery,
  ];
  if (isTS)
    entries.push(
      copy("tsconfig.json", path.join(templateDir, "tsconfig.json")),
    );
  if (eslint)
    entries.push(
      copy(
        "eslint.config.js",
        path.join(
          templatesDir,
          isTS ? "eslint-ts.config.js" : "eslint.config.js",
        ),
      ),
    );
  if (packageManager === "yarn") {
    // Identify a standalone Yarn Berry project and keep plain Node entry points usable.
    entries.push(
      ["yarn.lock", { contents: "" }],
      [".yarnrc.yml", { contents: "nodeLinker: node-modules\n" }],
    );
  }

  const steps = [];
  if (install)
    steps.push({
      command: packageManager,
      args: manager.install,
      label: `Installing dependencies with ${packageManager}...`,
    });
  if (git)
    steps.push({
      command: "git",
      args: ["init"],
      label: "Initializing Git...",
    });
  const result = {
    projectPath,
    files: entries.map(([file]) => file),
    commands: steps.map(({ command, args }) => [command, ...args].join(" ")),
  };
  return { entries, steps, result };
}

export async function createApp(
  {
    projectName,
    language = "js",
    eslint,
    git,
    packageManager = "npm",
    dryRun = false,
    install = true,
    verbose = false,
    template,
    docker,
    ci,
  },
  { signal, onProgress } = {},
) {
  if (!Object.hasOwn(packageManagers, packageManager))
    throw new Error(`Unsupported package manager: ${packageManager}`);
  const manager = packageManagers[packageManager];
  if (typeof projectName !== "string" || !projectName.trim())
    throw new Error("Project name cannot be empty.");
  const projectPath = path.resolve(projectName);
  const isTS = language === "ts";
  const features = resolveFeatures({ template, docker, ci });

  signal?.throwIfAborted();
  const existing = await inspectDestination(projectPath);
  if (install) await checkWorkspaceIsolation(projectPath, packageManager);
  const { entries, steps, result } = await planProject({
    projectPath,
    isTS,
    eslint,
    git,
    packageManager,
    manager,
    install,
    features,
  });
  signal?.throwIfAborted();
  if (dryRun) return result;

  if (!existing) {
    try {
      await fs.mkdir(projectPath);
    } catch (error) {
      if (error.code === "EEXIST")
        throw new DestinationExistsError(projectPath, { cause: error });
      throw error;
    }
  }

  let started = false;
  try {
    signal?.throwIfAborted();
    const srcDir = path.join(projectPath, "src");
    await fs.mkdir(srcDir);
    started = true;
    const directories = new Set([".", "src"]);
    const makeDirectory = async (directory) => {
      if (directories.has(directory)) return;
      await makeDirectory(path.posix.dirname(directory));
      signal?.throwIfAborted();
      await fs.mkdir(path.join(projectPath, directory));
      directories.add(directory);
    };
    for (const folder of isTS ? [...folders, "types"] : folders) {
      await makeDirectory(`src/${folder}`);
    }

    for (const [destination, { source, contents }] of entries) {
      signal?.throwIfAborted();
      await makeDirectory(path.posix.dirname(destination));
      const target = path.join(projectPath, destination);
      if (source) await fs.copyFile(source, target, constants.COPYFILE_EXCL);
      else await fs.writeFile(target, contents, { flag: "wx" });
    }

    // Keep the progress hook for callers that want to observe the scaffold before running tools.
    for (const { command, args, label } of steps) {
      await onProgress?.(label);
      signal?.throwIfAborted();
      try {
        await execa(command, args, {
          cwd: projectPath,
          cancelSignal: signal,
          ...(command === "yarn" && {
            env: { YARN_ENABLE_IMMUTABLE_INSTALLS: "false" },
          }),
          ...(verbose && { stdio: "inherit" }),
        });
      } catch (error) {
        signal?.throwIfAborted();
        if (error.code === "ENOENT") {
          throw new Error(
            `Could not find ${command}. Install it and add it to PATH, or ${command === "git" ? "pass --no-git" : "choose another package manager or pass --no-install"}.`,
            { cause: error },
          );
        }
        throw error;
      }
    }

    signal?.throwIfAborted();
    return result;
  } catch (error) {
    if (existing) {
      if (started) {
        const preserved = new Error(
          `${signal?.aborted ? "Project creation cancelled." : error.message}\nThe existing directory was preserved. Check it for any files generated before the interruption or failure: ${projectPath}`,
          { cause: error },
        );
        preserved.code = "EXISTING_DESTINATION_PRESERVED";
        throw preserved;
      }
      throw error;
    }
    try {
      await fs.rm(projectPath, { recursive: true, force: true, maxRetries: 5 });
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        `Could not clean up ${projectPath}`,
      );
    }
    throw error;
  }
}
