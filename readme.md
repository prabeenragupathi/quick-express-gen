# Create Xpress

`create-xpress` scaffolds an Express server in JavaScript or TypeScript. Start with a small server, add a validated API, or generate a project with Docker and GitHub Actions CI.

## Quick start

Use Node.js **22.12.0 or newer**. The selected package manager must be on your `PATH` to install dependencies, and Git is needed only if you opt to initialize a repository.

```sh
npx create-xpress my-api
cd my-api
npm run dev
```

Open <http://localhost:3000/> for the starter response or <http://localhost:3000/health> for `{"status":"ok"}`. If you selected a package manager other than npm, follow the commands printed by the generator (for example, `pnpm run dev`).

```sh
# Generate a TypeScript API without prompts; install with pnpm
npx create-xpress my-api --template api --language ts --package-manager pnpm --yes

# Generate a JavaScript API with Docker but without CI
npx create-xpress my-service --template full --no-ci --yes

# Generate files in the current directory, which must be empty
npx create-xpress . --no-install --no-git --yes
```

### Terminal demo: preview the scaffold

This excerpt is from a checkout of the generator. The path and file list are shortened; use `npx create-xpress` instead of `node bin/index.js` when running the published CLI.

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

## Starter presets

| Preset | Includes |
| --- | --- |
| `minimal` (default) | Express with a health endpoint, a versioned status route, CORS, dotenv, JSON errors, and starter tests. |
| `api` | The minimal starter with a Zod-validated echo endpoint, JSON request logs and request IDs, Helmet, rate limiting, a CORS allowlist, OpenAPI JSON, and Supertest tests. |
| `full` | The API preset plus a multi-stage Dockerfile and GitHub Actions CI. |

Docker and CI can also be turned on individually with `--docker` and `--ci`, regardless of the preset. JavaScript projects run natively as ES modules. TypeScript projects use strict NodeNext settings, emit JavaScript to `dist/`, and use `.js` suffixes for relative imports in source.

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
│   ├── controllers/status.controller.ts
│   ├── routes/status.routes.ts
│   ├── services/status.service.ts
│   └── utils/
│       ├── asynHandler.ts
│       ├── error.ts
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

The JavaScript variant uses `.js` source files and has no `tsconfig.json`. The `minimal` preset omits `src/api.*` and the echo tests. `app` exports the Express application so tests can import it without binding a port; `server` starts the HTTP listener and installs shutdown handlers. To add endpoints, mount routers before the shared JSON 404 and error handlers.

## CLI reference

```text
npx create-xpress [project-name] [options]
```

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
