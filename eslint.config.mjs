import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Pomocnicze kopie dla git-commands.sh (patrz README) - nie są kodem projektu.
    "_vcs-stages/**",
    // Klient Prisma generowany poleceniem `prisma generate` - nie jest kodem projektu.
    "lib/generated/**",
  ]),
]);

export default eslintConfig;
