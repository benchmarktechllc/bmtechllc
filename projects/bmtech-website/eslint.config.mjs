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
  ]),
  {
    settings: {
      "import/resolver": {
        typescript: { alwaysTryTypes: true, project: "./tsconfig.json" },
        node: true,
      },
    },
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          zones: concepts.flatMap((from) =>
            concepts
              .filter((target) => target !== from)
              .map((target) => ({
                target: `./src/concepts/${target}`,
                from: `./src/concepts/${from}`,
                message:
                  "Concepts must not import from each other. Share code via core/, content/ or ui/.",
              })),
          ),
        },
      ],
    },
  },
]);
