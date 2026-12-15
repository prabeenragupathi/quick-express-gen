# Create Xpress

`create-xpress` scaffolds an Express server in JavaScript or TypeScript, with CORS and dotenv configured. ESLint and Git initialization are optional.

## Quick start

Requires Node.js 22.12 or newer. The selected package manager must be on PATH if you want the CLI to install dependencies. Git is required only for `git init`.

```sh
npx create-xpress my-api
cd my-api
npm run dev
```

Open `http://localhost:3000/` for the starter response. Change `PORT` in `.env` to use another port.

```sh
# Generate a TypeScript starter with pnpm, without prompts
npx create-xpress my-api --language ts --package-manager pnpm --yes

# Preview a JavaScript starter without creating files, installing, or running Git
npx create-xpress my-api --language js --dry-run

# Generate files in the current directory (it must be empty)
npx create-xpress . --no-install --no-git --yes
```

## Starter presets

| Preset | Includes |
| --- | --- |
| `minimal` (default) | The basic Express starter. |
| `api` | A sample validated API, JSON request logs with IDs, Helmet, rate limiting, configurable CORS, an OpenAPI document, and Supertest tests. |
| `full` | The API preset plus a Dockerfile and GitHub Actions CI. |

```sh
npx create-xpress my-api --template api --language ts --yes
npx create-xpress my-service --template full --no-ci --yes
```

All starters expose `GET /health` and `GET /api/v1/status`, both returning `{"status":"ok"}`, and return JSON errors for unmatched routes. They include a shareable `.env.example`. The server validates `PORT` (0–65535; use `0` for an OS-selected port) and `NODE_ENV` (`development`, `test`, or `production`), and drains connections on `SIGINT` or `SIGTERM` with a 10-second shutdown deadline.

API starters include `POST /api/v1/echo`, which accepts JSON such as `{"message":"Hello"}`, and `GET /openapi.json`, which serves the OpenAPI document. Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins if a browser must call the API across origins. The API rate limiter is in-memory; use a shared store for multi-instance deployments. If you deploy behind a reverse proxy, configure Express `trust proxy` for that topology before relying on per-client rate limits.

If Docker or CI is enabled, generate and commit the selected package manager's lockfile first. If you scaffolded with `--no-install`, follow the printed install command before building the image or pushing the workflow. From the project directory, use `docker build -t my-service .` and `docker run --rm -p 3000:3000 my-service`. Set production environment variables at runtime rather than baking `.env` into the image.

## CLI options

| Option | Behavior |
| --- | --- |
| `--language js\|ts` | Select JavaScript or TypeScript. `--typescript` is an alias for `--language ts`. |
| `--template minimal\|api\|full` | Choose a starter preset. Defaults to `minimal`. |
| `--docker` / `--no-docker` | Override the preset's Docker setting. |
| `--ci` / `--no-ci` | Override the preset's GitHub Actions setting. |
| `--eslint` / `--no-eslint` | Include or omit a ready-to-use ESLint flat config. Defaults to enabled. |
| `--git` / `--no-git` | Enable or skip Git initialization. Defaults to enabled. |
| `--package-manager npm\|pnpm\|yarn\|bun` | Override auto-detection from the invoking package manager. Falls back to npm when undetected. |
| `--install` / `--no-install` | Install dependencies or write only the scaffold. Git is controlled separately. |
| `--dry-run` | Show planned files and commands without writing anything or running tools. |
| `--verbose` | Stream package-manager and Git output. |
| `-y`, `--yes` | Accept defaults for choices not set explicitly. Non-interactive terminals also use defaults. |
| `-h`, `--help` / `-v`, `--version` | Show help or the version. |

Explicit options take precedence over prompts and defaults. The default project name is `server`, and the default language is JavaScript. A destination must be new or an empty directory. Existing non-empty directories, files, and symlink destinations are rejected. If a later step fails in a pre-existing empty directory, the directory and any generated files are preserved for inspection. Inside an existing workspace, use npm or pnpm for an isolated install, or pass `--no-install`; automatic Yarn and Bun installs are blocked there to protect the parent workspace.

## Generated scripts

Run these scripts with the selected package manager (for example, `pnpm run dev`).

| Script | JavaScript | TypeScript |
| --- | --- | --- |
| `dev` | Runs source with Node in watch mode | Runs source with `tsx` in watch mode |
| `build` | Not needed | Compiles source to `dist/` |
| `start` | Runs source directly | Runs the compiled server; build first |
| `lint` | Runs ESLint, if enabled | Runs ESLint, if enabled |
| `format` | Formats project source and configuration with Prettier | Same as JavaScript |
| `typecheck` | Not applicable | Checks types without emitting files |
| `test` | Runs starter tests | Compiles and runs starter tests |

Generated projects do not include release tooling. The generator itself uses `commit-and-tag-version` for its release scripts.
