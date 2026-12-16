import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { execa } from "execa";

const repo = fileURLToPath(new URL("../", import.meta.url));
const controller = new AbortController();
const { signal } = controller;
const commandEnv = {
  npm_config_audit: "false",
  npm_config_fund: "false",
  npm_config_include: "dev",
};

function run(command, args, cwd, { capture = false } = {}) {
  signal.throwIfAborted();
  return execa(command, args, {
    cwd,
    env: commandEnv,
    cancelSignal: signal,
    timeout: 5 * 60_000,
    stdin: "ignore",
    stdout: capture ? "pipe" : "inherit",
    stderr: "inherit",
  });
}

async function checkFiles(cwd, required, absent) {
  for (const file of required) {
    const info = await stat(path.join(cwd, file));
    assert(
      info.isFile() && info.size > 0,
      `Expected a nonempty ${file} in ${cwd}`,
    );
  }
  for (const file of absent) {
    await assert.rejects(
      stat(path.join(cwd, file)),
      { code: "ENOENT" },
      `Unexpected ${file} in ${cwd}`,
    );
  }
}

async function checkHealth(cwd, entry) {
  signal.throwIfAborted();
  // Run the verified start command directly to avoid leaving an npm/shell grandchild on Windows.
  const server = spawn(process.execPath, [entry], {
    cwd,
    env: {
      ...process.env,
      PORT: "0",
      NODE_ENV: "production",
      CORS_ORIGINS: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  let output = "";
  let stdout = "";
  let failure;
  let exited = false;
  const closed = new Promise((resolve) => {
    server.once("error", (error) => {
      failure = error;
    });
    server.once("close", (code, terminationSignal) => {
      exited = true;
      failure ??= new Error(
        `Server closed (code ${code}, signal ${terminationSignal})`,
      );
      resolve();
    });
  });
  const appendOutput = (chunk) => {
    output = (output + chunk).slice(-8192);
  };
  server.stdout.setEncoding("utf8").on("data", (chunk) => {
    stdout = (stdout + chunk).slice(-8192);
    appendOutput(chunk);
  });
  server.stderr.setEncoding("utf8").on("data", appendOutput);

  try {
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
    let port;
    while (!port) {
      deadline.throwIfAborted();
      if (failure) throw failure;
      port = Number(
        stdout.match(/Server running at http:\/\/localhost:(\d+)\r?\n/)?.[1],
      );
      if (!port) await delay(50, undefined, { signal: deadline });
    }
    assert(port <= 65535, `Invalid listening port: ${port}`);
    const response = await fetch(`http://127.0.0.1:${port}/health`, {
      signal: deadline,
      redirect: "error",
    });
    assert.equal(
      response.status,
      200,
      "Expected GET /health to return HTTP 200",
    );
    assert.deepEqual(await response.json(), { status: "ok" });
    const missing = await fetch(
      `http://127.0.0.1:${port}/not-found?secret=hidden`,
      {
        signal: deadline,
        headers: { "X-Request-Id": "untrusted" },
      },
    );
    assert.equal(missing.status, 404);
    await missing.text();
    const ids = [
      response.headers.get("x-request-id"),
      missing.headers.get("x-request-id"),
    ];
    assert.notEqual(ids[0], ids[1]);
    let records;
    do {
      deadline.throwIfAborted();
      if (failure) throw failure;
      records = stdout
        .split("\n")
        .slice(0, -1)
        .filter((line) =>
          /^\S+ request\.(received|completed|aborted) /.test(line),
        )
        .map((line) => {
          const [timestamp, event, requestId, method, path, status, duration] =
            line.trimEnd().split(" ");
          return {
            timestamp,
            event,
            requestId,
            method,
            path,
            status,
            duration,
          };
        });
      if (records.length < 4) await delay(50, undefined, { signal: deadline });
    } while (records.length < 4);
    for (const [index, id] of ids.entries()) {
      assert.match(
        id,
        /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i,
      );
      const [received, completed, ...duplicates] = records.filter(
        (record) => record.requestId === id,
      );
      assert.equal(duplicates.length, 0);
      assert.equal(received.event, "request.received");
      assert.equal(completed.event, "request.completed");
      assert.equal(received.status, undefined);
      assert.equal(completed.status, index === 0 ? "200" : "404");
      assert.match(completed.duration, /^\d+ms$/);
      for (const record of [received, completed]) {
        assert.equal(record.method, "GET");
        assert.equal(record.path, index === 0 ? "/health" : "/not-found");
        assert.equal(
          new Date(record.timestamp).toISOString(),
          record.timestamp,
        );
      }
    }
    console.log(
      `GET /health and correlated request logs passed on port ${port}`,
    );
  } catch (error) {
    throw new Error(
      `Health check failed in ${cwd}: ${error.message}\nServer output:\n${output || "(none)"}`,
      { cause: error },
    );
  } finally {
    if (!exited) server.kill("SIGTERM");
    const forceKill = setTimeout(() => {
      if (!exited) server.kill("SIGKILL");
    }, 12_000);
    try {
      await closed;
    } finally {
      clearTimeout(forceKill);
    }
  }
}

async function smokeProject(cli, root, language, preset) {
  const name = `${language}-${preset}`;
  const cwd = path.join(root, name);
  const isTS = language === "ts";
  const isFull = preset === "full";
  const entry = isTS ? "dist/server.js" : "src/server.js";
  console.log(`\nScaffolding ${name} from the installed tarball`);
  await run(
    cli,
    [
      name,
      "--language",
      language,
      "--template",
      preset,
      "--eslint",
      "--package-manager",
      "npm",
      "--no-git",
      "--yes",
      "--verbose",
    ],
    root,
  );

  await run(cli, ["add", "settings", "--dry-run"], cwd);
  await checkFiles(cwd, [], [`src/modules/settings/index.${language}`]);
  await run(cli, ["add", "settings"], cwd);
  await run(cli, ["add", "user-preferences"], cwd);

  const apiAndDelivery = [
    "src/api.ts",
    "test/echo.test.js",
    "Dockerfile",
    ".dockerignore",
    ".github/workflows/ci.yml",
  ];
  await checkFiles(
    cwd,
    [
      "package.json",
      "package-lock.json",
      ".gitignore",
      ".env",
      ".env.example",
      ".prettierignore",
      "eslint.config.js",
      `src/app.${language}`,
      `src/server.${language}`,
      `src/config/env.${language}`,
      `src/modules/status/index.${language}`,
      `src/modules/status/status.routes.${language}`,
      `src/modules/status/status.controller.${language}`,
      `src/modules/status/status.service.${language}`,
      `src/modules/index.${language}`,
      `src/modules/settings/index.${language}`,
      `src/modules/user-preferences/index.${language}`,
      "test/settings.crud.test.js",
      "test/user-preferences.crud.test.js",
      "test/status.test.js",
      ...(isTS ? ["tsconfig.json"] : []),
      ...(isFull ? apiAndDelivery : []),
    ],
    [
      ".git",
      `src/server.${isTS ? "js" : "ts"}`,
      ...(!isTS ? ["tsconfig.json"] : []),
      ...(!isFull ? ["src/api.js", ...apiAndDelivery] : []),
    ],
  );

  const pkg = JSON.parse(
    await readFile(path.join(cwd, "package.json"), "utf8"),
  );
  assert.equal(pkg.name, name);
  assert.equal(pkg.scripts.start, `node ${entry}`);
  for (const script of ["lint", "test", ...(isTS ? ["build"] : [])]) {
    await run("npm", ["run", script], cwd);
  }
  await checkFiles(cwd, [entry], []);
  await checkHealth(cwd, entry);
}

async function main(args) {
  if (
    args.length > 1 ||
    (args.length === 1 && !args[0].toLowerCase().endsWith(".tgz"))
  ) {
    throw new Error("Usage: npm run test:smoke -- [artifact.tgz]");
  }
  const root = await mkdtemp(path.join(tmpdir(), "create-xpress-smoke-"));
  try {
    const runner = path.join(root, "runner");
    await mkdir(runner);
    let artifact;
    if (args.length) {
      artifact = path.resolve(args[0]);
    } else {
      const { stdout } = await run(
        "npm",
        ["pack", "--json", "--pack-destination", root],
        repo,
        { capture: true },
      );
      const [{ filename }] = JSON.parse(stdout);
      artifact = path.join(root, filename);
    }
    assert((await stat(artifact)).isFile(), `Not a tarball file: ${artifact}`);
    console.log(`Installing packed CLI: ${artifact}`);
    await copyFile(artifact, path.join(runner, "artifact.tgz"));
    await writeFile(
      path.join(runner, "package.json"),
      '{"name":"create-xpress-smoke","private":true}\n',
    );
    await run(
      "npm",
      ["install", "--no-save", "--workspaces=false", "./artifact.tgz"],
      runner,
    );

    const cli = path.join(runner, "node_modules", ".bin", "create-xpress");
    await smokeProject(cli, root, "js", "minimal");
    await smokeProject(cli, root, "ts", "full");
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5 });
  }
  console.log("\nPacked CLI smoke test passed (JS minimal and TS full).");
}

const interrupt = (code, name) => {
  process.exitCode = code;
  controller.abort(new Error(`Smoke test interrupted by ${name}`));
};
const onInterrupt = () => interrupt(130, "SIGINT");
const onTerminate = () => interrupt(143, "SIGTERM");
process.on("SIGINT", onInterrupt);
process.on("SIGTERM", onTerminate);
try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error);
  process.exitCode ||= 1;
} finally {
  process.off("SIGINT", onInterrupt);
  process.off("SIGTERM", onTerminate);
}
