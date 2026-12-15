import assert from "node:assert/strict";
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createApp, DestinationExistsError } from "../src/createApp.js";

async function tempProject(t) {
  const workspace = await mkdtemp(path.join(tmpdir(), "create-xpress-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  return path.join(workspace, "test-project");
}

for (const kind of ["directory", "file"]) {
  test(`an existing ${kind} is rejected and preserved`, async (t) => {
    const projectName = await tempProject(t);
    const existing =
      kind === "directory" ? path.join(projectName, "user.txt") : projectName;
    if (kind === "directory") await mkdir(projectName);
    await writeFile(existing, "user data");

    await assert.rejects(createApp({ projectName }), DestinationExistsError);
    assert.equal(await readFile(existing, "utf8"), "user data");
  });
}

test("dry runs list the future files and commands without writing or running tools", async (t) => {
  const projectName = await tempProject(t);
  const result = await createApp(
    { projectName, language: "ts", eslint: true, git: true, dryRun: true },
    {
      onProgress: () => assert.fail("dry run started a command"),
    },
  );
  assert.equal(result.projectPath, projectName);
  assert.ok(result.files.includes("eslint.config.js"));
  assert.ok(result.files.includes("tsconfig.json"));
  assert.match(result.commands[0], /^npm install\b/);
  assert.equal(result.commands[1], "git init");
  await assert.rejects(access(projectName), { code: "ENOENT" });
});

test("an existing empty directory can be scaffolded without installing", async (t) => {
  const projectName = path.join(
    path.dirname(await tempProject(t)),
    "My Test App",
  );
  await mkdir(projectName);
  const { files, commands } = await createApp({
    projectName,
    eslint: true,
    install: false,
  });
  assert.deepEqual(commands, []);
  assert.ok(files.includes("eslint.config.js"));
  const manifest = JSON.parse(
    await readFile(path.join(projectName, "package.json"), "utf8"),
  );
  assert.equal(manifest.name, "my-test-app");
  assert.equal(manifest.scripts.lint, "eslint .");
  await assert.rejects(access(path.join(projectName, "node_modules")), {
    code: "ENOENT",
  });
});

test("failure does not remove a pre-existing empty directory or files added during setup", async (t) => {
  const projectName = await tempProject(t);
  await mkdir(projectName);
  const failure = new Error("setup failed");
  await assert.rejects(
    createApp(
      { projectName },
      {
        onProgress: async () => {
          await writeFile(path.join(projectName, "new-user-file.txt"), "keep");
          throw failure;
        },
      },
    ),
    (error) =>
      error.code === "EXISTING_DESTINATION_PRESERVED" &&
      error.cause === failure,
  );
  assert.ok(await readFile(path.join(projectName, "package.json"), "utf8"));
  assert.equal(
    await readFile(path.join(projectName, "new-user-file.txt"), "utf8"),
    "keep",
  );
});

test("Yarn and Bun installs cannot mutate an ancestor workspace", async (t) => {
  const projectName = await tempProject(t);
  const parentManifest = path.join(path.dirname(projectName), "package.json");
  const workspace = JSON.stringify({ private: true, workspaces: ["*"] });
  await writeFile(parentManifest, workspace);
  for (const packageManager of ["yarn", "bun"]) {
    await assert.rejects(
      createApp({ projectName, packageManager }),
      /Cannot safely auto-install/,
    );
    await assert.rejects(access(projectName), { code: "ENOENT" });
  }
  await createApp({ projectName, packageManager: "yarn", install: false });
  assert.equal(await readFile(parentManifest, "utf8"), workspace);
});

test("a pre-aborted scaffold does not create a destination", async (t) => {
  const projectName = await tempProject(t);
  await assert.rejects(
    createApp({ projectName }, { signal: AbortSignal.abort() }),
    {
      name: "AbortError",
    },
  );
  await assert.rejects(access(projectName), { code: "ENOENT" });
});

test("cancellation removes only the new scaffold and leaves the working directory unchanged", async (t) => {
  const projectName = await tempProject(t);
  const sibling = path.join(path.dirname(projectName), "user.txt");
  await writeFile(sibling, "keep me");
  const cwd = process.cwd();
  const controller = new AbortController();

  await assert.rejects(
    createApp(
      { projectName },
      {
        signal: controller.signal,
        onProgress: () => controller.abort(),
      },
    ),
    { name: "AbortError" },
  );
  await assert.rejects(access(projectName), { code: "ENOENT" });
  assert.equal(await readFile(sibling, "utf8"), "keep me");
  assert.equal(process.cwd(), cwd);
});

test("scaffolding errors remove the new project and are rethrown", async (t) => {
  const projectName = await tempProject(t);
  const failure = new Error("setup failed");

  await assert.rejects(
    createApp(
      { projectName, language: "ts" },
      {
        onProgress: () => {
          throw failure;
        },
      },
    ),
    (error) => error === failure,
  );
  await assert.rejects(access(projectName), { code: "ENOENT" });
});
