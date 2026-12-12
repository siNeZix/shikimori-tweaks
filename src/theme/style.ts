// Слой темы: вставка стилей, изоляция, force.
import { injectStyle, moveStyleToEnd } from "@/utils/dom";
import { THEME_TOKEN_STYLE_ID } from "./tokens";

export const THEME_ROOT_CLASS = "shiki-tw-root";
export const THEME_FORCE_CLASS = "shiki-tw-force";

const TWEAKS_STYLE_PREFIXES = ["shiki-tw-", "shikimori-tweaks-"] as const;

function isTweaksStyleId(id: string): boolean {
  return TWEAKS_STYLE_PREFIXES.some((prefix) => id.startsWith(prefix));
}

/** Вставить тематический стиль и унести его в конец <head>. */
export function injectThemedStyle(id: string, css: string): HTMLStyleElement {
  const style = injectStyle(css, id);
  moveStyleToEnd(style);
  return style;
}

/** Порядок стилей твикера: сначала токены, затем остальные по id. */
export function restackTweaksStyles(): void {
  const styles = [...document.querySelectorAll("style")].filter((style) =>
    isTweaksStyleId(style.id),
  );
  const tokensStyle = styles.find((style) => style.id === THEME_TOKEN_STYLE_ID);
  if (tokensStyle instanceof HTMLStyleElement) moveStyleToEnd(tokensStyle);

  const rest = styles
    .filter((style) => style.id !== THEME_TOKEN_STYLE_ID)
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const style of rest) {
    if (style instanceof HTMLStyleElement) moveStyleToEnd(style);
  }
}

/** Пометить корневой узел фичи классом изоляции темы. */
export function markThemeRoot(root: HTMLElement): void {
  root.classList.add(THEME_ROOT_CLASS);
}

/** Включить/выключить force-режим темы на <html>. */
export function setThemeForce(enabled: boolean): void {
  document.documentElement.classList.toggle(THEME_FORCE_CLASS, enabled);
}

/** CSS изоляции корня фичи: сброс наследования, токены, force-блок. */
export function isolationCss(rootSelector: string): string {
  return `
${rootSelector} {
  box-sizing: border-box;
  font-family: var(--shiki-tw-font, "Helvetica Neue", Arial, Verdana, sans-serif);
  color: var(--shiki-tw-text, #112233);
  letter-spacing: normal;
  text-transform: none;
  text-shadow: none;
  filter: none;
  line-height: normal;
}

${rootSelector} * {
  box-sizing: border-box;
}

${rootSelector} button,
${rootSelector} input,
${rootSelector} a {
  appearance: none;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  text-shadow: none;
}

html.${THEME_FORCE_CLASS} ${rootSelector},
html.${THEME_FORCE_CLASS} ${rootSelector} input {
  color: var(--shiki-tw-text, #112233) !important;
  background: var(--shiki-tw-bg, #ffffff) !important;
  border-color: var(--shiki-tw-border, #d8dde4) !important;
  font-family: var(--shiki-tw-font, "Helvetica Neue", Arial, Verdana, sans-serif) !important;
}

html.${THEME_FORCE_CLASS} ${rootSelector} * {
  color: var(--shiki-tw-text, #112233) !important;
  font-family: var(--shiki-tw-font, "Helvetica Neue", Arial, Verdana, sans-serif) !important;
}

html.${THEME_FORCE_CLASS} ${rootSelector} button,
html.${THEME_FORCE_CLASS} ${rootSelector} a {
  color: var(--shiki-tw-text, #112233) !important;
  border-color: var(--shiki-tw-border, #d8dde4) !important;
  font-family: var(--shiki-tw-font, "Helvetica Neue", Arial, Verdana, sans-serif) !important;
}

html.${THEME_FORCE_CLASS} ${rootSelector} .shiki-tw-panel,
html.${THEME_FORCE_CLASS} ${rootSelector} .shiki-tw-head {
  background: var(--shiki-tw-bg, #ffffff) !important;
  border-color: var(--shiki-tw-border, #d8dde4) !important;
}
`;
}
