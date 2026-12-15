# Releasing create-xpress

Publishing is automated by the [quality and release workflow](.github/workflows/quality.yml). A push of a stable `vMAJOR.MINOR.PATCH` tag triggers the same Windows, macOS, and Linux checks as a pull request. A separate job publishes only after the matrix passes and the tag matches the package version. It smoke-tests the exact tarball it publishes.

## One-time maintainer setup

1. In GitHub, protect the `main` branch and restrict creation of `v*` tags to release maintainers. Create a GitHub Actions environment named `npm` and restrict deployments to release tags. Add required reviewers if available.
2. In the npm settings for `create-xpress`, configure a GitHub Actions trusted publisher for organization or user `prabeenragupathi`, repository `quick-express-gen`, workflow filename `quality.yml`, and environment `npm`. The job uses GitHub OIDC and npm provenance; no long-lived npm token is needed.
3. Confirm Actions is enabled and review the package name and public access before the first release.

## Cut a release

From an up-to-date `main` with a clean working tree:

```sh
npm ci
npm run check
npm run test:smoke
npm run release:major -- --dry-run
```

Use the appropriate release command (`npm run release` for the default bump, `npm run release:minor`, or `npm run release:major`). Inspect the resulting version, changelog, release commit, and tag before pushing. The changes since 7.1.1 include a higher minimum Node version and changes to generated scripts, so use a major release for this batch.

```sh
git push origin main
git push origin v8.0.0  # Replace with the exact new tag.
```

Watch the Actions run and verify the resulting npm version and provenance. Once the tag is pushed, do not move it to retry a failed release: rerun a transient failure, or fix the issue and cut a new version. Do not also publish locally after a tagged release. The local `prepublishOnly` script provides extra checks for a direct source-directory publish; the workflow explicitly checks the tarball because publishing a prebuilt artifact does not use that source-directory gate.
