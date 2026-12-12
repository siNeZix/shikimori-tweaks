// Тесты запасных палитр и сборки токенов.
import { describe, expect, it } from "vitest";
import {
  buildAppearanceSnapshot,
  buildThemeTokens,
  fallbackTokens,
  THEME_TOKEN_NAMES,
  tokensToCss,
} from "./tokens";
import { useCleanDom } from "@/test/helpers";
import { contrastRatio, parseCssColor } from "./color";
import type { PagePaint } from "./detect";

useCleanDom();

const EMPTY_PAINT: PagePaint = {
  text: null,
  background: null,
  link: null,
  muted: null,
  fontFamily: "",
  fontFamilyAlt: "",
};

describe("fallbackTokens", () => {
  it("fallbackTokens_светлая_палитра_совпадает_с_панелью", () => {
    const tokens = fallbackTokens("light");
    expect(tokens["--shiki-tw-bg"]).toBe("#ffffff");
    expect(tokens["--shiki-tw-bg-soft"]).toBe("#f5f7f9");
    expect(tokens["--shiki-tw-head"]).toBe("#e8ebef");
    expect(tokens["--shiki-tw-text"]).toBe("#112233");
    expect(tokens["--shiki-tw-link"]).toBe("#176093");
    expect(tokens["--shiki-tw-link-hover"]).toBe("#dd5202");
    expect(tokens["--shiki-tw-switch-on"]).toBe("#4b80c0");
  });

  it("fallbackTokens_тёмная_палитра_совпадает_с_панелью", () => {
    const tokens = fallbackTokens("dark");
    expect(tokens["--shiki-tw-bg"]).toBe("#2b3036");
    expect(tokens["--shiki-tw-bg-soft"]).toBe("#24292e");
    expect(tokens["--shiki-tw-head"]).toBe("#343b42");
    expect(tokens["--shiki-tw-text"]).toBe("#e6eaee");
    expect(tokens["--shiki-tw-link"]).toBe("#7eb6e0");
    expect(tokens["--shiki-tw-link-hover"]).toBe("#f0a15a");
  });
});

