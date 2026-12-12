// Фича поиска на Rutracker: иконка, клик без выхода в сеть, выключение.
import { test, expect } from "../helpers/fixtures";
import { openFixture } from "../helpers/network";
import { RUTRACKER_ICON, expectNoRutrackerIcon, waitForRutrackerIcon } from "../helpers/rutracker";
import { closeSettings, openSettings, toggleSetting, waitForSettingsTrigger, SETTINGS_PANEL } from "../helpers/settings";
import { seedSettings } from "../helpers/storage";

const ANIME = "/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season";
const TOGGLE = `${SETTINGS_PANEL} input[aria-label="Поиск на Rutracker"]`;

test.describe.configure({ mode: "parallel" });

test.beforeEach(async ({ standPage }) => {
  await standPage.addInitScript(() => {
    window.open = ((url?: string | URL) => {
      (window as unknown as { __uitestOpened?: string }).__uitestOpened = String(url ?? "");
      return null;
    }) as typeof window.open;
  });
});

test("anime light: иконка видна, alt=Rutracker", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: ANIME });
  await waitForRutrackerIcon(standPage);
  await expect(standPage.locator(RUTRACKER_ICON)).toHaveAttribute("alt", "Rutracker");
  await shot("30-anime-rutracker-icon");
});

test("клик по иконке открывает tracker.php без сети", async ({ standPage, networkLog }) => {
  await openFixture(standPage, { path: ANIME });
  await waitForRutrackerIcon(standPage);
  const beforeClick = networkLog.length;
  await standPage.locator(RUTRACKER_ICON).click();
  const opened = await standPage.evaluate(() => (window as unknown as { __uitestOpened?: string }).__uitestOpened ?? "");
  expect(opened).toContain("https://rutracker.org/forum/tracker.php?nm=");
  expect(opened).toContain(encodeURIComponent("Re:Zero kara Hajimeru Isekai Seikatsu 4th Season"));
  const afterClick = networkLog.slice(beforeClick);
  expect(afterClick.filter((entry) => entry.url.includes("rutracker.org"))).toEqual([]);
});

test("выключенный тумблер: иконки нет после перезагрузки", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: ANIME });
  await waitForRutrackerIcon(standPage);
  await openSettings(standPage);
  await toggleSetting(standPage, "Поиск на Rutracker");
  await expect(standPage.locator(TOGGLE)).not.toBeChecked();
  await standPage.reload({ waitUntil: "domcontentloaded" });
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TOGGLE)).not.toBeChecked();
  await closeSettings(standPage);
  await expectNoRutrackerIcon(standPage);
  await shot("33-anime-rutracker-disabled");
});

test("seed выключенной настройки: иконки нет сразу", async ({ standPage }) => {
  await openFixture(standPage, { path: ANIME });
  await seedSettings(standPage, { "rutracker-search": false });
  await standPage.reload({ waitUntil: "domcontentloaded" });
  await waitForSettingsTrigger(standPage);
  await expectNoRutrackerIcon(standPage);
});
