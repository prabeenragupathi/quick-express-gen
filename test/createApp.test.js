import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
    const existing = kind === "directory" ? path.join(projectName, "user.txt") : projectName;
    if (kind === "directory") await mkdir(projectName);
    await writeFile(existing, "user data");

    await assert.rejects(createApp({ projectName }), DestinationExistsError);
    assert.equal(await readFile(existing, "utf8"), "user data");
  });
}

test("a pre-aborted scaffold does not create a destination", async (t) => {
  const projectName = await tempProject(t);
  await assert.rejects(createApp({ projectName }, { signal: AbortSignal.abort() }), {
    name: "AbortError",
  });
  await assert.rejects(access(projectName), { code: "ENOENT" });
});

test("cancellation removes only the new scaffold and leaves the working directory unchanged", async (t) => {
  const projectName = await tempProject(t);
  const sibling = path.join(path.dirname(projectName), "user.txt");
  await writeFile(sibling, "keep me");
  const cwd = process.cwd();
  const controller = new AbortController();

  await assert.rejects(
    createApp({ projectName }, {
      signal: controller.signal,
      onProgress: () => controller.abort(),
    }),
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
    createApp({ projectName, language: "ts" }, {
      onProgress: () => { throw failure; },
    }),
    (error) => error === failure,
  );
  await assert.rejects(access(projectName), { code: "ENOENT" });
});
