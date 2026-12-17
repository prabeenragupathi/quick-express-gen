<!--
Suggested page metadata for the technical webpage:
Title: create-xpress: an Express 5 project generator
Description: Generate a JavaScript or TypeScript Express server with tests, request logging, and JSON errors, then add CRUD endpoints one module at a time.
-->

# Create Xpress

`create-xpress` is a command-line generator for Express 5 servers. One command writes a runnable JavaScript or TypeScript project with tests, request logging, and JSON error handling. A second command adds versioned CRUD endpoints as feature modules, each keeping its router, controller, and service in one folder.

The scaffold includes starter tests, a request log with request IDs, JSON error responses, graceful shutdown, and optional Docker and CI files.

## Quick start

The 8.x CLI requires Node.js 22.12.0 or newer.

```sh
npm install -g create-xpress
create-xpress my-api --yes
cd my-api
npm run dev
```

The server listens on port 3000 and answers `GET /health` with `{"status":"ok"}`:

```sh
curl http://localhost:3000/health
```

Skip the global install with `npx create-xpress my-api --yes`, or state the whole stack in one command:

```sh
# TypeScript, API preset, pnpm
create-xpress my-api --template api --language ts --package-manager pnpm --yes
```

Preview the scaffold with `--dry-run`. The dry run lists every file it would create and every command it would run:

```text
> create-xpress my-api --template full --dry-run
Dry run: would scaffold an Express app in …\my-api
Package manager: npm
Files to create:
  .gitignore
  src/app.ts
  src/server.ts
  …
Next steps after scaffolding:
  cd "my-api"
  npm run dev
```

## Starter presets

| Preset | Includes |
| --- | --- |
| `minimal` (default) | Express with `GET /health`, a versioned status route, CORS, dotenv, plain-text request logs, JSON error responses, and starter tests. |
| `api` | Everything in `minimal`, plus a Zod-validated echo endpoint, Helmet, rate limiting, a CORS allowlist, an OpenAPI 3.1 document, and Supertest tests. |
| `full` | Everything in `api`, plus a multi-stage Dockerfile and a GitHub Actions workflow. |

Docker and CI are separate switches: `--docker` and `--ci` work with any preset, so a `minimal` project can carry a Dockerfile and an `api` project can skip CI. JavaScript projects run natively as ES modules; TypeScript projects compile with strict NodeNext settings to `dist/` and import relative paths with `.js` suffixes.

## The generated API

Every preset serves `GET /`, `GET /health`, and `GET /api/v1/status`; all three answer `{"status":"ok"}`. Unmatched routes return a JSON 404, and unexpected errors leave internal messages out of the response.

The `api` and `full` presets add a validated echo endpoint and an OpenAPI 3.1 document:

```sh
curl -i -H 'Content-Type: application/json' -d '{"message":"Hello"}' http://localhost:3000/api/v1/echo
curl http://localhost:3000/openapi.json
```

`POST /api/v1/echo` accepts a single JSON field, a nonblank `message` of up to 1,000 characters. The `/api/v1` prefix allows 100 requests per 15 minutes per client.

## Add a CRUD module

From the root of a generated project:

```sh
create-xpress add settings
npm test
```

`add` detects the project's language, writes a feature under `src/modules/settings/` with a router, controller, service, and index file, adds a CRUD test, and registers the feature in the module registry. It changes no other file and installs nothing.

| Method | Endpoint | Result |
| --- | --- | --- |
| `GET` | `/api/v1/settings` | List records |
| `POST` | `/api/v1/settings` | Create a record, returns `201` |
| `GET` | `/api/v1/settings/:id` | Read one record |
| `PUT` | `/api/v1/settings/:id` | Replace the record's writable fields |
| `DELETE` | `/api/v1/settings/:id` | Delete the record, returns `204` |

Module names use lowercase letters, digits, and single hyphens between segments, and stay within 64 characters. The command rejects the reserved names `status` and `echo` and any duplicate; a rejected name changes no files.

Send `Content-Type: application/json` with a body such as `{"name":"theme","value":"dark"}`. Both fields are required for `POST` and `PUT`.

## The generated project

The TypeScript `full` preset, condensed:

