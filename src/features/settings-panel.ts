import type { Feature } from "./types";
import { injectStyle, waitForElement } from "@/utils/dom";
import {
  SETTING_META,
  getSettings,
  getSettingsByGroup,
  setFeatureEnabled,
  type SettingKey,
} from "@/settings/store";
import { version as APP_VERSION } from "../../package.json";

const STYLE_ID = "shikimori-tweaks-settings-style";
const ROOT_ID = "shikimori-tweaks-settings";
const OPEN_CLASS = "is-open";

const ICON_SEARCH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>`;

const ICON_CLOSE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18.3 5.71a1 1 0 0 0-1.41 0L12 10.59 7.11 5.7A1 1 0 0 0 5.7 7.11L10.59 12 5.7 16.89a1 1 0 1 0 1.41 1.41L12 13.41l4.89 4.89a1 1 0 0 0 1.41-1.41L13.41 12l4.89-4.89a1 1 0 0 0 0-1.4z"/></svg>`;

let navigationBound = false;
let mountGeneration = 0;
let openRoot: HTMLElement | null = null;
let setOpenPanel: ((open: boolean) => void) | null = null;

function formatCount(visible: number, total: number, filtered: boolean): string {
  if (filtered) return `${visible}/${total}`;
  const n = total % 100;
  const n1 = total % 10;
  const word =
    n >= 11 && n <= 14
      ? "функций"
      : n1 === 1
        ? "функция"
        : n1 >= 2 && n1 <= 4
          ? "функции"
          : "функций";
  return `${total} ${word}`;
}

