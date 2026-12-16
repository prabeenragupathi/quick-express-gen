import assert from "node:assert/strict";
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { addModule } from "../src/addModule.js";
import { createApp } from "../src/createApp.js";

const cli = fileURLToPath(new URL("../bin/index.js", import.meta.url));

async function starter(t, language) {
  const workspace = await mkdtemp(path.join(tmpdir(), "xpress-add-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const cwd = path.join(workspace, "starter");
  await createApp({ projectName: cwd, language, install: false });
  return cwd;
}

for (const language of ["js", "ts"]) {
  test(`add previews and registers multiple ${language} modules without rewriting the app`, async (t) => {
    const cwd = await starter(t, language);
    const app = path.join(cwd, `src/app.${language}`);
    const registry = path.join(cwd, `src/modules/index.${language}`);
    const originalApp = await readFile(app, "utf8");
    const originalRegistry = await readFile(registry, "utf8");
    const preview = await execa(
      process.execPath,
      [cli, "add", "settings", "--dry-run"],
      { cwd },
    );
    assert.match(
      preview.stdout,
      /would add CRUD module at \/api\/v1\/settings/,
    );
    assert.equal(await readFile(registry, "utf8"), originalRegistry);
    await assert.rejects(lstat(path.join(cwd, "src/modules/settings")), {
      code: "ENOENT",
    });
    const first = await addModule({ cwd, name: "settings" });
    assert.equal(first.files.length, 5);
    await addModule({ cwd, name: "user-preferences" });
    const registered = await readFile(registry, "utf8");
    assert.match(registered, /from "\.\/settings\/index\.js"/);
    assert.match(
      registered,
      /moduleRouter\.use\("\/settings", feature_settings\)/,
    );
    assert.match(
      registered,
      /moduleRouter\.use\("\/user-preferences", feature_user_preferences\)/,
    );
    assert.match(registered, /moduleRouter\.use\(statusRouter\)/);
    assert.equal(await readFile(app, "utf8"), originalApp);
    await assert.rejects(
      addModule({ cwd, name: "settings" }),
      /already exists/,
    );
    await assert.rejects(addModule({ cwd, name: "echo" }), /reserved/);
    await assert.rejects(
      addModule({ cwd, name: "../outside" }),
      /lowercase module name/,
    );
    assert.equal(await readFile(registry, "utf8"), registered);
  });
}

test("a concurrent writer lock prevents file and registry changes", async (t) => {
  const cwd = await starter(t, "js");
  const lock = path.join(cwd, "src/modules/.create-xpress-add.lock");
  await mkdir(lock);
  await assert.rejects(
    addModule({ cwd, name: "settings" }),
    /Another add may be running/,
  );
  await assert.rejects(lstat(path.join(cwd, "src/modules/settings")), {
    code: "ENOENT",
  });
  assert.ok((await lstat(lock)).isDirectory());
});

test("existing tests and unsupported registries are not overwritten", async (t) => {
  const cwd = await starter(t, "js");
  const testPath = path.join(cwd, "test/settings.crud.test.js");
  await writeFile(testPath, "// user file\n");
  await assert.rejects(addModule({ cwd, name: "settings" }), /already exists/);
  assert.equal(await readFile(testPath, "utf8"), "// user file\n");
  const registry = path.join(cwd, "src/modules/index.js");
  await writeFile(registry, "// not an add-enabled registry\n");
  await assert.rejects(addModule({ cwd, name: "other" }), /one-time migration/);
  assert.equal(
    await readFile(registry, "utf8"),
    "// not an add-enabled registry\n",
  );
});
