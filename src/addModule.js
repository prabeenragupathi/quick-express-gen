import { randomUUID } from "node:crypto";
import {
  lstat,
  mkdir,
  open,
  readFile,
  rename,
  rmdir,
  unlink,
} from "node:fs/promises";
import path from "node:path";

const templates = new URL("../templates/features/module/", import.meta.url);
const importsMarker = "// create-xpress:module-imports";
const routesMarker = "// create-xpress:module-routes";

async function inspect(file) {
  try {
    return await lstat(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function unsupported() {
  return new Error(
    "Run add from a Create Xpress project root with a module registry. Older projects need the one-time migration in the README.",
  );
}

async function plan(root, name) {
  const inProject = (relative) => path.join(root, relative);
  const manifest = inProject("package.json");
  if (!(await inspect(manifest))?.isFile()) throw unsupported();
  const pkg = JSON.parse(await readFile(manifest, "utf8"));
  if (pkg.type !== "module" || !pkg.dependencies?.express) throw unsupported();
  for (const directory of ["src", "src/modules", "test"]) {
    if (!(await inspect(inProject(directory)))?.isDirectory())
      throw unsupported();
  }

  const languages = [];
  for (const extension of ["js", "ts"]) {
    const file = await inspect(inProject(`src/modules/index.${extension}`));
    if (file?.isFile()) languages.push(extension);
  }
  if (languages.length !== 1) throw unsupported();
  const [ext] = languages;
  if (!(await inspect(inProject(`src/app.${ext}`)))?.isFile())
    throw unsupported();
  const registry = `src/modules/index.${ext}`;
  const original = await readFile(inProject(registry), "utf8");
  const lines = original.split(/\r?\n/);
  const markerIndex = (marker) => {
    const index = lines.findIndex((line) => line.trim() === marker);
    if (
      index < 0 ||
      index !== lines.findLastIndex((line) => line.trim() === marker)
    )
      throw unsupported();
    return index;
  };
  const importIndex = markerIndex(importsMarker);
  const routeIndex = markerIndex(routesMarker);
  if (importIndex >= routeIndex) throw unsupported();

  const moduleDir = `src/modules/${name}`;
  const testFile = `test/${name}.crud.test.js`;
  if (
    (await inspect(inProject(moduleDir))) ||
    (await inspect(inProject(testFile))) ||
    original.includes(`./${name}/index.js`) ||
    original.includes(`"/${name}"`) ||
    original.includes(`'/${name}'`)
  ) {
    throw new Error(
      `Module or route '${name}' already exists. No files were changed.`,
    );
  }
  const identifier = `feature_${name.replaceAll("-", "_")}`;
  if (new RegExp(`\\b${identifier}\\b`).test(original)) {
    throw new Error(
      `Registry already uses the identifier for '${name}'. No files were changed.`,
    );
  }
  lines.splice(routeIndex, 0, `moduleRouter.use("/${name}", ${identifier});`);
  lines.splice(
    importIndex,
    0,
    `import ${identifier} from "./${name}/index.js";`,
  );
  const updated = lines.join(original.includes("\r\n") ? "\r\n" : "\n");

  const files = new Map();
  for (const kind of ["index", "routes", "controller", "service"]) {
    const base = kind === "index" ? kind : `${name}.${kind}`;
    const contents = await readFile(
      new URL(`${ext}/${kind}.${ext}`, templates),
      "utf8",
    );
    files.set(
      `${moduleDir}/${base}.${ext}`,
      contents.replaceAll("__MODULE_NAME__", name),
    );
  }
  const test = await readFile(
    new URL("crud.test.js.template", templates),
    "utf8",
  );
  files.set(
    testFile,
    test
      .replaceAll("__MODULE_NAME__", name)
      .replaceAll(
        "__APP_PATH__",
        ext === "ts" ? "../dist/app.js" : "../src/app.js",
      ),
  );
  return { files, moduleDir, registry, original, updated };
}

export async function addModule({
  name,
  cwd = process.cwd(),
  dryRun = false,
  signal,
}) {
  if (
    typeof name !== "string" ||
    name.length > 64 ||
    !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name) ||
    /[\r\n]/.test(name)
  ) {
    throw new Error(
      "Use a lowercase module name such as 'settings' or 'user-preferences' (up to 64 characters).",
    );
  }
  if (/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9]|status|echo)$/.test(name)) {
    throw new Error(`'${name}' is reserved. Choose a different module name.`);
  }
  const root = path.resolve(cwd);
  const inProject = (relative) => path.join(root, relative);
  signal?.throwIfAborted();
  let draft = await plan(root, name);
  const result = {
    files: [...draft.files.keys()],
    registry: draft.registry,
    route: `/api/v1/${name}`,
  };
  signal?.throwIfAborted();
  if (dryRun) return result;

  const lock = inProject("src/modules/.create-xpress-add.lock");
  try {
    await mkdir(lock);
  } catch (error) {
    if (error.code === "EEXIST")
      throw new Error(
        "Another add may be running. If none is running, remove the empty src/modules/.create-xpress-add.lock directory and try again.",
        { cause: error },
      );
    throw error;
  }
  const created = [];
  let madeModuleDir = false;
  let committed = false;
  const temp = inProject(`src/modules/.registry-${randomUUID()}.tmp`);
  const writeExclusive = async (target, content) => {
    const handle = await open(target, "wx");
    created.push(target);
    try {
      await handle.writeFile(content, "utf8");
    } finally {
      await handle.close();
    }
  };

  try {
    draft = await plan(root, name);
    signal?.throwIfAborted();
    await mkdir(inProject(draft.moduleDir));
    madeModuleDir = true;
    for (const [file, content] of draft.files) {
      signal?.throwIfAborted();
      await writeExclusive(inProject(file), content);
    }
    await writeExclusive(temp, draft.updated);
    if (
      (await readFile(inProject(draft.registry), "utf8")) !== draft.original
    ) {
      throw new Error(
        "The module registry changed during generation. Try again.",
      );
    }
    signal?.throwIfAborted();
    await rename(temp, inProject(draft.registry));
    committed = true;
    return {
      ...result,
      files: [...draft.files.keys()],
      registry: draft.registry,
    };
  } catch (error) {
    const cleanupErrors = [];
    if (!committed) {
      for (const target of created.reverse()) {
        try {
          await unlink(target);
        } catch (error) {
          if (error.code !== "ENOENT") cleanupErrors.push(error);
        }
      }
      if (madeModuleDir) {
        try {
          await rmdir(inProject(draft.moduleDir));
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
    }
    if (cleanupErrors.length)
      throw new AggregateError(
        [error, ...cleanupErrors],
        `Module generation failed: ${error.message}. Some generated files could not be removed.`,
      );
    throw error;
  } finally {
    await rmdir(lock);
  }
}
