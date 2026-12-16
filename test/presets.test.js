import assert from "node:assert/strict";
import { access, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { createApp } from "../src/createApp.js";

async function workspace(t) {
  const directory = await mkdtemp(path.join(tmpdir(), "xpress-presets-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

for (const language of ["js", "ts"]) {
  for (const template of ["minimal", "api", "full"]) {
    test(`the ${language} ${template} preset includes only its selected features`, async (t) => {
      const projectName = path.join(await workspace(t), "new-project");
      const options = {
        projectName,
        template,
        language,
        install: false,
        eslint: true,
      };
      const dryRun = await createApp({ ...options, dryRun: true });
      await assert.rejects(access(projectName), { code: "ENOENT" });
      const result = await createApp(options);
      assert.deepEqual(dryRun, result);
      const entries = await readdir(projectName, {
        recursive: true,
        withFileTypes: true,
      });
      const files = entries
        .filter((entry) => entry.isFile())
        .map((entry) =>
          path
            .relative(projectName, path.join(entry.parentPath, entry.name))
            .split(path.sep)
            .join("/"),
        );
      assert.deepEqual(files.sort(), result.files.toSorted());
      for (const name of [
        "index",
        "status.routes",
        "status.controller",
        "status.service",
      ]) {
        assert.ok(files.includes(`src/modules/status/${name}.${language}`));
      }
      assert.deepEqual(
        (await readdir(path.join(projectName, "src"), { withFileTypes: true }))
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
          .sort(),
        ["config", "modules", "utils"],
      );
      const manifest = JSON.parse(
        await readFile(path.join(projectName, "package.json"), "utf8"),
      );
      const app = await readFile(
        path.join(projectName, `src/app.${language}`),
        "utf8",
      );
      assert.doesNotMatch(app, /@xpress:/);
      assert.equal(Boolean(manifest.dependencies.zod), template !== "minimal");
      assert.ok(manifest.scripts.test);
      assert.ok(manifest.scripts.format);
      assert.equal(Boolean(manifest.scripts.typecheck), language === "ts");
      assert.ok(result.files.includes(".env.example"));
      assert.ok(result.files.includes("test/status.test.js"));
      assert.ok(result.files.includes(`src/utils/shutdown.${language}`));
      assert.equal(app.includes("configureApi(app)"), template !== "minimal");
      assert.equal(
        result.files.includes(`src/api.${language}`),
        template !== "minimal",
      );
      assert.equal(
        result.files.includes("test/echo.test.js"),
        template !== "minimal",
      );
      assert.equal(result.files.includes("Dockerfile"), template === "full");
      assert.equal(result.files.includes(".dockerignore"), template === "full");
      assert.equal(
        result.files.includes(".github/workflows/ci.yml"),
        template === "full",
      );
      if (template === "full") {
        const workflow = await readFile(
          path.join(projectName, ".github/workflows/ci.yml"),
          "utf8",
        );
        assert.match(workflow, /name: Run lint/);
        assert.match(workflow, /name: Run test/);
        assert.equal(/name: Run build/.test(workflow), language === "ts");
      }
    });
  }
}

for (const [packageManager, lockfile] of Object.entries({
  npm: "package-lock.json",
  pnpm: "pnpm-lock.yaml",
  yarn: "yarn.lock",
  bun: "bun.lock",
})) {
  test(`delivery files use the selected ${packageManager} lockfile and only enabled checks`, async (t) => {
    const projectName = path.join(await workspace(t), "delivery-project");
    await createApp({
      projectName,
      packageManager,
      docker: true,
      ci: true,
      install: false,
    });
    const dockerfile = await readFile(
      path.join(projectName, "Dockerfile"),
      "utf8",
    );
    const dockerignore = await readFile(
      path.join(projectName, ".dockerignore"),
      "utf8",
    );
    const workflow = await readFile(
      path.join(projectName, ".github/workflows/ci.yml"),
      "utf8",
    );
    assert.ok(dockerfile.includes(lockfile));
    assert.ok(workflow.includes(lockfile));
    assert.match(dockerfile, /^USER node$/m);
    assert.match(dockerfile, /CMD \["node", "src\/server\.js"\]/);
    assert.ok(dockerignore.includes("**/.env"));
    assert.match(workflow, /name: Run test/);
    assert.doesNotMatch(workflow, /name: Run (lint|build)/);
    assert.doesNotMatch(dockerfile + workflow, /__[A-Z_]+__|undefined/);
  });
}

test("delivery flags override presets and do not add API code", async (t) => {
  const projectName = path.join(await workspace(t), "new-project");
  const { files } = await createApp({
    projectName,
    template: "minimal",
    docker: true,
    ci: true,
    dryRun: true,
  });
  assert.ok(files.includes("Dockerfile"));
  assert.ok(files.includes(".github/workflows/ci.yml"));
  assert.ok(!files.includes("src/api.js"));

  const cli = fileURLToPath(new URL("../bin/index.js", import.meta.url));
  const result = await execa(process.execPath, [
    cli,
    projectName,
    "--template=full",
    "--docker",
    "--no-docker",
    "--no-ci",
    "--dry-run",
  ]);
  assert.match(result.stdout, /src\/api\.js/);
  assert.match(result.stdout, /run test/);
  assert.doesNotMatch(result.stdout, /Dockerfile|workflows\/ci\.yml/);
  await assert.rejects(access(projectName), { code: "ENOENT" });

  const invalid = await execa(
    process.execPath,
    [cli, projectName, "--template=unknown", "--dry-run"],
    { reject: false },
  );
  assert.equal(invalid.exitCode, 1);
  assert.match(invalid.stderr, /--template must be minimal, api, full/);
});
