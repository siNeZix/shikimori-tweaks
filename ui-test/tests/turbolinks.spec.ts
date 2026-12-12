// Turbolinks-переход: после смены body фичи перемонтируются без дублей.
import { test, expect } from "../helpers/fixtures";
import { openFixture } from "../helpers/network";
import { clickTurbolinksAnime } from "../helpers/rutracker";
import { SETTINGS_ROOT, SETTINGS_TRIGGER, waitForSettingsTrigger } from "../helpers/settings";
import { waitForRutrackerIcon } from "../helpers/rutracker";

test.describe.configure({ mode: "parallel" });

test("home -> anime по turbolinks: иконка и кнопка на месте", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/turbolinks" });
  await waitForSettingsTrigger(standPage);
  await clickTurbolinksAnime(standPage);
  await waitForRutrackerIcon(standPage);
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_ROOT)).toHaveCount(1);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toHaveCount(1);
  await shot("50-turbolinks-home-to-anime");
});