function injectSettingsStyles(): void {
  injectStyle(
    `
#${ROOT_ID} {
  --shiki-tw-bg: #ffffff;
  --shiki-tw-bg-soft: #f5f7f9;
  --shiki-tw-head: var(--headline-background-color, #e8ebef);
  --shiki-tw-border: var(--headline-border-color, #d8dde4);
  --shiki-tw-text: var(--headline-color, #123);
  --shiki-tw-muted: #7b8084;
  --shiki-tw-link: var(--link-color, #176093);
  --shiki-tw-link-hover: var(--link-hover-color, #dd5202);
  --shiki-tw-shadow: 0 8px 24px rgba(18, 32, 48, 0.18);
  --shiki-tw-switch: #c5ced6;
  --shiki-tw-row-h: 2.15rem;
  display: inline-block;
  position: relative;
  vertical-align: baseline;
  font-family: var(--font-main, "Helvetica Neue", Arial, Verdana, sans-serif);
  color: var(--shiki-tw-text);
}

html[data-color-mode="dark"] #${ROOT_ID},
html[data-color-mode=dark] #${ROOT_ID} {
  --shiki-tw-bg: #2b3036;
  --shiki-tw-bg-soft: #24292e;
  --shiki-tw-head: #343b42;
  --shiki-tw-border: #3f474f;
  --shiki-tw-text: #e6eaee;
  --shiki-tw-muted: #9aa3ab;
  --shiki-tw-link: #7eb6e0;
  --shiki-tw-link-hover: #f0a15a;
  --shiki-tw-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  --shiki-tw-switch: #4a535c;
}

#${ROOT_ID} * {
  box-sizing: border-box;
}

#${ROOT_ID} .shiki-tw-trigger {
  appearance: none;
  display: inline;
  margin: 0 15px 0 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--shiki-tw-link);
  font: bold 11px "Trebuchet MS", tahoma, arial, verdana;
  line-height: normal;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

#${ROOT_ID} .shiki-tw-trigger:focus-visible,
#${ROOT_ID}.${OPEN_CLASS} .shiki-tw-trigger {
  text-decoration: underline;
  outline: none;
}

@media (hover: hover) {
  #${ROOT_ID} .shiki-tw-trigger:hover {
    color: var(--shiki-tw-link-hover);
    text-decoration: underline;
  }
}

#${ROOT_ID} .shiki-tw-trigger:active {
  color: var(--link-active-color, #ff0202);
}

#${ROOT_ID} .shiki-tw-panel {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  top: auto;
  z-index: 1002;
  display: flex;
  flex-direction: column;
  width: min(20rem, calc(100vw - 24px));
  max-height: min(72vh, 32rem);
  overflow: hidden;
  border: 1px solid var(--shiki-tw-border);
  background: var(--shiki-tw-bg);
  box-shadow: var(--shiki-tw-shadow);
  color: var(--shiki-tw-text);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(4px);
  transition: opacity 0.16s ease, transform 0.16s ease, visibility 0.16s ease;
}

#${ROOT_ID}.${OPEN_CLASS} .shiki-tw-panel {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateX(0);
}

@media (prefers-reduced-motion: reduce) {
  #${ROOT_ID} .shiki-tw-panel,
  #${ROOT_ID} .shiki-tw-switch span,
  #${ROOT_ID} .shiki-tw-switch span::after {
    transition: none !important;
  }
}

#${ROOT_ID} .shiki-tw-head {
  flex-shrink: 0;
  padding: 8px 10px 10px;
  border-bottom: 1px solid var(--shiki-tw-border);
  background: var(--shiki-tw-head);
}

#${ROOT_ID} .shiki-tw-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

#${ROOT_ID} .shiki-tw-title {
  margin: 0;
  font-family: var(--font-alt, "Open Sans", "Helvetica Neue", Arial, sans-serif);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--shiki-tw-text);
}

#${ROOT_ID} .shiki-tw-head-end {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

#${ROOT_ID} .shiki-tw-count {
  font-size: 11px;
  color: var(--shiki-tw-muted);
  white-space: nowrap;
}

#${ROOT_ID} .shiki-tw-close {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--shiki-tw-muted);
  cursor: pointer;
}

#${ROOT_ID} .shiki-tw-close:focus-visible,
#${ROOT_ID} .shiki-tw-close:hover {
  color: var(--shiki-tw-link-hover);
}

#${ROOT_ID} .shiki-tw-search {
  position: relative;
  display: flex;
  align-items: center;
}

#${ROOT_ID} .shiki-tw-search-icon {
  position: absolute;
  left: 8px;
  display: flex;
  color: var(--shiki-tw-muted);
  pointer-events: none;
}

#${ROOT_ID} .shiki-tw-search-input {
  width: 100%;
  margin: 0;
  padding: 6px 8px 6px 28px;
  border: 1px solid #999;
  background: var(--shiki-tw-bg);
  color: var(--shiki-tw-text);
  font: inherit;
  font-size: 13px;
  line-height: 1.3;
  outline: none;
}

html[data-color-mode="dark"] #${ROOT_ID} .shiki-tw-search-input,
html[data-color-mode=dark] #${ROOT_ID} .shiki-tw-search-input {
  border-color: var(--shiki-tw-border);
}

#${ROOT_ID} .shiki-tw-search-input:focus {
  border-color: #1d78b7;
}

#${ROOT_ID} .shiki-tw-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 8px;
}

#${ROOT_ID} .shiki-tw-group {
  margin: 0 0 8px;
}

#${ROOT_ID} .shiki-tw-group[hidden],
#${ROOT_ID} .shiki-tw-item[hidden],
#${ROOT_ID} .shiki-tw-empty[hidden] {
  display: none !important;
}

#${ROOT_ID} .shiki-tw-group-title {
  margin: 0 0 4px;
  padding: 4px 6px;
  font-family: var(--font-alt, "Open Sans", "Helvetica Neue", Arial, sans-serif);
  font-size: 12px;
  font-weight: 600;
  color: var(--shiki-tw-muted);
}

#${ROOT_ID} .shiki-tw-list {
  display: grid;
  gap: 1px;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--shiki-tw-border);
  background: var(--shiki-tw-border);
}

#${ROOT_ID} .shiki-tw-item {
  margin: 0;
  padding: 0;
  background: var(--shiki-tw-bg-soft);
  list-style: none;
}

#${ROOT_ID} .shiki-tw-item-hit {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: var(--shiki-tw-row-h);
  padding: 6px 8px;
  margin: 0;
  cursor: pointer;
}

#${ROOT_ID} .shiki-tw-item-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--shiki-tw-text);
  line-height: 1.25;
}

#${ROOT_ID} .shiki-tw-item-hint {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--shiki-tw-muted);
  line-height: 1.3;
}

#${ROOT_ID} .shiki-tw-switch {
  position: relative;
  width: 36px;
  height: 20px;
  flex-shrink: 0;
}

#${ROOT_ID} .shiki-tw-switch input {
  position: absolute;
  inset: 0;
  z-index: 1;
  opacity: 0;
  margin: 0;
  cursor: pointer;
}

#${ROOT_ID} .shiki-tw-switch span {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 999px;
  background: var(--shiki-tw-switch);
  pointer-events: none;
}

#${ROOT_ID} .shiki-tw-switch span::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.22);
  transition: transform 0.15s ease;
}

#${ROOT_ID} .shiki-tw-switch input:checked + span {
  background: #4b80c0;
}

#${ROOT_ID} .shiki-tw-switch input:checked + span::after {
  transform: translateX(16px);
}

#${ROOT_ID} .shiki-tw-empty {
  margin: 12px 4px;
  font-size: 12px;
  color: var(--shiki-tw-muted);
  text-align: center;
  line-height: 1.4;
}

#${ROOT_ID} .shiki-tw-foot {
  flex-shrink: 0;
  padding: 6px 10px 8px;
  border-top: 1px solid var(--shiki-tw-border);
  background: var(--shiki-tw-bg);
}

#${ROOT_ID} .shiki-tw-version {
  margin: 0;
  font-size: 11px;
  color: var(--shiki-tw-muted);
}

@media (max-width: 767px) {
  #${ROOT_ID} .shiki-tw-panel {
    position: fixed;
    left: 10px;
    right: 10px;
    bottom: 48px;
    width: auto;
    max-height: min(72vh, calc(100dvh - 96px));
  }

  #${ROOT_ID} .shiki-tw-search-input {
    font-size: 16px;
  }
}
`,
    STYLE_ID,
  );
}

