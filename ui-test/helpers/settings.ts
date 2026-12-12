// Действия с панелью настроек userscript.
import type { Page } from "@playwright/test";

export const SETTINGS_ROOT = "#shikimori-tweaks-settings";
export const SETTINGS_TRIGGER = "#shikimori-tweaks-settings .shiki-tw-trigger";
export const SETTINGS_PANEL = "#shikimori-tweaks-settings-panel";
export const SETTINGS_SEARCH = "#shikimori-tweaks-settings .shiki-tw-search-input";
export const SETTINGS_CLOSE = "#shikimori-tweaks-settings .shiki-tw-close";

export async function waitForSettingsTrigger(page: Page): Promise<void> {
  await page.waitForSelector(SETTINGS_TRIGGER, { state: "visible", timeout: 15_000 });
}

export async function openSettings(page: Page): Promise<void> {
  const root = page.locator(SETTINGS_ROOT);
  if ((await root.getAttribute("class"))?.includes("is-open")) return;
  await page.click(SETTINGS_TRIGGER);
  await page.waitForFunction(
    (selector) => document.querySelector(selector)?.classList.contains("is-open") === true,
    SETTINGS_ROOT,
    { timeout: 10_000 },
  );
  await page.waitForFunction(
    (selector) => document.querySelector(selector)?.getAttribute("aria-expanded") === "true",
    SETTINGS_TRIGGER,
    { timeout: 10_000 },
  );
}

export async function closeSettings(page: Page): Promise<void> {
  await page.click(SETTINGS_CLOSE);
  await page.waitForFunction(
    (selector) => document.querySelector(selector)?.classList.contains("is-open") !== true,
    SETTINGS_ROOT,
    { timeout: 10_000 },
  );
}

export async function searchSettings(page: Page, query: string): Promise<void> {
  await openSettings(page);
  await page.fill(SETTINGS_SEARCH, query);
}

export async function toggleSetting(page: Page, key: string): Promise<void> {
  const input = page.locator(`${SETTINGS_ROOT} input[aria-label="${key}"]`);
  await input.click();
  await page.waitForLoadState("load").catch(() => {});
  await waitForSettingsTrigger(page);
}
