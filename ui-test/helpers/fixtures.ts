// Базовая фикстура Playwright: изолированный context, сетевой замок, инъекция userscript.
import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { loadUiTestEnv } from "../env";
import { capture, settle } from "./capture";
import { injectUserscript, installNetworkLock, type StandRequestLog } from "./network";

export type ShotFn = (name: string) => Promise<void>;

export type UiFixtures = {
  standPage: Page;
  shot: ShotFn;
  networkLog: StandRequestLog[];
};

export const test = base.extend<UiFixtures>({
  networkLog: async ({}, use) => {
    const log: StandRequestLog[] = [];
    await use(log);
  },
  standPage: async ({ browser, networkLog }, use) => {
    const env = loadUiTestEnv();
    const context = await browser.newContext();
    try {
      await installNetworkLock(context, { fixturesDir: env.fixturesDir, log: networkLog });
      await injectUserscript(context, env.userscriptPath);
      const page = await context.newPage();
      await page.goto("about:blank");
      await use(page);
    } finally {
      await context.close();
    }
  },
  shot: async ({ standPage }, use, testInfo) => {
    const shot: ShotFn = async (name: string) => {
      await settle(standPage);
      await capture(standPage, name, testInfo.project.name);
    };
    await use(shot);
  },
});
export { expect };
