import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
  globalIgnores(["dist/", "coverage/", ".yarn/"]),
  js.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    // Express middleware may need unused parameters to preserve its signature.
    rules: { "no-unused-vars": ["error", { args: "none" }] },
  },
]);
