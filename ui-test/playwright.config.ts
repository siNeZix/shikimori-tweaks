// Конфиг Playwright UI-стенда: desktop+mobile, параллель, без webServer.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { loadUiTestEnv, resolveWorkers } from "./env";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = loadUiTestEnv();

export default defineConfig({
  testDir: path.join(here, "tests"),
  outputDir: path.join(env.outputDir, "test-results"),
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: resolveWorkers(),
  timeout: 45_000,
  expect: { timeout: 10_000 },
  globalSetup: path.join(here, "global-setup.ts"),
  globalTeardown: path.join(here, "global-teardown.ts"),
  reporter: [
    ["list"],
    ["html", { outputFolder: env.reportDir, open: "never" }],
    [path.join(here, "reporters", "gallery.ts")],
  ],
  use: {
    locale: "ru-RU",
    timezoneId: "UTC",
    screenshot: "only-on-failure",
    video: "off",
    trace: "on-first-retry",
    ignoreHTTPSErrors: true,
    headless: !env.headed,
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
    },
  ],
});