```text
my-service/
├── .github/workflows/ci.yml
├── src/
│   ├── app.ts          # exports the Express app for tests
│   ├── server.ts       # binds the port, installs shutdown handlers
│   ├── api.ts          # api and full presets: echo and OpenAPI
│   ├── config/env.ts
│   ├── modules/
│   │   ├── index.ts    # module registry
│   │   └── status/     # router, controller, service, index
│   └── utils/          # errors, request logger, async handler, shutdown
├── test/
├── Dockerfile
└── package.json
```

Every feature, including the built-in status route, keeps its router, controller, and service under `src/modules/`; the project has no shared top-level routes, controllers, or services folders. `app` exports the application so tests import it without a port; `server` binds the listener and drains connections on `SIGINT` or `SIGTERM` within a 10-second deadline.

The generated `package.json` defines `start`, `dev`, `format`, and `test` scripts, plus `build` and `typecheck` for TypeScript projects and `lint` when ESLint is enabled. The scaffold also writes `.env`, `.env.example`, `.gitignore`, and an ESLint flat config.

## Request logging

Each request writes two plain-text lines, one on arrival and one on completion. Columns are space separated: UTC timestamp, event, request UUID, HTTP method, and path; the completion line adds status and duration.

```text
2026-12-15T13:45:23.000Z request.received 0b9a00b6-d571-4d45-918e-7c0f50a917c8 GET /health
2026-12-15T13:45:23.004Z request.completed 0b9a00b6-d571-4d45-918e-7c0f50a917c8 GET /health 200 4ms
```

The same UUID returns in the `X-Request-Id` response header. In a terminal, the logger colors arriving requests bright orange, responses below HTTP 400 green, and 4xx and 5xx responses and disconnects red; piped or redirected output stays uncolored, and `NO_COLOR=1` disables color. Query strings, headers, and bodies never reach the log, and the server suppresses log output when `NODE_ENV` is `test`.

## Docker and CI

Commit the selected package manager's lockfile, then build and run:

```sh
docker build -t my-service .
docker run --rm -p 3000:3000 my-service
```

The image is multi-stage and runs as the non-root `node` user; the build context excludes `.env`. Pass production variables at runtime with `--env` or `--env-file`.

The generated GitHub Actions workflow runs on every push and pull request. It installs from the lockfile and runs the tests, lint for ESLint projects, and the build for TypeScript projects.

## Options and configuration

| Choice | Options |
| --- | --- |
| Language | JavaScript (default) or TypeScript |
| Package manager | npm, pnpm, Yarn, or Bun; detected from the invoking tool, with npm as the fallback |
| Preset | `minimal`, `api`, or `full` |
| Extras | Docker, CI, ESLint, and Git each have their own switch |

Common flags: `--language`, `--template`, `--package-manager`, `--docker`, `--ci`, `--eslint`, `--git`, `--install`, `--dry-run`, `--verbose`, and `--yes` for non-interactive runs. The readme carries the full CLI reference with every default, plus the troubleshooting table.

The generated server reads three variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | Decimal port from `0` to `65535`; defaults to `3000`. With `0`, the OS picks a free port and the server prints it. |
| `NODE_ENV` | `development` (default), `test`, or `production`. |
| `CORS_ORIGINS` | `api` and `full` presets only. Comma-separated exact origins, such as `http://localhost:5173,https://example.com`. An empty list sends no cross-origin headers. |

Environment variables set outside the files win over `.env` values.

## Production caveats

- Modules store records in memory; a restart resets them. Add persistence before serving real data.
- The rate limit counts per instance. Use a shared store for multi-instance deployments.
- The CORS allowlist constrains browsers, not callers. Add authentication.
- Behind a reverse proxy, configure Express's `trust proxy` for your topology before relying on per-client limits.

## Requirements

- Node.js 22.12.0 or newer.
- The selected package manager on `PATH` when installation is enabled.
- Git only when repository initialization is enabled.

## Links

- [npm package](https://www.npmjs.com/package/create-xpress)
- [Source and full CLI reference](https://github.com/prabeenragupathi/quick-express-gen)
- [Issue tracker](https://github.com/prabeenragupathi/quick-express-gen/issues)
- [Contribution guide](https://github.com/prabeenragupathi/quick-express-gen/blob/main/CONTRIBUTING.md)
- [Changelog](https://github.com/prabeenragupathi/quick-express-gen/blob/main/CHANGELOG.md)

`create-xpress` is released under the MIT license.
