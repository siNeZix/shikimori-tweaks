import { describe, expect, it } from "vitest";
import { UI_SHOTS, UI_SHOT_NAMES, assertCatalog, shotFileName, type UiShot } from "./catalog";

const EXPECTED = [
  "10-home-settings-closed",
  "11-home-settings-open",
  "12-home-settings-search-hit",
  "13-home-settings-search-empty",
  "14-home-settings-open-dark",
  "15-home-settings-closed-dark",
  "16-home-logged-in-settings-open",
  "17-theme-light-markers",
  "18-theme-dark-markers",
  "19-theme-custom-css-panel",
  "20-animes-settings-closed",
  "21-animes-settings-open",
  "30-anime-rutracker-icon",
  "31-anime-settings-open",
  "32-anime-settings-open-dark",
  "33-anime-rutracker-disabled",
  "40-other-settings-closed",
  "41-other-settings-open",
  "50-turbolinks-home-to-anime",
  "60-edge-no-footer-settings",
  "61-edge-anime-no-header",
];

describe("каталог скриншотов", () => {
  it("catalog_содержит_все_имена_из_таблицы", () => {
    expect([...UI_SHOT_NAMES]).toEqual(EXPECTED);
    expect(UI_SHOTS.map((s) => s.name)).toEqual(EXPECTED);
  });

  it("catalog_имена_уникальны", () => {
    expect(new Set(UI_SHOT_NAMES).size).toBe(UI_SHOT_NAMES.length);
  });

  it("catalog_каждое_имя_проходит_shotFileName", () => {
    for (const name of UI_SHOT_NAMES) {
      expect(shotFileName(name)).toBe(`${name}.png`);
    }
    expect(() => assertCatalog()).not.toThrow();
  });

  it("assertCatalog_пустой_список", () => {
    expect(() => assertCatalog([])).toThrow("пуст");
  });

  it("assertCatalog_дубль_имени", () => {
    const dup: UiShot[] = [UI_SHOTS[0], UI_SHOTS[0]];
    expect(() => assertCatalog(dup)).toThrow("Дубль");
  });

  it("shotFileName_отклоняет_пробел_и_кириллицу", () => {
    expect(() => shotFileName("10 home settings")).toThrow("Некорректное имя");
    expect(() => shotFileName("10-домой")).toThrow("Некорректное имя");
    expect(() => shotFileName("home")).toThrow("Некорректное имя");
  });

  it("catalog_покрывает_light_и_dark", () => {
    const themes = new Set(UI_SHOTS.map((s) => s.theme));
    expect(themes.has("light")).toBe(true);
    expect(themes.has("dark")).toBe(true);
  });

  it("catalog_покрывает_все_фикстуры_html", () => {
    const fixtures = new Set(UI_SHOTS.map((s) => s.fixture));
    for (const f of ["home.html", "animes.html", "anime.html", "other.html", "home-logged-in.html", "home-no-footer.html", "anime-no-header.html", "turbolinks.html"]) {
      expect(fixtures.has(f)).toBe(true);
    }
    for (const f of fixtures) expect(f.endsWith(".html")).toBe(true);
  });

  it("catalog_пути_anime_полные", () => {
    const anime = UI_SHOTS.filter((s) => s.fixture === "anime.html");
    for (const s of anime) {
      expect(s.path).toBe("/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season");
    }
  });
});
