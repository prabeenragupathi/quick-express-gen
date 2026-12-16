# Create Xpress roadmap

**Goal:** Make `create-xpress` a reliable, cross-platform Express generator that works in CI and produces a starter that builds, runs, and tests out of the box.

**Status:** Phases 1–5 implemented. Hosted CI and npm trusted publishing require repository setup and a push. Estimates are rough working days, not deadlines.

## Phase 1: Fix bugs and weak spots (1–2 days)

- [x] Resolve the template root from the module's file path instead of stripping `file:///` from `import.meta.url`; verify `.gitignore` generation on Windows, with macOS and Linux covered by the planned CI matrix.
- [x] Consolidate cleanup so failure or Ctrl+C never deletes a pre-existing directory. Track only paths created by this invocation.
- [x] Throw a typed error for an existing destination instead of calling `process.exit` in the generator.
- [x] Remove TypeScript from the generator's runtime dependencies and remove `nodemon` from generated projects.
- [x] Replace deprecated `standard-version` in the generator and omit release tooling from generated projects.
- [x] Declare tested dependency ranges and verify lockfile generation.
- [x] Use the TS config template as the source of truth, add a proper `env.ts`, and remove unused transaction templates.
- [x] Run plain JS directly with Node; use ES2022 and NodeNext for TypeScript.

## Phase 2: Improve the CLI experience (2–3 days)

- [x] Use a real argument parser and support `--language ts|js`, `--eslint` / `--no-eslint`, and `--git` / `--no-git` with clear precedence over prompts and defaults.
- [x] Support `.` and existing empty directories. Reject non-empty and symlink destinations and preserve pre-existing directories on failure.
- [x] Add `--dry-run` (no writes or subprocesses) and `--no-install` (write files, skip dependency installation).
- [x] Support npm, pnpm, Yarn, and Bun with auto-detection, an explicit override, and matching next-step commands. Block automatic Yarn and Bun installs under existing workspaces to protect parent files.
- [x] Write dependencies into the manifest and install in one pass. Surface install errors and add `--verbose`. Leave retries to the package manager.
- [x] Declare and check supported Node versions. Defer update notices to keep startup free of extra network requests.
- [x] Generate a ready-made ESLint flat config for JavaScript and TypeScript. Ensure `--yes` works without prompts.

## Phase 3: Add scaffold options (3–5 days for a first slice)

Compose optional features from shared modules rather than duplicating whole templates. Start with a small set and expand based on demand.

- [x] Add `minimal`, `api`, and `full` presets, selectable with `--template` and composed from the shared starter.
- [x] Add Zod validation, structured logging with request IDs, Helmet, rate limiting, and environment-driven CORS.
- [x] Serve an OpenAPI document and include Supertest coverage using Node's test runner.
- [x] Add optional multi-stage Docker and GitHub Actions templates. Docker image execution and hosted Actions runs were not verified locally.
- [x] Evaluate database integrations and optional Docker Compose. Keep the first release storage-free. If a database add-on is needed, start with PostgreSQL and Drizzle: it adds typed SQL and migrations without introducing a separate generated client to the JS/TS template matrix. Offer Compose for local development with that add-on, not as a default. Prisma also offers typed migrations but adds client generation; Mongoose targets a different data model, and TypeORM would add another ORM surface to maintain.
- [x] Evaluate optional authentication and tooling. Defer authentication until session or token lifecycle, secret management, and deployment assumptions can be documented and tested; do not ship example credentials or a partial JWT flow. Prettier is a reasonable standalone follow-up; keep Husky, lint-staged, and commitlint opt-in to avoid imposing a repository workflow.

## Phase 4: Improve generated code (2–3 days)

- [x] Validate `PORT` and `NODE_ENV` at startup and ship `.env.example`.
- [x] Add `/health` and a versioned `/api/v1/status` sample with route, controller, and service files.
- [x] Return consistent JSON errors with a typed `AppError` in TS; hide unexpected server error details.
- [x] Drain requests at shutdown, offer a resource cleanup hook, and exit nonzero on fatal errors or timeout.
- [x] Use native relative ESM imports in JavaScript and TypeScript; no runtime alias rewriting is needed.
- [x] Ship `format` and `test` for all starters, `typecheck` for TS, and `lint` when ESLint is enabled. The full cross-platform Node matrix remains in Phase 5.

## Phase 5: Add quality gates and prepare the release (2–3 days)

- [x] Run generator regression tests for options, existing-directory protection, cancellation, and non-interactive operation.
- [x] Add packed-package smoke tests that generate, build where applicable, start, and hit `/health` for both JS and TS.
- [x] Configure CI on Ubuntu, Windows, and macOS with Node 22.12.0 and Node 24. Hosted runs require pushing the workflow.
- [x] Add package metadata, prepublish gates, and a tag-triggered npm trusted-publishing workflow. Registry and GitHub setup is tracked in `RELEASING.md`; no package was published.
- [x] Complete the README, contributor guidance, and issue templates.
- [x] Lint and format the CLI source; keep the existing JavaScript implementation.

## Phase 6: Evaluate longer-term ideas

- [x] Add a shared module router and `npx create-xpress add settings` for JS/TS CRUD modules, with PUT replacement, tests, and a no-write preview.
- [ ] Consider other add-ons (for example, a database integration).
- [ ] Explore remote and community templates with explicit trust boundaries.
- [ ] Consider a preferences file for saved defaults and strictly opt-in, anonymous telemetry.
- [ ] Evaluate Fastify or Hono variants only if users want them.

## Suggested execution order

1. Fix Phase 1 issues, starting with safe cleanup, and pull Phase 5 regression tests and CI forward.
2. Improve the CLI (Phase 2), then the generated starter (Phase 4).
3. Add the first set of composable presets and features (Phase 3).
4. Finish Phase 5 documentation and release checks. Ship v8.0.0 if flags, defaults, or runtime support change incompatibly.
5. Revisit Phase 6 after feedback.

**Release goal:** A packed CLI generates JS and TS projects non-interactively on the supported platforms, preserves existing user files on failure or cancellation, and produces starters that pass their documented build and health checks.
