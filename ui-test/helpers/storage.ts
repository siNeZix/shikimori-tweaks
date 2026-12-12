// Состояние браузера для стенда: настройки фич в localStorage и cookie.
import type { BrowserContext, Page } from "@playwright/test";

const SETTINGS_KEY = "shikimori-tweaks.settings";
const SETTINGS_COOKIE = "shiki_tw_shikimori-tweaks_settings";

export async function seedSettings(page: Page, state: Record<string, boolean>): Promise<void> {
  const json = JSON.stringify(state);
  await page.evaluate(
    ([key, value]) => {
      try {
        localStorage.setItem(key, value);
      } catch {
        /* ignore */
      }
    },
    [SETTINGS_KEY, json],
  );
  await page.context().addCookies([
    {
      name: SETTINGS_COOKIE,
      value: encodeURIComponent(json),
      domain: "shikimori.io",
      path: "/",
    },
  ]);
}

export async function clearClientState(page: Page): Promise<void> {
  await page.evaluate(() => {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
    try {
      sessionStorage.clear();
    } catch {
      /* ignore */
    }
  });
  const context: BrowserContext = page.context();
  await context.clearCookies();
}