describe("buildThemeTokens", () => {
  it("buildThemeTokens_подставляет_снятый_фон_и_текст", () => {
    const { tokens, usedFallbackPalette } = buildThemeTokens("dark", {
      ...EMPTY_PAINT,
      background: { r: 18, g: 18, b: 18, a: 1 },
      text: { r: 238, g: 238, b: 238, a: 1 },
      fontFamily: "Roboto, sans-serif",
    });
    expect(usedFallbackPalette).toBe(false);
    expect(tokens["--shiki-tw-bg"]).toBe("rgb(18, 18, 18)");
    expect(tokens["--shiki-tw-text"]).toBe("rgb(238, 238, 238)");
    expect(tokens["--shiki-tw-font"]).toBe("Roboto, sans-serif");
  });

  it("buildThemeTokens_плохой_контраст_возвращает_запас", () => {
    const { tokens, usedFallbackPalette } = buildThemeTokens("light", {
      ...EMPTY_PAINT,
      background: { r: 240, g: 240, b: 240, a: 1 },
      text: { r: 200, g: 200, b: 200, a: 1 },
    });
    expect(usedFallbackPalette).toBe(true);
    expect(tokens).toEqual(fallbackTokens("light"));
  });

  it("buildThemeTokens_производный_muted_читается_на_bg_soft_head", () => {
    // Самый слабый текст, проходящий 4.5 на белом (gray 118):
    // прежний mix 0.55 давал muted с контрастом ~2 на поверхностях.
    const { tokens } = buildThemeTokens("light", {
      ...EMPTY_PAINT,
      background: { r: 255, g: 255, b: 255, a: 1 },
      text: { r: 118, g: 118, b: 118, a: 1 },
    });
    const muted = parseCssColor(tokens["--shiki-tw-muted"]);
    expect(muted).not.toBeNull();
    for (const name of ["--shiki-tw-bg", "--shiki-tw-bg-soft", "--shiki-tw-head"] as const) {
      const surface = parseCssColor(tokens[name]);
      expect(surface).not.toBeNull();
      expect(contrastRatio(muted!, surface!)).toBeGreaterThanOrEqual(3);
    }
  });

  it("buildThemeTokens_текст_нечитаемый_на_soft_возвращает_запас", () => {
    // Текст проходит 4.5 на bg, но не на производном bg-soft/head.
    const { usedFallbackPalette } = buildThemeTokens("light", {
      ...EMPTY_PAINT,
      background: { r: 255, g: 255, b: 255, a: 1 },
      text: { r: 130, g: 130, b: 130, a: 1 },
    });
    expect(usedFallbackPalette).toBe(true);
  });

  it("buildThemeTokens_fallback_ссылки_нечитаемы_на_сером_возвращает_запас", () => {
    // bg rgb(175) + #112233: текст проходит, fallback link/hover — нет.
    const { usedFallbackPalette, tokens } = buildThemeTokens("light", {
      ...EMPTY_PAINT,
      background: { r: 175, g: 175, b: 175, a: 1 },
      text: { r: 17, g: 34, b: 51, a: 1 },
    });
    expect(usedFallbackPalette).toBe(true);
    expect(tokens["--shiki-tw-bg"]).toBe("#ffffff");
  });

  it("buildThemeTokens_fallback_muted_без_текста_нечитаем_возвращает_запас", () => {
    const { usedFallbackPalette } = buildThemeTokens("light", {
      ...EMPTY_PAINT,
      background: { r: 170, g: 170, b: 170, a: 1 },
      text: null,
    });
    expect(usedFallbackPalette).toBe(true);
  });

  it("buildThemeTokens_полупрозрачный_текст_не_используется", () => {
    const { tokens, usedFallbackPalette } = buildThemeTokens("light", {
      ...EMPTY_PAINT,
      background: { r: 255, g: 255, b: 255, a: 1 },
      text: { r: 0, g: 0, b: 0, a: 0.3 },
    });
    expect(usedFallbackPalette).toBe(false);
    expect(tokens["--shiki-tw-text"]).toBe("#112233");
  });

  it("buildThemeTokens_пустой_paint_оставляет_запас", () => {
    const { tokens, usedFallbackPalette } = buildThemeTokens("dark", EMPTY_PAINT);
    expect(usedFallbackPalette).toBe(false);
    expect(tokens).toEqual(fallbackTokens("dark"));
  });

  it("buildThemeTokens_слабая_ссылка_не_подменяет_link", () => {
    const { tokens } = buildThemeTokens("light", {
      ...EMPTY_PAINT,
      background: { r: 255, g: 255, b: 255, a: 1 },
      text: { r: 17, g: 34, b: 51, a: 1 },
      // почти тот же цвет, что фон: контраст < 3
      link: { r: 250, g: 250, b: 250, a: 1 },
    });
    expect(tokens["--shiki-tw-link"]).toBe(fallbackTokens("light")["--shiki-tw-link"]);
  });
});

describe("tokensToCss", () => {
  it("tokensToCss_содержит_все_имена_токенов", () => {
    const css = tokensToCss(fallbackTokens("light"));
    expect(css).toContain("html[data-shiki-tw-scheme]");
    for (const name of THEME_TOKEN_NAMES) {
      expect(css).toContain(`${name}:`);
    }
  });
});

describe("buildAppearanceSnapshot", () => {
  it("buildAppearanceSnapshot_тёмный_фон_даёт_scheme_dark", () => {
    document.body.style.backgroundColor = "rgb(18, 18, 18)";
    document.body.style.color = "rgb(238, 238, 238)";
    const snapshot = buildAppearanceSnapshot();
    expect(snapshot.scheme).toBe("dark");
    expect(snapshot.tokens["--shiki-tw-bg"]).toContain("18");
  });
});
