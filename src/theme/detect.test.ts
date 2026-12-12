// Тесты детекции схемы и кастомного CSS.
import { describe, expect, it } from "vitest";
import {
  detectColorScheme,
  detectCustomCss,
  readOfficialColorMode,
  readPagePaint,
} from "./detect";
import { useCleanDom } from "@/test/helpers";

useCleanDom();

function setBodyBackground(css: string): void {
  document.body.style.backgroundColor = css;
}

describe("readOfficialColorMode", () => {
  it("readOfficialColorMode_light_dark_unknown", () => {
    document.documentElement.setAttribute("data-color-mode", "light");
    expect(readOfficialColorMode()).toBe("light");
    document.documentElement.setAttribute("data-color-mode", "DARK");
    expect(readOfficialColorMode()).toBe("dark");
    document.documentElement.removeAttribute("data-color-mode");
    expect(readOfficialColorMode()).toBe("unknown");
    document.documentElement.setAttribute("data-color-mode", "sepia");
    expect(readOfficialColorMode()).toBe("unknown");
  });
});

describe("detectCustomCss", () => {
  it("detectCustomCss_нет_признаков_none", () => {
    document.head.innerHTML = "<style>body { color: red; }</style>";
    expect(detectCustomCss()).toBe("none");
  });

  it("detectCustomCss_import_в_style_present", () => {
    document.head.innerHTML =
      '<style>@import url("https://example.invalid/theme.css");</style>';
    expect(detectCustomCss()).toBe("present");
  });

  it("detectCustomCss_user_cover_в_style_present", () => {
    document.head.innerHTML = "<style>:root { --user-cover: url(x); }</style>";
    expect(detectCustomCss()).toBe("present");
    document.head.innerHTML = "";
    document.body.setAttribute("style", "--user-background: none");
    expect(detectCustomCss()).toBe("present");
  });

  it("detectCustomCss_не_считает_обычный_style_твикера", () => {
    document.head.innerHTML =
      '<style id="shikimori-tweaks-settings-style">#shikimori-tweaks-settings { color: #112233; }</style>';
    expect(detectCustomCss()).toBe("none");
  });
});

describe("detectColorScheme", () => {
  it("detectColorScheme_тёмный_фон_без_data_color_mode", () => {
    document.documentElement.removeAttribute("data-color-mode");
    setBodyBackground("rgb(18, 18, 18)");
    expect(detectColorScheme()).toBe("dark");
  });

  it("detectColorScheme_светлый_data_color_mode_и_тёмный_фон_даёт_dark", () => {
    document.documentElement.setAttribute("data-color-mode", "light");
    setBodyBackground("rgb(18, 18, 18)");
    expect(detectColorScheme()).toBe("dark");
  });

  it("detectColorScheme_тёмный_data_color_mode_и_светлый_фон_даёт_light", () => {
    document.documentElement.setAttribute("data-color-mode", "dark");
    setBodyBackground("rgb(243, 243, 245)");
    expect(detectColorScheme()).toBe("light");
  });

  it("detectColorScheme_средняя_яркость_доверяет_официальному_light_не_переключает", () => {
    // L(rgb(170,170,170)) ≈ 0.40 — между 0.35 и 0.45: без hysteresis ушёл бы в dark.
    document.documentElement.setAttribute("data-color-mode", "light");
    setBodyBackground("rgb(170, 170, 170)");
    expect(detectColorScheme()).toBe("light");
  });

  it("detectColorScheme_средняя_яркость_доверяет_официальному_dark_не_переключает", () => {
    // L(rgb(190,190,190)) ≈ 0.52 — между 0.45 и 0.65: без hysteresis ушёл бы в light.
    document.documentElement.setAttribute("data-color-mode", "dark");
    setBodyBackground("rgb(190, 190, 190)");
    expect(detectColorScheme()).toBe("dark");
  });

  it("detectColorScheme_прозрачный_фон_берёт_официальный_dark", () => {
    document.documentElement.setAttribute("data-color-mode", "dark");
    document.body.style.backgroundColor = "transparent";
    document.documentElement.style.backgroundColor = "transparent";
    expect(detectColorScheme()).toBe("dark");
  });

  it("detectColorScheme_без_body_и_без_режима_light", () => {
    document.documentElement.removeAttribute("data-color-mode");
    document.body.remove();
    expect(detectColorScheme()).toBe("light");
    const paint = readPagePaint();
    expect(paint.text).toBeNull();
    expect(paint.background).toBeNull();
    expect(paint.fontFamily).toBe("");
  });
});

describe("readPagePaint", () => {
  it("readPagePaint_берёт_цвет_ссылки_из_футера", () => {
    document.body.innerHTML = `
      <footer class="l-footer">
        <div class="links"><a href="/terms" style="color: rgb(10, 20, 30)">Соглашение</a></div>
        <div class="copyright" style="color: rgb(40, 50, 60)">copy</div>
      </footer>`;
    const paint = readPagePaint();
    expect(paint.link).toEqual({ r: 10, g: 20, b: 30, a: 1 });
    expect(paint.muted).toEqual({ r: 40, g: 50, b: 60, a: 1 });
  });

  it("readPagePaint_игнорирует_почти_прозрачный_фон", () => {
    document.body.style.backgroundColor = "rgba(10, 10, 10, 0.1)";
    document.documentElement.style.backgroundColor = "rgba(10, 10, 10, 0.1)";
    const paint = readPagePaint();
    expect(paint.background).toBeNull();
  });
});
