// Действия с фичей поиска на Rutracker.
import type { Page } from "@playwright/test";

export const RUTRACKER_ICON = "img[data-shiki-tw-rutracker]";

export async function waitForRutrackerIcon(page: Page): Promise<void> {
  await page.waitForSelector(`section.l-page header.head ${RUTRACKER_ICON}`, {
    state: "visible",
    timeout: 10_000,
  });
}

export const RUTRACKER_HEADER_ICON = `section.l-page header.head ${RUTRACKER_ICON}`;

export async function expectNoRutrackerIcon(page: Page): Promise<void> {
  const { SETTINGS_TRIGGER } = await import("./settings");
  await page.waitForSelector(SETTINGS_TRIGGER, { state: "visible", timeout: 15_000 });
  const count = await page.locator(RUTRACKER_HEADER_ICON).count();
  if (count !== 0) {
    throw new Error("Иконка Rutracker не должна быть на странице");
  }
}

export async function clickTurbolinksAnime(page: Page): Promise<void> {
  await page.click("#uitest-go-anime");
  await page.waitForFunction(() => document.body?.id === "animes_show", undefined, { timeout: 10_000 });
}
