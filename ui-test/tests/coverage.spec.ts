// Coverage-обход: desktop-only, все страницы фикстур открывают/закрывают панель.
import { test, expect } from "../helpers/fixtures";
import { openFixture } from "../helpers/network";
import { SETTINGS_PANEL, closeSettings, openSettings, waitForSettingsTrigger } from "../helpers/settings";

test.describe.configure({ mode: "parallel" });

const PATHS = [
  "/",
  "/animes",
  "/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season",
  "/forum",
  "/logged-in",
  "/no-footer",
  "/anime-no-header",
  "/turbolinks",
] as const;

for (const path of PATHS) {
  test(`страница ${path}: панель открывается и закрывается`, async ({ standPage }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "coverage только в desktop");
    await openFixture(standPage, { path });
    await waitForSettingsTrigger(standPage);
    await openSettings(standPage);
    await expect(standPage.locator(`${SETTINGS_PANEL} .shiki-tw-title`)).toBeVisible();
    await closeSettings(standPage);
  });
}
