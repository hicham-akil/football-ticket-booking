import js from "@eslint/js";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  { ignores: ["dist/**", "coverage/**"] },
  {
    files: ["**/*.{js,jsx,cjs}"],
    rules: {
      ...js.configs.recommended.rules,
      "no-empty": "warn",
      "no-unused-vars": "warn",
      "no-control-regex": "warn",
    },
  },
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": hooks },
    rules: {
      ...hooks.configs.flat.recommended.rules,
      "react-hooks/purity": "warn",
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  {
    files: ["*.config.js", "tests/**/*.js", "scripts/**/*.cjs"],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright evaluate callbacks run in the page.
    files: ["scripts/*-smoke.cjs"],
    languageOptions: { globals: globals.browser },
  },
];
