import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist/", "coverage/", ".yarn/"]),
  js.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: { "no-unused-vars": ["error", { args: "none" }] },
  },
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.recommended],
    // Express middleware may need unused parameters to preserve its signature.
    rules: { "@typescript-eslint/no-unused-vars": ["error", { args: "none" }] },
  },
  {
    files: ["src/utils/asynHandler.ts", "src/utils/error.ts"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
]);
