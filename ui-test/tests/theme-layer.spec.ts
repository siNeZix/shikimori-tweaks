// Слой темы: маркеры и токены на светлой/тёмной теме и кастомном CSS профиля.
import type { Page } from "@playwright/test";
import { test, expect } from "../helpers/fixtures";
import { openFixture } from "../helpers/network";
import {
  SETTINGS_PANEL,
  openSettings,
  waitForSettingsTrigger,
} from "../helpers/settings";

test.describe.configure({ mode: "parallel" });

async function themeMarkers(page: Page): Promise<{
  scheme: string | null;
  custom: string | null;
  ready: string | null;
  tokensBg: string | null;
}> {
  return page.evaluate(() => {
    const html = document.documentElement;
    const tokens = document.getElementById("shiki-tw-tokens");
    const bg = tokens?.textContent?.match(/--shiki-tw-bg:\s*([^;]+);/)?.[1];
    return {
      scheme: html.getAttribute("data-shiki-tw-scheme"),
      custom: html.getAttribute("data-shiki-tw-custom"),
      ready: html.getAttribute("data-shiki-tw-ready"),
      tokensBg: bg ?? null,
    };
  });
}

test("light: маркеры light/none и токены светлой палитры", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  const markers = await themeMarkers(standPage);
  expect(markers.scheme).toBe("light");
  expect(markers.custom).toBe("none");
  expect(markers.ready).toBe("1");
  expect(markers.tokensBg).toContain("#ffffff");
  await shot("17-theme-light-markers");
});

test("dark: маркеры dark/none и токены тёмной палитры", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/", theme: "dark" });
  await waitForSettingsTrigger(standPage);
  const markers = await themeMarkers(standPage);
  expect(markers.scheme).toBe("dark");
  expect(markers.custom).toBe("none");
  expect(markers.ready).toBe("1");
  // Токен приходит из снятого тёмного фона страницы (`html[data-color-mode=dark]` в site.css).
  expect(markers.tokensBg).toBe("rgb(28, 33, 38)");
  await shot("18-theme-dark-markers");
});

test("custom css: тёмный фон без смены data-color-mode — схема dark, панель читаема", async ({ standPage, shot }) => {
  await openFixture(standPage, { path: "/custom-css" });
  await expect(standPage.locator("html")).toHaveAttribute("data-color-mode", "light");
  await waitForSettingsTrigger(standPage);
  const markers = await themeMarkers(standPage);
  expect(markers.scheme).toBe("dark");
  expect(markers.custom).toBe("present");
  await openSettings(standPage);
  await expect(standPage.locator(`${SETTINGS_PANEL} .shiki-tw-title`)).toBeVisible();
  const panelBg = await standPage.evaluate(() => {
    const panel = document.querySelector("#shikimori-tweaks-settings-panel");
    return panel ? getComputedStyle(panel).backgroundColor : null;
  });
  // Панель берёт цвет из токенов, а не оставляет светлый фон на тёмной странице.
  expect(panelBg).not.toBe("rgb(255, 255, 255)");
  await shot("19-theme-custom-css-panel");
});

test("удаление чужого style сбрасывает custom-маркер", async ({ standPage }) => {
  await openFixture(standPage, { path: "/custom-css" });
  await waitForSettingsTrigger(standPage);
  await expect(standPage.locator("html")).toHaveAttribute("data-shiki-tw-custom", "present");
  await standPage.evaluate(() => {
    const style = document.querySelector("style");
    style?.remove();
  });
  await expect(standPage.locator("html")).toHaveAttribute("data-shiki-tw-custom", "none");
});
