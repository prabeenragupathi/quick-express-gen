import { readFile } from "node:fs/promises";
import { packageManagers } from "../packageManagers.js";

const templateRoot = new URL("../../templates/features/", import.meta.url);
const nodePnpm = "npm exec --yes --package=pnpm@12.29.0 -- pnpm";
const nodeBun = "npm exec --yes --package=bun@1.4.5 -- bun";
const classicYarn = "npm exec --yes --package=yarn@1.22.22 -- yarn";
const berryYarn = "npm exec --yes --package=@yarnpkg/cli-dist@4.19.0 -- yarn";
const classicLock = "grep -q '^# yarn lockfile v1' yarn.lock";

const tools = {
  npm: {
    inputs: "package-lock.json",
    verifyLock: "test -s package-lock.json",
    install: "npm ci",
    production: "npm ci --omit=dev",
    run: (script) => `npm run ${script}`,
  },
  pnpm: {
    inputs: "pnpm-lock.yaml",
    verifyLock: "test -s pnpm-lock.yaml",
    install: `${nodePnpm} install --frozen-lockfile`,
    production: `${nodePnpm} install --frozen-lockfile --prod`,
    run: (script) => `${nodePnpm} run ${script}`,
  },
  yarn: {
    inputs: "yarn.lock .yarnrc.yml*",
    verifyLock: "test -s yarn.lock",
    install: byYarn("install --frozen-lockfile", "install --immutable"),
    // Berry focus does not validate the complete manifest against the lockfile. Do so before pruning.
    production: byYarn(
      "install --frozen-lockfile --production=true",
      `install --immutable && ${berryYarn} workspaces focus --all --production`,
    ),
    run: (script) => byYarn(`run ${script}`, `run ${script}`),
  },
  bun: {
    inputs: "bun.lock*",
    verifyLock: "{ test -s bun.lock || test -s bun.lockb; }",
    install: `${nodeBun} install --frozen-lockfile`,
    production: `${nodeBun} install --frozen-lockfile --production`,
    run: (script) => `${nodeBun} run ${script}`,
  },
};

function byYarn(classicArgs, berryArgs) {
  return `if ${classicLock}; then ${classicYarn} ${classicArgs}; else ${berryYarn} ${berryArgs}; fi`;
}

function replaceTokens(template, tokens) {
  return template.replace(/__([A-Z_]+)__/g, (_, token) => tokens[token]);
}

function readTemplate(relativePath) {
  return readFile(new URL(relativePath, templateRoot), "utf8");
}

export async function renderDelivery({
  language,
  packageManager,
  docker,
  ci,
  eslint,
}) {
  const entries = [];
  if (!docker && !ci) return entries;
  if (!Object.hasOwn(tools, packageManager))
    throw new Error(`Unsupported package manager: ${packageManager}`);

  const tool = tools[packageManager];
  const isTS = language === "ts" || language === "typescript";
  const firstInstall = [
    packageManager,
    ...packageManagers[packageManager].install,
  ].join(" ");
  const installInputs = `package.json ${tool.inputs}`;
  const lockedInstall = (command) =>
    `${tool.verifyLock} || { echo 'Generate and commit the lockfile with ${firstInstall} first.' >&2; exit 1; }; ${command}`;

  if (docker) {
    const buildStage = isTS
      ? [
          "",
          "FROM base AS build",
          `COPY ${installInputs} ./`,
          `RUN ${lockedInstall(tool.install)}`,
          "COPY tsconfig.json ./tsconfig.json",
          "COPY src ./src",
          `RUN ${tool.run("build")}`,
        ].join("\n") + "\n"
      : "";
    const dockerfile = replaceTokens(await readTemplate("docker/Dockerfile"), {
      FIRST_INSTALL: firstInstall,
      INSTALL_INPUTS: installInputs,
      PRODUCTION_INSTALL: `RUN ${lockedInstall(tool.production)}`,
      BUILD_STAGE: buildStage,
      APPLICATION_COPY: isTS
        ? "COPY --from=build --chown=node:node /app/dist ./dist"
        : "COPY --chown=node:node src ./src",
      ENTRY_POINT: isTS ? "dist/server.js" : "src/server.js",
    });
    entries.push(
      ["Dockerfile", { contents: dockerfile }],
      [
        ".dockerignore",
        { contents: await readTemplate("docker/.dockerignore") },
      ],
    );
  }

  if (ci) {
    const checks = [eslint && "lint", "test", isTS && "build"].filter(Boolean);
    const workflow = replaceTokens(await readTemplate("ci/ci.yml"), {
      FIRST_INSTALL: firstInstall,
      INSTALL_SCRIPT: `          ${lockedInstall(tool.install)}`,
      CHECK_STEPS: checks
        .map(
          (script) =>
            `      - name: Run ${script}\n        run: |\n          ${tool.run(script)}\n`,
        )
        .join(""),
    });
    entries.push([".github/workflows/ci.yml", { contents: workflow }]);
  }

  return entries;
}
