import path from "node:path";

export function apiFeature(templatesDir, language) {
  const directory = path.join(templatesDir, "features", "api");
  return {
    middlewareImport: 'import { configureApi } from "./api.js";',
    middleware: "configureApi(app);",
    env: "\n# Comma-separated exact browser origins, e.g. http://localhost:5173\nCORS_ORIGINS=\n",
    dependencies: {
      zod: "^4.6.7",
      "pino-http": "^11.0.0",
      helmet: "^9.0.0",
      "express-rate-limit": "^8.7.6",
    },
    devDependencies: { supertest: "^7.3.2" },
    entries: [
      [
        `src/api.${language}`,
        { source: path.join(directory, `api.${language}`) },
      ],
      [
        "test/echo.test.js",
        { source: path.join(directory, `echo-${language}.js.template`) },
      ],
    ],
  };
}
