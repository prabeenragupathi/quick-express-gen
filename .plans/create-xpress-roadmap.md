# Create Xpress roadmap

**Goal:** Make `create-xpress` a reliable, cross-platform Express generator that works in CI and produces a starter that builds, runs, and tests out of the box.

**Status:** Phase 1 implemented; macOS and Linux verification is tracked under Phase 5. Check off items as they land. Estimates are rough working days, not deadlines.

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

- [ ] Use a real argument parser and support `--language ts|js`, `--eslint` / `--no-eslint`, and `--git` / `--no-git` with clear precedence over prompts and defaults.
- [ ] Support `.` and existing empty directories without risking user files.
- [ ] Add `--dry-run` (no writes or subprocesses) and `--no-install` (write files, skip dependency installation).
- [ ] Support npm, pnpm, Yarn, and Bun with auto-detection and an explicit override. Show matching next-step commands.
- [ ] Write dependencies into the manifest and install in one pass. Surface install errors, add `--verbose`, and consider bounded retries for transient network errors.
- [ ] Declare and check supported Node versions; consider an update notice that does not block scaffolding.
- [ ] Generate a ready-made ESLint flat config, with TypeScript support as needed, instead of invoking `npx eslint --init`. Ensure `--yes` works without prompts.

## Phase 3: Add scaffold options (3–5 days for a first slice)

Compose optional features from shared modules rather than duplicating whole templates. Start with a small set and expand based on demand.

- [ ] Add `minimal`, `api`, and `full` presets, selectable with `--template`.
- [ ] Add validation (Zod or Joi), structured logging with request IDs, and production-oriented defaults (Helmet, rate limiting, environment-driven CORS).
- [ ] Add OpenAPI docs and a sample API test with Supertest and a test runner such as Vitest.
- [ ] Add optional Docker support (multi-stage Dockerfile and `.dockerignore`) and GitHub Actions for lint, test, and build.
- [ ] Evaluate database integrations (Prisma, Drizzle, Mongoose, or TypeORM) and optional Docker Compose. Start with one maintained database stack rather than shipping every combination.
- [ ] Evaluate an optional authentication starter and tooling add-ons such as Prettier, Husky, lint-staged, and commitlint.

## Phase 4: Improve generated code (2–3 days)

- [ ] Validate environment variables at startup and ship `.env.example`.
- [ ] Add `/health`, an `/api/v1` router, and a sample route/controller/service that shows how the structure fits together.
- [ ] Add a JSON 404 handler and consistent error responses with a typed `AppError` in TS.
- [ ] Handle graceful shutdown: stop accepting requests, close resources, and report fatal errors.
- [ ] Verify path aliases work in development and production, or remove them where they add unnecessary build complexity.
- [ ] Add the relevant `lint`, `format`, `typecheck`, and `test` scripts. Verify JS and TS on the supported Node versions.

## Phase 5: Add quality gates and prepare the release (2–3 days)

- [ ] Replace the placeholder test script. Cover generation options, existing-directory protection, cancellation, and non-interactive operation.
- [ ] Add packed-package smoke tests that generate, build where applicable, start, and hit `/health` for both JS and TS.
- [ ] Run CI on Ubuntu, Windows, and macOS against the declared Node support matrix.
- [ ] Add package metadata (`files`, `engines`, `repository`, and keywords), prepublish checks, and an automated release workflow with npm provenance.
- [ ] Complete the README: flag reference, examples, generated project tree, demo, and troubleshooting. Add contribution guidance and issue templates.
- [ ] Lint and format the CLI source. Consider a TypeScript migration only if it makes maintenance easier.

## Phase 6: Evaluate longer-term ideas

- [ ] Add an `add` command to extend existing projects, such as `npx create-xpress add prisma`.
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
