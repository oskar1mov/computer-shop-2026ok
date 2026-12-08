// Lab 10, rozszerzenie: test przeglądarkowy koszyka (Playwright, Chromium headless).
// Lokalnie, na bazie shop_test; serwer `next start` uruchamia sam test (tests/browser).
//   npm run build && npm run test:browser
// Przeglądarka instalowana w node_modules (bez zmian poza projektem):
//   PLAYWRIGHT_BROWSERS_PATH=0 npx --no-install playwright install chromium-headless-shell
import { defineConfig } from "@playwright/test";

process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";

export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  reporter: [["list"]],
  outputDir: "test-results",
  use: { headless: true, trace: "retain-on-failure" },
});
