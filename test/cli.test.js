import assert from "node:assert/strict";
import { lstat, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { detectPackageManager } from "../src/packageManagers.js";

const cliPath = fileURLToPath(new URL("../bin/index.js", import.meta.url));

async function temporaryDirectory(t) {
  const cwd = await mkdtemp(path.join(tmpdir(), "create-xpress-cli-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  return cwd;
}

function cli(args, options = {}) {
  return execa(process.execPath, [cliPath, ...args], {
    reject: false,
    ...options,
  });
}

test("detects supported package managers from their user agent", () => {
  for (const manager of ["npm", "yarn", "pnpm", "bun"]) {
    assert.equal(
      detectPackageManager(`${manager}/1.0.0 npm/? node/v22`),
      manager,
    );
  }
  assert.equal(detectPackageManager("unknown/1.0.0"), "npm");
  assert.equal(detectPackageManager(""), "npm");
});

test("dry run uses the explicit manager and leaves the current directory empty", async (t) => {
  const cwd = await temporaryDirectory(t);
  const result = await cli(
    [".", "--dry-run", "--language=ts", "--package-manager", "bun"],
    {
      cwd,
      env: { npm_config_user_agent: "pnpm/10.0.0" },
    },
  );
  assert.equal(result.exitCode, 0, result.stderr);
  assert.match(result.stdout, /Package manager: bun/);
  assert.match(result.stdout, /bun install/);
  assert.match(result.stdout, /tsconfig\.json/);
  assert.deepEqual(await readdir(cwd), []);
});

test("non-interactive flags override defaults and generate into . without installing", async (t) => {
  const cwd = await temporaryDirectory(t);
  const result = await cli(
    [
      ".",
      "--typescript",
      "--no-eslint",
      "--eslint",
      "--no-install",
      "--no-git",
    ],
    {
      cwd,
      env: { npm_config_user_agent: "pnpm/10.0.0" },
    },
  );
  assert.equal(result.exitCode, 0, result.stderr);
  assert.match(result.stdout, /pnpm install/);
  assert.match(result.stdout, /pnpm run dev/);
  assert.doesNotMatch(result.stdout, /\bcd /);
  const manifest = JSON.parse(
    await readFile(path.join(cwd, "package.json"), "utf8"),
  );
  assert.equal(manifest.scripts.lint, "eslint .");
  assert.ok(manifest.scripts.build);
  await lstat(path.join(cwd, "eslint.config.js"));
  await assert.rejects(lstat(path.join(cwd, "node_modules")), {
    code: "ENOENT",
  });
  await assert.rejects(lstat(path.join(cwd, ".git")), { code: "ENOENT" });
});

test("rejects unknown arguments, invalid values, and extra project names", async () => {
  for (const [args, message] of [
    [["--typo"], /unknown option/i],
    [["--language", "python"], /--language must be js or ts/],
    [["--package-manager", "other"], /--package-manager must be/],
    [["first", "second"], /Only one project name/],
  ]) {
    const result = await cli(args);
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, message);
  }
});
