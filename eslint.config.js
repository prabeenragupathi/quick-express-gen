import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ...js.configs.recommended,
    files: [
      "eslint.config.js",
      "bin/**/*.js",
      "src/**/*.js",
      "scripts/**/*.js",
      "test/**/*.js",
    ],
    languageOptions: { globals: globals.node },
  },
];
