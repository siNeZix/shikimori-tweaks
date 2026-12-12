// Тесты вставки стилей и изоляции.
import { describe, expect, it } from "vitest";
import {
  THEME_FORCE_CLASS,
  THEME_ROOT_CLASS,
  injectThemedStyle,
  isolationCss,
  markThemeRoot,
  restackTweaksStyles,
  setThemeForce,
} from "./style";
import { moveStyleToEnd } from "@/utils/dom";
import { useCleanDom } from "@/test/helpers";

useCleanDom();

describe("moveStyleToEnd", () => {
  it("moveStyleToEnd_переносит_style_в_конец_head", () => {
    document.head.innerHTML = "<style>body{color:red}</style>";
    const style = document.createElement("style");
    style.id = "shiki-tw-test-move";
    style.textContent = ".a{}";
    document.head.prepend(style);

    moveStyleToEnd(style);

    expect(document.head.lastElementChild).toBe(style);
  });

  it("moveStyleToEnd_без_head_остаётся_на_html_и_не_создаёт_head", () => {
    document.head.remove();
    const style = document.createElement("style");
    style.id = "shiki-tw-no-head";
    document.documentElement.appendChild(style);
    document.body?.prepend(style);

    moveStyleToEnd(style);

    expect(document.querySelector("head")).toBeNull();
    expect(style.parentElement).toBe(document.documentElement);
  });
});

describe("isolationCss", () => {
  it("isolationCss_force_не_красит_фон_кнопок_и_ссылок", () => {
    const css = isolationCss("#root");
    const buttonRule =
      css.match(/html\.shiki-tw-force #root button,[^}]+}/)?.[0] ?? "";
    expect(buttonRule).toContain("color:");
    expect(buttonRule).not.toContain("background:");
    expect(css).not.toContain(".shiki-tw-panel");
    expect(css).not.toContain(".shiki-tw-head");
  });

  it("isolationCss_все_var_с_fallback", () => {
    const css = isolationCss("#root");
    const bare = css.match(/var\(--shiki-tw-[a-z0-9-]+\)/g) ?? [];
    expect(bare).toEqual([]);
  });
});

describe("injectThemedStyle", () => {
  it("injectThemedStyle_обновляет_по_id_и_держит_один_узел", () => {
    const first = injectThemedStyle("shiki-tw-test-inject", ".a{}");
    const second = injectThemedStyle("shiki-tw-test-inject", ".b{}");
    expect(second).toBe(first);
    expect(first.textContent).toBe(".b{}");
    expect(document.querySelectorAll("#shiki-tw-test-inject")).toHaveLength(1);
    expect(document.head.lastElementChild).toBe(first);
  });
});

describe("restackTweaksStyles", () => {
  it("restackTweaksStyles_токены_раньше_стилей_фич", () => {
    injectThemedStyle("shikimori-tweaks-settings-style", ".panel{}");
    injectThemedStyle("shiki-tw-tokens", "html{}");
    restackTweaksStyles();
    const ids = [...document.head.querySelectorAll("style")].map((s) => s.id);
    expect(ids.indexOf("shiki-tw-tokens")).toBeLessThan(
      ids.indexOf("shikimori-tweaks-settings-style"),
    );
    expect(ids[ids.length - 1]).toBe("shikimori-tweaks-settings-style");
  });
});

describe("markThemeRoot / setThemeForce", () => {
  it("markThemeRoot_ставит_класс_один_раз", () => {
    const root = document.createElement("div");
    markThemeRoot(root);
    markThemeRoot(root);
    expect(root.classList.contains(THEME_ROOT_CLASS)).toBe(true);
    expect(root.className).toBe(THEME_ROOT_CLASS);
  });

  it("setThemeForce_ставит_и_снимает_класс", () => {
    setThemeForce(true);
    expect(document.documentElement.classList.contains(THEME_FORCE_CLASS)).toBe(
      true,
    );
    setThemeForce(false);
    expect(
      document.documentElement.classList.contains(THEME_FORCE_CLASS),
    ).toBe(false);
  });
});

describe("isolationCss", () => {
  it("isolationCss_содержит_токены_и_блок_force", () => {
    const css = isolationCss("#shikimori-tweaks-settings");
    expect(css).toContain("var(--shiki-tw-font,");
    expect(css).toContain("var(--shiki-tw-text, #112233)");
    expect(css).toContain("html.shiki-tw-force");
    expect(css).toContain("text-transform: none");
    expect(css).not.toMatch(/var\(--shiki-tw-[a-z0-9-]+\)/);
  });
});
