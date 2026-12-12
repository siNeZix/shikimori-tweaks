// Turbolinks-переход: после смены body фичи перемонтируются без дублей.
import { test, expect } from "../helpers/fixtures";
import { openFixture } from "../helpers/network";
import { RUTRACKER_HEADER_ICON, clickTurbolinksAnime, waitForRutrackerIcon } from "../helpers/rutracker";
import { SETTINGS_ROOT, SETTINGS_TRIGGER, waitForSettingsTrigger } from "../helpers/settings";

test.describe.configure({ mode: "parallel" });

test("home -> anime по turbolinks: иконка и кнопка на месте", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/turbolinks" });
  await waitForSettingsTrigger(standPage);
  await clickTurbolinksAnime(standPage);
  await waitForRutrackerIcon(standPage);
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_ROOT)).toHaveCount(1);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toHaveCount(1);
  await expect(standPage.locator(RUTRACKER_HEADER_ICON)).toHaveCount(1);
  await shot("50-turbolinks-home-to-anime");
});
