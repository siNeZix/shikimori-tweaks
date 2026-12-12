// Слой темы: схема, кастомный CSS, съём цветов.
import {
  isOpaqueEnough,
  parseCssColor,
  relativeLuminance,
  type RgbaColor,
} from "./color";

export type ColorScheme = "light" | "dark";
export type OfficialColorMode = ColorScheme | "unknown";
export type CustomCssState = "none" | "present";

export interface PagePaint {
  text: RgbaColor | null;
  background: RgbaColor | null;
  link: RgbaColor | null;
  muted: RgbaColor | null;
  fontFamily: string;
  fontFamilyAlt: string;
}

const EMPTY_PAINT: PagePaint = {
  text: null,
  background: null,
  link: null,
  muted: null,
  fontFamily: "",
  fontFamilyAlt: "",
};

/** Официальный режим сайта из `html[data-color-mode]`. */
export function readOfficialColorMode(
  root: HTMLElement | null = document.documentElement,
): OfficialColorMode {
  const value = root?.getAttribute("data-color-mode")?.trim().toLowerCase();
  if (value === "light" || value === "dark") return value;
  return "unknown";
}

function hasCustomMarkers(text: string): boolean {
  const lowered = text.toLowerCase();
  return (
    (lowered.includes("@import") && lowered.includes("url(")) ||
    lowered.includes("--user-cover") ||
    lowered.includes("--user-background")
  );
}

/** Есть ли признаки кастомного CSS профиля. Удалённые таблицы не читаем. */
export function detectCustomCss(doc: Document = document): CustomCssState {
  for (const style of doc.querySelectorAll("style")) {
    if (hasCustomMarkers(style.textContent ?? "")) return "present";
  }
  const htmlStyle = doc.documentElement?.getAttribute("style") ?? "";
  if (hasCustomMarkers(htmlStyle)) return "present";
  const bodyStyle = doc.body?.getAttribute("style") ?? "";
  if (hasCustomMarkers(bodyStyle)) return "present";
  return "none";
}

function computedColor(el: Element | null, property: string): RgbaColor | null {
  if (!el) return null;
  const view = el.ownerDocument?.defaultView ?? window;
  const style = view.getComputedStyle(el);
  return parseCssColor(style.getPropertyValue(property));
}

/** Снять цвета и шрифты живой страницы. DOM не меняет. */
export function readPagePaint(doc: Document = document): PagePaint {
  const body = doc.body;
  if (!body) return { ...EMPTY_PAINT };
  const html = doc.documentElement;
  const view = doc.defaultView ?? window;

  const bodyStyle = view.getComputedStyle(body);
  const htmlStyle = html ? view.getComputedStyle(html) : null;

  const text =
    parseCssColor(bodyStyle.color) ??
    (htmlStyle ? parseCssColor(htmlStyle.color) : null);

  const bodyBackground = parseCssColor(bodyStyle.backgroundColor);
  const htmlBackground = htmlStyle
    ? parseCssColor(htmlStyle.backgroundColor)
    : null;
  const background =
    bodyBackground && isOpaqueEnough(bodyBackground)
      ? bodyBackground
      : htmlBackground && isOpaqueEnough(htmlBackground)
        ? htmlBackground
        : null;

  const linkEl = doc.querySelector("footer.l-footer .links a");
  const mutedEl = doc.querySelector("footer.l-footer .copyright");
  const link = computedColor(linkEl, "color");
  const muted = computedColor(mutedEl, "color");

  const fontFamily = bodyStyle.fontFamily ?? "";
  const headingEl = doc.querySelector("h1, h2, .l-page header.head");
  const headingFont = headingEl
    ? view.getComputedStyle(headingEl).fontFamily
    : "";
  const fontFamilyAlt = headingFont ? headingFont : fontFamily;

  return { text, background, link, muted, fontFamily, fontFamilyAlt };
}

/** Воспринимаемая схема: яркость фона + расхождение с официальным режимом. */
export function detectColorScheme(doc: Document = document): ColorScheme {
  const official = readOfficialColorMode(doc.documentElement);
  const paint = readPagePaint(doc);
  const background = paint.background;

  if (background) {
    const luminance = relativeLuminance(background);
    // Доверяем официальному режиму внутри средней полосы яркости;
    // расхождение только при явной противоположной яркости фона.
    if (official === "light") return luminance < 0.35 ? "dark" : "light";
    if (official === "dark") return luminance > 0.65 ? "light" : "dark";
    return luminance < 0.45 ? "dark" : "light";
  }

  return official === "dark" ? "dark" : "light";
}