function normalizeQuery(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchesQuery(key: SettingKey, query: string): boolean {
  if (!query) return true;
  const meta = SETTING_META[key];
  const haystack = `${meta.label} ${meta.hint} ${key}`.toLowerCase();
  return haystack.includes(query);
}

function buildToggleRow(key: SettingKey, enabled: boolean): HTMLLIElement {
  const meta = SETTING_META[key];
  const li = document.createElement("li");
  li.className = "shiki-tw-item";
  li.dataset.settingKey = key;

  const hit = document.createElement("label");
  hit.className = "shiki-tw-item-hit";

  const text = document.createElement("div");
  text.className = "shiki-tw-item-text";

  const label = document.createElement("span");
  label.className = "shiki-tw-item-label";
  label.textContent = meta.label;

  const hint = document.createElement("span");
  hint.className = "shiki-tw-item-hint";
  hint.textContent = meta.hint;

  text.append(label, hint);

  const sw = document.createElement("span");
  sw.className = "shiki-tw-switch";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = enabled;
  input.setAttribute("aria-label", meta.label);
  input.addEventListener("change", () => {
    setFeatureEnabled(key, input.checked);
  });

  const track = document.createElement("span");
  track.setAttribute("aria-hidden", "true");
  sw.append(input, track);

  hit.append(text, sw);
  li.appendChild(hit);
  return li;
}

function insertRoot(root: HTMLElement): void {
  const footer = document.querySelector("footer.l-footer");
  const links = footer?.querySelector(".links");

  if (links) {
    links.appendChild(root);
    return;
  }

  if (footer) {
    footer.appendChild(root);
    return;
  }

  document.body.appendChild(root);
}

function mountSettingsPanel(): void {
  if (document.getElementById(ROOT_ID)) return;
  if (!document.body) return;

  injectSettingsStyles();

  const root = document.createElement("div");
  root.id = ROOT_ID;

  const panel = document.createElement("div");
  panel.id = `${ROOT_ID}-panel`;
  panel.className = "shiki-tw-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-label", "Настройки Shikimori Tweaks");

  const groups = getSettingsByGroup();
  const settings = getSettings();
  const totalCount = groups.reduce((sum, group) => sum + group.keys.length, 0);

  const head = document.createElement("div");
  head.className = "shiki-tw-head";

  const titleRow = document.createElement("div");
  titleRow.className = "shiki-tw-title-row";

  const title = document.createElement("h2");
  title.className = "shiki-tw-title";
  title.id = `${ROOT_ID}-title`;
  title.textContent = "Shikimori Tweaks";
  panel.setAttribute("aria-labelledby", title.id);

  const count = document.createElement("span");
  count.className = "shiki-tw-count";
  count.textContent = formatCount(totalCount, totalCount, false);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "shiki-tw-close";
  closeBtn.setAttribute("aria-label", "Закрыть настройки");
  closeBtn.title = "Закрыть";
  closeBtn.innerHTML = ICON_CLOSE;

  const headEnd = document.createElement("div");
  headEnd.className = "shiki-tw-head-end";
  headEnd.append(count, closeBtn);
  titleRow.append(title, headEnd);

  const searchWrap = document.createElement("div");
  searchWrap.className = "shiki-tw-search";

  const searchIcon = document.createElement("span");
  searchIcon.className = "shiki-tw-search-icon";
  searchIcon.innerHTML = ICON_SEARCH;

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "shiki-tw-search-input";
  searchInput.placeholder = "Поиск функций…";
  searchInput.setAttribute("aria-label", "Поиск функций");
  searchInput.autocomplete = "off";
  searchInput.spellcheck = false;

  searchWrap.append(searchIcon, searchInput);
  head.append(titleRow, searchWrap);

  const body = document.createElement("div");
  body.className = "shiki-tw-body";

  const groupNodes: Array<{
    root: HTMLElement;
    keys: SettingKey[];
    items: Map<SettingKey, HTMLLIElement>;
  }> = [];

  for (const group of groups) {
    const section = document.createElement("section");
    section.className = "shiki-tw-group";
    section.dataset.group = group.id;

    const groupTitle = document.createElement("h3");
    groupTitle.className = "shiki-tw-group-title";
    groupTitle.textContent = group.label;

    const list = document.createElement("ul");
    list.className = "shiki-tw-list";

    const items = new Map<SettingKey, HTMLLIElement>();
    for (const key of group.keys) {
      const row = buildToggleRow(key, settings[key]);
      items.set(key, row);
      list.appendChild(row);
    }

    section.append(groupTitle, list);
    body.appendChild(section);
    groupNodes.push({ root: section, keys: group.keys, items });
  }

  const empty = document.createElement("p");
  empty.className = "shiki-tw-empty";
  empty.hidden = totalCount > 0;
  empty.textContent = totalCount > 0 ? "Ничего не найдено" : "Пока нет функций";
  body.appendChild(empty);

  const foot = document.createElement("div");
  foot.className = "shiki-tw-foot";

  const version = document.createElement("p");
  version.className = "shiki-tw-version";
  version.textContent = `v${APP_VERSION}`;
  foot.appendChild(version);

  panel.append(head, body, foot);

  const applyFilter = (rawQuery: string) => {
    const query = normalizeQuery(rawQuery);
    let visible = 0;

    for (const group of groupNodes) {
      let groupVisible = 0;
      for (const key of group.keys) {
        const show = matchesQuery(key, query);
        const item = group.items.get(key);
        if (item) item.hidden = !show;
        if (show) groupVisible += 1;
      }
      group.root.hidden = groupVisible === 0;
      visible += groupVisible;
    }

    empty.hidden = totalCount > 0 ? visible > 0 : Boolean(query);
    if (totalCount === 0) {
      empty.hidden = false;
      empty.textContent = query ? "Ничего не найдено" : "Пока нет функций";
    }
    count.textContent = formatCount(visible, totalCount, Boolean(query));
  };

  searchInput.addEventListener("input", () => {
    applyFilter(searchInput.value);
  });

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "shiki-tw-trigger";
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", panel.id);
  trigger.title = "Настройки Shikimori Tweaks";
  trigger.textContent = "Настройки";

  const setOpen = (open: boolean) => {
    root.classList.toggle(OPEN_CLASS, open);
    trigger.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      requestAnimationFrame(() => {
        if (window.matchMedia("(pointer: fine)").matches) {
          searchInput.focus({ preventScroll: true });
        } else {
          closeBtn.focus({ preventScroll: true });
        }
      });
    }
  };

  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    setOpen(!root.classList.contains(OPEN_CLASS));
  });

  closeBtn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    trigger.focus({ preventScroll: true });
  });

  openRoot = root;
  setOpenPanel = setOpen;

  root.append(panel, trigger);
  insertRoot(root);
  console.info("[shikimori-tweaks] settings-panel: mounted");
}

