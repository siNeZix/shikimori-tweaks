// Страницы-фикстуры и кнопка настроек в подвале.
import { test, expect } from "../helpers/fixtures";
import { openFixture } from "../helpers/network";
import { SETTINGS_TRIGGER, waitForSettingsTrigger } from "../helpers/settings";

test.describe.configure({ mode: "parallel" });

test("home: кнопка Настройки в подвале", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toBeVisible();
  const inFooter = await standPage.locator("footer.l-footer " + SETTINGS_TRIGGER).count();
  expect(inFooter).toBeGreaterThan(0);
  await shot("10-home-settings-closed");
});

test("home dark: кнопка в тёмном подвале", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/", theme: "dark" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toBeVisible();
  await shot("15-home-settings-closed-dark");
});

test("animes: каталог, кнопка видна", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/animes" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(".b-catalog_entry").first()).toBeVisible();
  await shot("20-animes-settings-closed");
});

test("edge: нет footer — кнопка в body", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/no-footer" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toBeVisible();
  await shot("60-edge-no-footer-settings");
});

test("edge: нет header.head — страница жива, иконки нет", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/anime-no-header" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toBeVisible();
  await shot("61-edge-anime-no-header");
});

test("other: тип страницы other", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/forum" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toBeVisible();
  await shot("40-other-settings-closed");
});
