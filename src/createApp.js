import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execa } from "execa";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const templatesDir = path.join(rootDir, "templates");
const folders = ["routes", "controllers", "models", "middlewares", "config", "services", "utils"];

export class DestinationExistsError extends Error {
  constructor(projectPath, options) {
    super(`Destination already exists: ${projectPath}`, options);
    this.name = "DestinationExistsError";
    this.code = "EEXIST";
    this.path = projectPath;
  }
}

function createManifest(name, isTS, eslint) {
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
      ...(isTS && { build: "tsc -p tsconfig.json" }),
    },
    dependencies: {
      cors: "^2.8.6",
      dotenv: "^16.6.1",
      express: "^5.3.0",
    },
    devDependencies: {
      ...(isTS && {
        "@types/cors": "^2.8.19",
        "@types/express": "^5.0.6",
        "@types/node": "^22.20.8",
        tsx: "^4.23.0",
        typescript: "^5.9.3",
      }),
      ...(eslint && { eslint: "^9.39.5" }),
    },
  };
}

export async function createApp(
  { projectName, language, eslint, git },
  { signal, onProgress } = {},
) {
  const isTS = language === "ts";
  const ext = isTS ? "ts" : "js";
  const projectPath = path.resolve(projectName);
  const templateDir = path.join(templatesDir, ext);
  const srcDir = path.join(projectPath, "src");

  signal?.throwIfAborted();
  // Claim the destination atomically. Never enter the cleanup path if mkdir fails.
  try {
    await fs.mkdir(projectPath);
  } catch (error) {
    if (error.code === "EEXIST") {
      throw new DestinationExistsError(projectPath, { cause: error });
    }
    throw error;
  }

  const run = async (command, args, options) => {
    signal?.throwIfAborted();
    await execa(command, args, { cwd: projectPath, cancelSignal: signal, ...options });
  };

  try {
    signal?.throwIfAborted();
    await fs.mkdir(srcDir);
    for (const folder of isTS ? [...folders, "types"] : folders) {
      await fs.mkdir(path.join(srcDir, folder));
    }

    const files = [
      [path.join(rootDir, "gitignore"), ".gitignore"],
      [path.join(templateDir, `app.${ext}`), `src/app.${ext}`],
      [path.join(templateDir, `server.${ext}`), `src/server.${ext}`],
      [path.join(templateDir, `env.${ext}`), `src/config/env.${ext}`],
      ...["error", "asynHandler"].map((name) => [
        path.join(templatesDir, "utils", `${name}.${ext}`),
        `src/utils/${name}.${ext}`,
      ]),
    ];
    if (isTS) files.push([path.join(templateDir, "tsconfig.json"), "tsconfig.json"]);

    for (const [source, destination] of files) {
      signal?.throwIfAborted();
      await fs.copyFile(source, path.join(projectPath, destination));
    }

    await fs.writeFile(path.join(projectPath, ".env"), "PORT=3000\nNODE_ENV=development\n");
    const manifest = createManifest(path.basename(projectPath), isTS, eslint);
    await fs.writeFile(path.join(projectPath, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);

    onProgress?.("Installing dependencies...");
    await run("npm", ["install", "--package-lock"]);

    if (eslint) {
      onProgress?.("Configuring ESLint...");
      await run("npm", ["exec", "--", "eslint", "--init"], { stdio: "inherit" });
    }

    if (git) {
      onProgress?.("Initializing Git...");
      await run("git", ["init"]);
    }

    signal?.throwIfAborted();
    return projectPath;
  } catch (error) {
    try {
      await fs.rm(projectPath, { recursive: true, force: true, maxRetries: 5 });
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], `Could not clean up ${projectPath}`);
    }
    throw error;
  }
}
