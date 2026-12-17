# Create Xpress

`create-xpress` generates JavaScript and TypeScript Express projects. Choose a [starter preset](#starter-presets), then add feature modules with `create-xpress add`. Each module keeps its router, controller, and service together.

This README describes the 8.0.0 checkout. The [npm package](https://www.npmjs.com/package/create-xpress) may be on an earlier release. Run `create-xpress --version` before trying the examples.

## Quick start

The 8.x CLI requires **Node.js 22.12.0 or newer**. Use npm for the examples below. If you select another package manager, install it and follow the commands the CLI prints. Git is required only when Git initialization is enabled.

### Install the CLI

Install the published package to use `create-xpress` from any directory:

```sh
npm install -g create-xpress
create-xpress --version
```

You can also run the published CLI without a global install: `npx create-xpress --version`. If npm resolves an earlier release, test the examples from a clone of this repository:

```sh
npm ci
npm link
create-xpress --version
```

Run those commands from the repository root. The link points to your checkout. To remove it, run `npm unlink -g create-xpress`.

If PowerShell cannot find `create-xpress`, add npm's global command folder to the current session's `PATH`, then try again:

```powershell
$env:Path = "$(npm prefix -g);$env:Path"
create-xpress --version
```

### Generate and run a project

```sh
create-xpress my-api --template api --language ts --package-manager npm --no-git --yes
cd my-api
npm run dev
```

Open <http://localhost:3000/health>. The server returns `{"status":"ok"}`. Run [the module example](#add-a-crud-module) from the generated directory.

```sh
# Generate a TypeScript API without prompts; install with pnpm
create-xpress my-api --template api --language ts --package-manager pnpm --yes

# Generate a JavaScript API with Docker but without CI
create-xpress my-service --template full --no-ci --yes

# Generate files in the current directory, which must be empty
create-xpress . --no-install --no-git --yes
```

### Terminal demo: preview the scaffold

This excerpt is from a checkout of the generator. The path and file list are shortened.

```text
> node bin/index.js xpress-demo --template api --language ts --package-manager npm --dry-run --no-install --no-git
Dry run: would scaffold an Express app in …\xpress-demo
Package manager: npm
Files to create:
  .gitignore
  src/app.ts
  src/server.ts
  …
  src/api.ts
  test/echo.test.js
  tsconfig.json
  eslint.config.js

Next steps after scaffolding:
  cd "xpress-demo"
  npm install --package-lock --workspaces=false
  npm run dev
  npm run lint
  npm run test
  npm run build
  npm run start
```

## Add a CRUD module

From the root of a generated project, run:

```sh
create-xpress add settings --dry-run
create-xpress add settings
npm test
```

`add` detects JavaScript or TypeScript. It creates a feature under `src/modules/settings/` with a router, controller, service, and an `index` file that exports the router. It also adds a CRUD test and registers the feature in `src/modules/index.js` (or `.ts`). It does not modify the app or install dependencies.

| Method | Endpoint | Result |
| --- | --- | --- |
| `GET` | `/api/v1/settings` | List records |
| `POST` | `/api/v1/settings` | Create a record (`201`) |
| `GET` | `/api/v1/settings/:id` | Read a record |
| `PUT` | `/api/v1/settings/:id` | Replace the record's writable fields |
| `DELETE` | `/api/v1/settings/:id` | Delete a record (`204`) |

Send `Content-Type: application/json` with a body such as `{"name":"theme","value":"dark"}`. Both fields are required for `POST` and `PUT`. `PUT` preserves the ID and returns `404` for an unknown ID; there is no `PATCH`. Data is stored in memory and resets on restart. Review authentication and persistence before using this boilerplate for production data.

### Enable modules in an older starter

If the command reports a missing registry, create `src/modules/index.js` (or `src/modules/index.ts`) with the following contents. It assumes the original starter's status router is still in place:

```js
import { Router } from "express";
import statusRouter from "../routes/status.routes.js";
// create-xpress:module-imports

const moduleRouter = Router();
moduleRouter.use(statusRouter);
// create-xpress:module-routes

export default moduleRouter;
```

In the app, replace the status router import with `import moduleRouter from "./modules/index.js";` (use the `.js` suffix even in TypeScript), then replace the original `/api/v1` status router mount with `app.use("/api/v1", moduleRouter);`. Keep it before the JSON 404 handler. Ensure the project has its original `test/` directory. Run the `add` dry run to verify the setup.

## Starter presets

| Preset | Includes |
| --- | --- |
| `minimal` (default) | Express with a health endpoint, a versioned status route, CORS, dotenv, plain-text request logs, JSON errors, and starter tests. |
| `api` | The minimal starter with a Zod-validated echo endpoint, Helmet, rate limiting, a CORS allowlist, OpenAPI JSON, and Supertest tests. |
| `full` | The API preset plus a multi-stage Dockerfile and GitHub Actions CI. |

Docker and CI can also be turned on individually with `--docker` and `--ci`, regardless of the preset. JavaScript projects run natively as ES modules. TypeScript projects use strict NodeNext settings, emit JavaScript to `dist/`, and use `.js` suffixes for relative imports in source.

### Request logging

Every starter writes one plain-text line when a request arrives and another when the response finishes. Columns are space-separated: UTC timestamp, event, request UUID, HTTP method, and path. The completion line adds HTTP status and duration. The same UUID is returned in `X-Request-Id`. If the connection closes early, the second line is `request.aborted`, with `-` as the status if headers were never sent.

```text
2026-12-15T13:45:23.000Z request.received 0b9a00b6-d571-4d45-918e-7c0f50a917c8 GET /health
2026-12-15T13:45:23.004Z request.completed 0b9a00b6-d571-4d45-918e-7c0f50a917c8 GET /health 200 4ms
```

In a terminal, incoming requests are bright orange (bright yellow on basic-color terminals), responses below HTTP 400 are green, and HTTP 4xx/5xx responses and disconnects are red. Redirected or piped logs stay uncolored. Set `NO_COLOR=1` to disable color in a terminal.

Query strings, request headers, and bodies are not logged. In `NODE_ENV=test`, log output is suppressed but responses still include the request ID.

### Generated project tree

Example: the TypeScript `full` preset with npm and ESLint enabled. The tree omits empty starter folders and installed dependencies.

```text
my-service/
├── .github/workflows/ci.yml
├── src/
│   ├── api.ts
│   ├── app.ts
│   ├── server.ts
│   ├── config/env.ts
│   ├── modules/
│   │   ├── index.ts
│   │   └── status/
│   │       ├── index.ts
│   │       ├── status.controller.ts
│   │       ├── status.routes.ts
│   │       └── status.service.ts
│   └── utils/
│       ├── asynHandler.ts
│       ├── error.ts
│       ├── requestLogger.ts
│       └── shutdown.ts
├── test/
│   ├── echo.test.js
│   └── status.test.js
├── .dockerignore
├── .env
├── .env.example
├── .gitignore
├── .prettierignore
├── Dockerfile
├── eslint.config.js
├── package-lock.json           # after npm installs
├── package.json
└── tsconfig.json
```

The built-in status feature and modules created with `add` keep their router, controller, and service together under `src/modules/`. There are no shared top-level routes, controllers, or services folders.

The JavaScript variant uses `.js` source files and has no `tsconfig.json`. The `minimal` preset omits `src/api.*` and the echo tests. `app` exports the Express application so tests can import it without binding a port; `server` starts the HTTP listener and installs shutdown handlers. To add endpoints, mount routers before the shared JSON 404 and error handlers.

## CLI reference

```text
create-xpress [project-name] [options]
create-xpress add <module-name> [--dry-run]
```

Starter options apply to the first command. `add` accepts `--dry-run` and `-h` / `--help`. Module names start with a lowercase letter and use lowercase letters, digits, and single hyphens between segments. The CLI rejects names longer than 64 characters, reserved names such as `status` and `echo`, and duplicates.

| Option | Behavior |
| --- | --- |
| `--language js\|ts` | Select JavaScript (default) or TypeScript. `--typescript` is shorthand for `--language ts`; an explicit `--language` takes precedence. |
| `--template minimal\|api\|full` | Choose a starter preset. Defaults to `minimal`. |
| `--docker` / `--no-docker` | Override the preset's Docker setting. |
| `--ci` / `--no-ci` | Override the preset's GitHub Actions setting. |
| `--eslint` / `--no-eslint` | Include or omit an ESLint flat config. Defaults to enabled. |
| `--git` / `--no-git` | Initialize Git or skip it. Defaults to enabled. |
| `--package-manager npm\|pnpm\|yarn\|bun` | Choose a package manager explicitly. Otherwise, the generator detects it from the invoking tool and falls back to npm. |
| `--install` / `--no-install` | Install dependencies (default) or write the scaffold without installing. Git is controlled separately. |
| `--dry-run` | Show planned files and commands without writing project files or running install or Git commands. |
| `--verbose` | Stream subprocess output and show detailed errors. |
| `-y`, `--yes` | Use defaults for unspecified options without prompting. Dry runs and non-interactive terminals also use defaults. |
| `-h`, `--help` | Show usage. |
| `-v`, `--version` | Show the installed generator version. |

Explicit options take precedence over prompts and defaults. The default project name is `server`. Use a new path under an existing parent directory, an empty directory, or `.` for the current empty directory. Existing files, non-empty directories (including ones with hidden files), and symlink destinations are rejected.

## Run and configure the generated server

Run these commands in the generated project, substituting the selected package manager if it isn't npm.

| Script | JavaScript | TypeScript |
| --- | --- | --- |
| `npm run dev` | Runs source in Node watch mode. | Runs source in `tsx` watch mode. |
| `npm run build` | Not needed. | Compiles source to `dist/`. |
| `npm run start` | Runs source directly. | Runs the compiled server; build first. |
| `npm run lint` | Runs ESLint if enabled. | Runs ESLint if enabled. |
| `npm run format` | Formats project files with Prettier. | Same as JavaScript. |
| `npm run typecheck` | Not applicable. | Checks types without writing build output. |
| `npm run test` | Runs starter tests. | Compiles, then runs starter tests. |

| Environment variable | Purpose |
| --- | --- |
| `PORT` | Decimal integer from `0` to `65535` (default `3000`). Use `0` to let the OS pick a free port; the server prints the actual port. |
| `NODE_ENV` | `development` (default), `test`, or `production`. |
| `CORS_ORIGINS` | `api` and `full` only. A comma-separated list of exact browser origins such as `http://localhost:5173,https://example.com`. An empty list sends no cross-origin access headers. |

The scaffold includes a local `.env` and a shareable `.env.example`. If `.env` is missing, copy `.env.example` to `.env` or pass variables through the environment. Keep secrets out of `.env.example` and never commit `.env`. Existing environment variables take precedence over dotenv values. The server attempts to drain connections on `SIGINT` or `SIGTERM` with a 10-second deadline.

### Try the API

- All presets serve `GET /`, `GET /health`, and `GET /api/v1/status`. Both status endpoints return `{"status":"ok"}`. Unmatched routes return JSON with a 404 status; unexpected server errors don't expose internal messages.
- With `api` or `full`, send a JSON object with a single nonblank `message` of up to 1,000 characters to `POST /api/v1/echo`. Find the OpenAPI 3.1 document at `GET /openapi.json`.

```sh
curl http://localhost:3000/health
curl -i -H 'Content-Type: application/json' -d '{"message":"Hello"}' http://localhost:3000/api/v1/echo
curl http://localhost:3000/openapi.json
```

The API uses an in-memory limit of 100 requests per 15 minutes per client on `/api/v1`. Use a shared store for multi-instance deployments. Behind a reverse proxy, configure Express's `trust proxy` setting for your proxy topology before relying on per-client limits. Browser CORS controls are not authentication.

## Docker and CI

Generate and commit the selected package manager's lockfile before using Docker or pushing the workflow. If you scaffolded with `--no-install`, run the printed install command first; an empty Yarn lockfile is not enough.

| Package manager | Lockfile |
| --- | --- |
| npm | `package-lock.json` |
| pnpm | `pnpm-lock.yaml` |
| Yarn | `yarn.lock` |
| Bun | `bun.lock` or `bun.lockb` |

Build and run the image from the generated project directory:

```sh
docker build -t my-service .
docker run --rm -p 3000:3000 my-service
```

The image runs on Node as a non-root user. Set production variables at runtime with options such as `--env` or `--env-file`; the Docker build context excludes `.env`. The GitHub Actions workflow installs from the lockfile and runs tests, plus lint for ESLint-enabled projects and the build for TypeScript projects.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| CLI reports an unsupported Node version | Run `node --version` and make sure Node 22.12.0 or newer appears first on `PATH`. |
| Package manager or Git executable not found | Install the tool and add it to `PATH`, choose a different manager with `--package-manager`, or pass `--no-install` and/or `--no-git`. |
| Destination already exists | Choose another name or an empty directory. If setup failed inside a pre-existing empty directory, the generator preserves the directory and anything written there; inspect it before retrying. |
| Yarn or Bun install is blocked inside a workspace | Scaffold outside that workspace, use npm or pnpm for an isolated install, or use `--no-install` and integrate dependencies manually. |
| Install fails without enough detail | Retry with `--verbose` in a new or empty destination. Check that your selected manager can reach the configured registry. |
| Server won't start | Check `PORT` and `NODE_ENV`; use another port if the address is in use. For a TypeScript starter, run `npm run build` before `npm run start`. |
| Browser request is blocked by CORS | On `api` and `full`, add the frontend's exact origin (scheme, hostname, and port if specified, no trailing slash) to `CORS_ORIGINS`, then restart the server. |
| Docker or CI reports a missing or stale lockfile | Run the scaffold's install command with the selected manager and commit the resulting lockfile. Do not mix lockfiles from different package managers. |

For bugs and proposals, use the [issue tracker](<https://github.com/prabeenragupathi/quick-express-gen/issues/new/choose>). See the [contribution guide](<CONTRIBUTING.md>) for local development and verification.
