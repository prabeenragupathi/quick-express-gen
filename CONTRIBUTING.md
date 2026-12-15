# Contributing to Create Xpress

## Local development

Use Node.js 22.12.0 or newer and npm for the generator checkout. Git is needed for working with the repository. Install additional package managers or Docker only if your change requires testing them.

```sh
git clone https://github.com/prabeenragupathi/quick-express-gen.git
cd quick-express-gen
npm ci
npm run check
npm run test:smoke
```

- `npm run check` runs ESLint, Prettier's formatting check, and the generator test suite. Use `npm run format` to apply formatting and `npm test` to run just the tests.
- `npm run test:smoke` exercises the packaged CLI, not just the workspace source. It needs registry access unless dependencies are already cached. Run it when changing CLI behavior, packaged files, or starter dependencies.
- Run `node bin/index.js --help` to inspect the local CLI. Use a temporary directory or a fresh destination for manual scaffolding; never generate into the repository root. For a quick preview, run:

  ```sh
  node bin/index.js my-preview --dry-run --template full --language ts --package-manager npm
  ```

## Where to make changes

| Area | Location |
| --- | --- |
| CLI arguments, prompts, and user-facing output | [`bin/index.js`](<bin/index.js>) |
| File planning, scaffolding, and setup steps | [`src/createApp.js`](<src/createApp.js>) |
| Feature selection and package-manager behavior | [`src/features/`](<src/features/>) and [`src/packageManagers.js`](<src/packageManagers.js>) |
| Files and modules written to generated projects | [`templates/`](<templates/>) |
| Generator regression tests | [`test/`](<test/>) |
| User-facing commands and examples | [`readme.md`](<readme.md>) |

Keep JavaScript and TypeScript starters in sync unless the difference is intentional. When adding a template, verify it is present in the packed CLI and scaffolded with the expected options. Test the affected package managers if you change install commands or lockfile handling. For Docker or CI changes, try the generated configuration using a real lockfile and report what you verified.

## Issues and pull requests

1. Search [existing issues](<https://github.com/prabeenragupathi/quick-express-gen/issues>) before opening a new one. For bugs, include the exact command and say whether the failure is in the generator or the generated server. Include Node.js, CLI, and package-manager versions, your OS and shell, and a small reproduction if possible. Remove secrets and private paths from logs before posting.
2. Keep your pull request focused. Explain what changes for users and why; link related issues. Update the documentation when defaults, flags, generated files, or scripts change.
3. Add or update regression tests for behavior changes. In the pull request, list the commands you ran and note anything relevant you couldn't verify.
4. Don't include generated `node_modules`, `dist`, `.env`, or smoke-test artifacts in your changes.

Maintainers can find trusted-publishing setup and tag instructions in the [release guide](<RELEASING.md>).
