// =============================================
// eslint.config.js - ESLint flat config with Lantern invariant gate
// =============================================
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import lanternInvariants from "./eslint-rules/lantern-invariants.js";

export default tseslint.config(
  {
    ignores: ["dist/**", "node_modules/**", "reports/**", "logs/**", "coverage/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,js,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      "react-hooks": reactHooks,
      lantern: lanternInvariants,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/no-explicit-any": "error",
      "lantern/no-emoji": "error",
      "lantern/no-dash-punctuation": "error",
      "lantern/no-silent-catch": "error",
      "lantern/no-hardcoded-secret": "error",
      "lantern/no-hardcoded-hex": "error",
      "lantern/central-icon-registry": "error",
    },
  },
);