async function ensureMounted(generation: number): Promise<void> {
  if (document.getElementById(ROOT_ID)) return;

  await waitForElement("footer.l-footer", document, 10_000);
  if (generation !== mountGeneration) return;
  if (document.getElementById(ROOT_ID)) return;

  mountSettingsPanel();
}

function bindNavigation(): void {
  if (navigationBound) return;
  navigationBound = true;

  document.addEventListener("turbolinks:load", () => {
    openRoot = null;
    setOpenPanel = null;
    const generation = ++mountGeneration;
    void ensureMounted(generation);
  });

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!openRoot?.classList.contains(OPEN_CLASS)) return;
      const target = event.target;
      if (target instanceof Node && openRoot.contains(target)) return;
      setOpenPanel?.(false);
    },
    true,
  );

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !openRoot?.classList.contains(OPEN_CLASS)) {
      return;
    }
    const trigger = openRoot.querySelector<HTMLElement>(".shiki-tw-trigger");
    const focusInside = openRoot.contains(document.activeElement);
    setOpenPanel?.(false);
    if (focusInside) trigger?.focus({ preventScroll: true });
  });
}

export const settingsPanel: Feature = {
  id: "settings-panel",
  name: "Панель настроек Shikimori Tweaks",
  async run() {
    bindNavigation();
    const generation = ++mountGeneration;
    await ensureMounted(generation);
  },
};
