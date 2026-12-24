import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/", "**/node_modules/", "test-results/", "playwright-report/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // The rules engine must run unchanged in browsers and Node, and replay exactly
    // from a seed (ll_design.md section 5): no I/O, no clock, no outside randomness.
    files: ["shared/src/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["node:*", "preact", "preact/*", "express"] }],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "Use the seeded generator in the game state." },
        { object: "Date", property: "now", message: "The engine has no clock; the server handles time." },
      ],
    },
  },
);
