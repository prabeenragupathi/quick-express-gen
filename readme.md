# Create Xpress

`create-xpress` scaffolds an Express server in JavaScript or TypeScript, with CORS and dotenv configured. ESLint setup and Git initialization are optional.

## Quick start

Requires Node.js 22.12 or newer and npm. Git is only required if you enable Git initialization.

```sh
npx create-xpress my-api
cd my-api
npm run dev
```

Open `http://localhost:3000/` to see the starter response. Change `PORT` in `.env` to use a different port.

To create a TypeScript project without prompts or Git initialization:

```sh
npx create-xpress my-api --typescript --yes --no-eslint --no-git
```

`--yes` accepts the generator defaults. Pass `--no-eslint` for automation: ESLint's setup wizard is interactive.

## Generated scripts

| Command | JavaScript | TypeScript |
| --- | --- | --- |
| `npm run dev` | Runs source with Node in watch mode | Runs source with `tsx` in watch mode |
| `npm run build` | Not needed | Compiles `src/` to `dist/` |
| `npm start` | Runs source directly | Runs the compiled server; build first |

Generated projects do not include release tooling. The generator itself uses `commit-and-tag-version` for its release scripts.
