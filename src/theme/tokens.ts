// Слой темы: запасные палитры и сборка токенов.
import {
  contrastRatio,
  formatCssColor,
  mixColors,
  parseCssColor,
  type RgbaColor,
} from "./color";
import {
  detectColorScheme,
  detectCustomCss,
  readOfficialColorMode,
  readPagePaint,
  type ColorScheme,
  type CustomCssState,
  type OfficialColorMode,
  type PagePaint,
} from "./detect";

export const THEME_TOKEN_STYLE_ID = "shiki-tw-tokens";

export const THEME_TOKEN_NAMES = [
  "--shiki-tw-bg",
  "--shiki-tw-bg-soft",
  "--shiki-tw-head",
  "--shiki-tw-border",
  "--shiki-tw-text",
  "--shiki-tw-muted",
  "--shiki-tw-link",
  "--shiki-tw-link-hover",
  "--shiki-tw-link-active",
  "--shiki-tw-focus",
  "--shiki-tw-shadow",
  "--shiki-tw-switch",
  "--shiki-tw-switch-on",
  "--shiki-tw-switch-knob",
  "--shiki-tw-font",
  "--shiki-tw-font-alt",
] as const;

export type ThemeTokenName = (typeof THEME_TOKEN_NAMES)[number];

export type ThemeTokens = Record<ThemeTokenName, string>;

export interface AppearanceSnapshot {
  scheme: ColorScheme;
  officialMode: OfficialColorMode;
  customCss: CustomCssState;
  tokens: ThemeTokens;
  usedFallbackPalette: boolean;
}

const FONT_STACK = `"Helvetica Neue", Arial, Verdana, sans-serif`;
const FONT_ALT_STACK = `"Open Sans", "Helvetica Neue", Arial, sans-serif`;

/** Светлая запасная палитра. Не экспортируется: тесты берут `fallbackTokens("light")`. */
const LIGHT_FALLBACK: ThemeTokens = {
  "--shiki-tw-bg": "#ffffff",
  "--shiki-tw-bg-soft": "#f5f7f9",
  "--shiki-tw-head": "#e8ebef",
  "--shiki-tw-border": "#d8dde4",
  "--shiki-tw-text": "#112233",
  "--shiki-tw-muted": "#7b8084",
  "--shiki-tw-link": "#176093",
  "--shiki-tw-link-hover": "#dd5202",
  "--shiki-tw-link-active": "#ff0202",
  "--shiki-tw-focus": "#1d78b7",
  "--shiki-tw-shadow": "0 8px 24px rgba(18, 32, 48, 0.18)",
  "--shiki-tw-switch": "#c5ced6",
  "--shiki-tw-switch-on": "#4b80c0",
  "--shiki-tw-switch-knob": "#ffffff",
  "--shiki-tw-font": FONT_STACK,
  "--shiki-tw-font-alt": FONT_ALT_STACK,
};

const DARK_FALLBACK: ThemeTokens = {
  "--shiki-tw-bg": "#2b3036",
  "--shiki-tw-bg-soft": "#24292e",
  "--shiki-tw-head": "#343b42",
  "--shiki-tw-border": "#3f474f",
  "--shiki-tw-text": "#e6eaee",
  "--shiki-tw-muted": "#9aa3ab",
  "--shiki-tw-link": "#7eb6e0",
  "--shiki-tw-link-hover": "#f0a15a",
  "--shiki-tw-link-active": "#ff8a80",
  "--shiki-tw-focus": "#7eb6e0",
  "--shiki-tw-shadow": "0 10px 28px rgba(0, 0, 0, 0.45)",
  "--shiki-tw-switch": "#4a535c",
  "--shiki-tw-switch-on": "#4b80c0",
  "--shiki-tw-switch-knob": "#ffffff",
  "--shiki-tw-font": FONT_STACK,
  "--shiki-tw-font-alt": FONT_ALT_STACK,
};

/** Запасная палитра схемы (совпадает с прежними цветами панели). */
export function fallbackTokens(scheme: ColorScheme): ThemeTokens {
  return { ...(scheme === "dark" ? DARK_FALLBACK : LIGHT_FALLBACK) };
}

function opaqueOrNull(color: RgbaColor | null): RgbaColor | null {
  return color && color.a >= 1 ? color : null;
}

function asColor(value: string): RgbaColor | null {
  return parseCssColor(value);
}

