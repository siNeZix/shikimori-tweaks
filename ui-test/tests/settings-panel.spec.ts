// Панель настроек: открытие, поиск, темы, закрытие.
import { test, expect } from "../helpers/fixtures";
import { openFixture } from "../helpers/network";
import {
  SETTINGS_PANEL,
  SETTINGS_ROOT,
  SETTINGS_SEARCH,
  SETTINGS_TRIGGER,
  closeSettings,
  openSettings,
  searchSettings,
  waitForSettingsTrigger,
} from "../helpers/settings";
import { createRequire } from "node:module";

const pkgVersion = (createRequire(import.meta.url)("../../package.json") as { version: string }).version;

const TITLE = `${SETTINGS_PANEL} .shiki-tw-title`;
const COUNT = `${SETTINGS_PANEL} .shiki-tw-count`;
const GROUP_LABEL = `${SETTINGS_PANEL} .shiki-tw-group-title`;
const ITEM_LABEL = `${SETTINGS_PANEL} .shiki-tw-item-label`;
const TOGGLE = `${SETTINGS_PANEL} input[aria-label="Поиск на Rutracker"]`;
const VERSION = `${SETTINGS_PANEL} .shiki-tw-version`;
const EMPTY = `${SETTINGS_PANEL} .shiki-tw-empty`;

test.describe.configure({ mode: "parallel" });

test("home light: панель открыта, содержимое и кадр", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TITLE)).toHaveText("Shikimori Tweaks");
  await expect(standPage.locator(SETTINGS_SEARCH)).toBeVisible();
  await expect(standPage.locator(GROUP_LABEL).first()).toHaveText("Интерфейс");
  await expect(standPage.locator(ITEM_LABEL).first()).toHaveText("Поиск на Rutracker");
  await expect(standPage.locator(TOGGLE)).toBeVisible();
  await expect(standPage.locator(VERSION)).toHaveText(`v${pkgVersion}`);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toHaveAttribute("aria-expanded", "true");
  await shot("11-home-settings-open");
});

test("поиск rutracker: строка видна, счётчик 1/1", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  await searchSettings(standPage, "rutracker");
  await expect(standPage.locator(ITEM_LABEL).first()).toBeVisible();
  await expect(standPage.locator(COUNT)).toHaveText("1/1");
  await shot("12-home-settings-search-hit");
});

test("поиск без совпадений: Ничего не найдено", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  await searchSettings(standPage, "нет-такой-функции");
  await expect(standPage.locator(EMPTY)).toBeVisible();
  await expect(standPage.locator(EMPTY)).toHaveText("Ничего не найдено");
  await shot("13-home-settings-search-empty");
});

test("home dark: панель в тёмной теме", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/", theme: "dark" });
  await expect(standPage.locator("html")).toHaveAttribute("data-color-mode", "dark");
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TITLE)).toBeVisible();
  await shot("14-home-settings-open-dark");
});

test("logged-in home: панель открывается залогиненному", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/logged-in" });
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TITLE)).toBeVisible();
  await shot("16-home-logged-in-settings-open");
});

test("animes: панель на каталоге", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/animes" });
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TITLE)).toBeVisible();
  await shot("21-animes-settings-open");
});

test("anime: панель на странице аниме", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season" });
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TITLE)).toBeVisible();
  await shot("31-anime-settings-open");
});

test("anime dark: панель в тёмной теме", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season", theme: "dark" });
  await expect(standPage.locator("html")).toHaveAttribute("data-color-mode", "dark");
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TITLE)).toBeVisible();
  await shot("32-anime-settings-open-dark");
});

test("other: панель на other", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/forum" });
  await waitForSettingsTrigger(standPage);
  await openSettings(standPage);
  await expect(standPage.locator(TITLE)).toBeVisible();
  await shot("41-other-settings-open");
});

test("закрытие крестиком, Escape, кликом снаружи", async ({ standPage }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  const root = standPage.locator(SETTINGS_ROOT);

  await openSettings(standPage);
  await expect(root).toHaveClass(/is-open/);
  await closeSettings(standPage);
  await expect(root).not.toHaveClass(/is-open/);

  await openSettings(standPage);
  await expect(root).toHaveClass(/is-open/);
  await standPage.keyboard.press("Escape");
  await standPage.waitForFunction(
    (sel) => !document.querySelector(sel)?.classList.contains("is-open"),
    SETTINGS_ROOT,
  );
  await expect(root).not.toHaveClass(/is-open/);

  await openSettings(standPage);
  await expect(root).toHaveClass(/is-open/);
  await standPage.locator("h1").click();
  await standPage.waitForFunction(
    (sel) => !document.querySelector(sel)?.classList.contains("is-open"),
    SETTINGS_ROOT,
  );
  await expect(root).not.toHaveClass(/is-open/);
});

test("повторный заход на / не плодит вторую кнопку", async ({ standPage }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator(SETTINGS_ROOT)).toHaveCount(1);
  await expect(standPage.locator(SETTINGS_TRIGGER)).toHaveCount(1);
});
