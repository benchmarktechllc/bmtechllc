import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const concepts = ["blueprint", "control-room"];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "node_modules/**",
    ".next/**",
    "out/**",
    "e2e-dist/**",
    ".lighthouseci/**",
    "playwright-report/**",
    "test-results/**",
    "src/concepts/dante-variants/**",
  ]),
  {
    settings: {
      "import/resolver": {
        typescript: { alwaysTryTypes: true, project: "./tsconfig.json" },
        node: true,
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            ...["core", "content", "ui", "concepts"].map((dir) => ({
              target: `./src/${dir}`,
              from: "./src/app/dev",
              message: "Shared code and concepts must not import from the dev harness.",
            })),
            {
              target: "./src/app/dev",
              from: "./src/concepts",
              message: "The harness uses only core/, content/ and ui/.",
            },
            {
              target: "./src/app/page.tsx",
              from: "./src/concepts",
              message: "The chooser is neutral and must not import from a concept.",
            },
            ...concepts.flatMap((from) =>
              concepts
                .filter((target) => target !== from)
                .map((target) => ({
                  target: `./src/concepts/${target}`,
                  from: `./src/concepts/${from}`,
                  message:
                    "Concepts must not import from each other. Share code via core/, content/ or ui/.",
                })),
            ),
          ],
        },
      ],
    },
  },
]);