/** Собрать токены из схемы и снятых цветов страницы. */
export function buildThemeTokens(
  scheme: ColorScheme,
  paint: PagePaint,
): { tokens: ThemeTokens; usedFallbackPalette: boolean } {
  const fallback = fallbackTokens(scheme);
  const tokens: ThemeTokens = { ...fallback };
  // Полупрозрачные снятые цвета контраст не держат: используем только opaque.
  paint = {
    ...paint,
    background: opaqueOrNull(paint.background),
    text: opaqueOrNull(paint.text),
    muted: opaqueOrNull(paint.muted),
    link: opaqueOrNull(paint.link),
  };

  if (paint.background) {
    tokens["--shiki-tw-bg"] = formatCssColor(paint.background);
    if (paint.text) {
      tokens["--shiki-tw-bg-soft"] = formatCssColor(
        mixColors(paint.background, paint.text, 0.88),
      );
      tokens["--shiki-tw-head"] = formatCssColor(
        mixColors(paint.background, paint.text, 0.82),
      );
      tokens["--shiki-tw-border"] = formatCssColor(
        mixColors(paint.background, paint.text, 0.7),
      );
    }
  }

  if (paint.text) {
    tokens["--shiki-tw-text"] = formatCssColor(paint.text);
  }

  const textColor = asColor(tokens["--shiki-tw-text"] as string);
  const bgColor = asColor(tokens["--shiki-tw-bg"] as string);
  const softColor = asColor(tokens["--shiki-tw-bg-soft"] as string);
  const headColor = asColor(tokens["--shiki-tw-head"] as string);
  // Текст рендерится не только на bg: подписи лежат на bg-soft/head.
  if (
    textColor &&
    ((bgColor && contrastRatio(textColor, bgColor) < 4.5) ||
      (softColor && contrastRatio(textColor, softColor) < 4.5) ||
      (headColor && contrastRatio(textColor, headColor) < 4.5))
  ) {
    return { tokens: fallback, usedFallbackPalette: true };
  }

  const panelBg = bgColor ?? asColor(fallback["--shiki-tw-bg"] as string);

  if (panelBg) {
    const surfaces: RgbaColor[] = [panelBg];
    if (softColor) surfaces.push(softColor);
    if (headColor) surfaces.push(headColor);
    const readableOnSurfaces = (color: RgbaColor, min: number): boolean =>
      surfaces.every((surface) => contrastRatio(color, surface) >= min);

    if (paint.muted && readableOnSurfaces(paint.muted, 3)) {
      tokens["--shiki-tw-muted"] = formatCssColor(paint.muted);
    } else if (paint.text) {
      // Производный muted подбираем по всем поверхностям панели.
      let amount = 0.55;
      let derived = mixColors(paint.text, panelBg, amount);
      while (amount < 1 && !readableOnSurfaces(derived, 3)) {
        amount = Math.min(1, amount + 0.05);
        derived = mixColors(paint.text, panelBg, amount);
      }
      tokens["--shiki-tw-muted"] = formatCssColor(derived);
    }

    if (paint.link && readableOnSurfaces(paint.link, 3)) {
      tokens["--shiki-tw-link"] = formatCssColor(paint.link);
    }
  }

  // Fallback-цвета на кастомных поверхностях тоже обязаны читаться.
  const finalSurfaces: RgbaColor[] = [];
  for (const name of ["--shiki-tw-bg", "--shiki-tw-bg-soft", "--shiki-tw-head"] as const) {
    const surface = asColor(tokens[name]);
    if (surface) finalSurfaces.push(surface);
  }
  if (finalSurfaces.length > 0) {
    const readableFinal = (value: string): boolean => {
      const color = asColor(value);
      return color !== null && finalSurfaces.every((surface) => contrastRatio(color, surface) >= 3);
    };
    if (
      !readableFinal(tokens["--shiki-tw-muted"]) ||
      !readableFinal(tokens["--shiki-tw-link"]) ||
      !readableFinal(tokens["--shiki-tw-link-hover"]) ||
      !readableFinal(tokens["--shiki-tw-link-active"])
    ) {
      return { tokens: fallback, usedFallbackPalette: true };
    }
  }

  if (paint.fontFamily) tokens["--shiki-tw-font"] = paint.fontFamily;
  if (paint.fontFamilyAlt) tokens["--shiki-tw-font-alt"] = paint.fontFamilyAlt;

  return { tokens, usedFallbackPalette: false };
}

/** CSS таблицы токенов под селектором `html[data-shiki-tw-scheme]`. */
export function tokensToCss(tokens: ThemeTokens): string {
  const declarations = THEME_TOKEN_NAMES.map(
    (name) => `  ${name}: ${tokens[name]};`,
  ).join("\n");
  return `html[data-shiki-tw-scheme] {\n${declarations}\n}`;
}

/** Снимок внешнего вида страницы: схема, режим, кастомный CSS, токены. */
export function buildAppearanceSnapshot(doc: Document = document): AppearanceSnapshot {
  const scheme = detectColorScheme(doc);
  const officialMode = readOfficialColorMode(doc.documentElement);
  const customCss = detectCustomCss(doc);
  const paint = readPagePaint(doc);
  const { tokens, usedFallbackPalette } = buildThemeTokens(scheme, paint);
  return { scheme, officialMode, customCss, tokens, usedFallbackPalette };
}
