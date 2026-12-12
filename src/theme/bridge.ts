// Слой темы: маркеры, пересчёт, наблюдатели.
import { clearOwnTimeout, setOwnTimeout } from "@/utils/timers";
import { contrastRatio, parseCssColor } from "./color";
import {
  injectThemedStyle,
  restackTweaksStyles,
  setThemeForce,
} from "./style";
import {
  THEME_TOKEN_STYLE_ID,
  buildAppearanceSnapshot,
  fallbackTokens,
  tokensToCss,
  type AppearanceSnapshot,
} from "./tokens";

type AppearanceListener = (snapshot: AppearanceSnapshot) => void;

const REFRESH_DELAYS_MS = [0, 50, 250, 1000] as const;

let started = false;
let currentSnapshot: AppearanceSnapshot | null = null;
const listeners = new Set<AppearanceListener>();
const timerIds = new Set<number>();
let rootObserver: MutationObserver | null = null;
let headObserver: MutationObserver | null = null;
let turbolinksHandler: (() => void) | null = null;
let readyHandler: (() => void) | null = null;
let bridgeGeneration = 0;

function defaultSnapshot(): AppearanceSnapshot {
  return {
    scheme: "light",
    officialMode: "unknown",
    customCss: "none",
    tokens: fallbackTokens("light"),
    usedFallbackPalette: true,
  };
}

function logThemeError(err: unknown): void {
  console.error("[shikimori-tweaks] theme: failed", err);
}

function snapshotChanged(
  prev: AppearanceSnapshot | null,
  next: AppearanceSnapshot,
): boolean {
  if (!prev) return true;
  if (prev.scheme !== next.scheme) return true;
  if (prev.officialMode !== next.officialMode) return true;
  if (prev.customCss !== next.customCss) return true;
  if (prev.usedFallbackPalette !== next.usedFallbackPalette) return true;
  for (const [name, value] of Object.entries(next.tokens)) {
    if (prev.tokens[name as keyof AppearanceSnapshot["tokens"]] !== value) {
      return true;
    }
  }
  return false;
}

function notifyListeners(snapshot: AppearanceSnapshot): void {
  for (const listener of [...listeners]) {
    try {
      listener(snapshot);
    } catch (err) {
      logThemeError(err);
    }
  }
}

function isOwnStyleNode(node: Node): boolean {
  if (!(node instanceof Element)) return false;
  const id = node.id;
  return id.startsWith("shiki-tw-") || id.startsWith("shikimori-tweaks-");
}

function isForeignStyleNode(node: Node): boolean {
  return (
    node instanceof Element &&
    (node.tagName === "STYLE" ||
      (node.tagName === "LINK" &&
        node.getAttribute("rel") === "stylesheet")) &&
    !isOwnStyleNode(node)
  );
}

function containsForeignStyleNode(node: Node): boolean {
  if (isForeignStyleNode(node)) return true;
  if (!(node instanceof Element)) return false;
  return [...node.querySelectorAll("style, link")].some(isForeignStyleNode);
}

function scheduleDelayedRefreshes(): void {
  const generation = bridgeGeneration;
  for (const delay of [50, 250, 1000]) {
    const id = setOwnTimeout(() => {
      timerIds.delete(id);
      if (generation === bridgeGeneration && started) refreshTheme();
    }, delay);
    timerIds.add(id);
  }
}

function handleRootMutations(records: MutationRecord[]): void {
  for (const record of records) {
    if (
      record.type === "attributes" &&
      record.attributeName === "data-color-mode"
    ) {
      refreshTheme();
      return;
    }
    if (record.type === "childList") {
      const added = [...record.addedNodes];
      const removed = [...record.removedNodes];
      const headAppeared = added.some(
        (node) => node instanceof Element && node.tagName === "HEAD",
      );
      const foreignStyle =
        added.some(containsForeignStyleNode) ||
        removed.some(containsForeignStyleNode) ||
        isForeignStyleNode(record.target);
      if (headAppeared || foreignStyle) {
        restackTweaksStyles();
        refreshTheme();
        scheduleDelayedRefreshes();
        return;
      }
      // <head> может появиться вложенным узлом при subtree-подписке:
      if (document.head && !headObserver) {
        observeHead();
        refreshTheme();
        return;
      }
    }
  }
}

function handleHeadMutations(records: MutationRecord[]): void {
  for (const record of records) {
    if (record.type !== "childList") continue;
    const foreign =
      [...record.addedNodes].some(containsForeignStyleNode) ||
      [...record.removedNodes].some(containsForeignStyleNode) ||
      isForeignStyleNode(record.target);
    if (foreign) {
      refreshTheme();
      scheduleDelayedRefreshes();
      return;
    }
  }
}

function observeHead(): void {
  if (headObserver || !document.head) return;
  headObserver = new MutationObserver(handleHeadMutations);
  headObserver.observe(document.head, { childList: true, subtree: true });
}

function observeRoot(): void {
  if (rootObserver) return;
  rootObserver = new MutationObserver(handleRootMutations);
  rootObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-color-mode"],
    childList: true,
    subtree: true,
  });
}

function bindDocumentEvents(): void {
  const generation = bridgeGeneration;
  turbolinksHandler = (): void => {
    if (generation === bridgeGeneration) refreshTheme();
  };
  readyHandler = (): void => {
    if (generation === bridgeGeneration) refreshTheme();
  };
  document.addEventListener("turbolinks:load", turbolinksHandler);
  if (document.readyState !== "complete") {
    document.addEventListener("DOMContentLoaded", readyHandler, { once: true });
  }
  window.addEventListener("load", readyHandler, { once: true });
}

function unbindDocumentEvents(): void {
  if (turbolinksHandler) {
    document.removeEventListener("turbolinks:load", turbolinksHandler);
  }
  if (readyHandler) {
    document.removeEventListener("DOMContentLoaded", readyHandler);
    window.removeEventListener("load", readyHandler);
  }
  turbolinksHandler = null;
  readyHandler = null;
}

/** Пересчитать маркеры и токены темы по живой странице. */
export function refreshTheme(): AppearanceSnapshot {
  try {
    const snapshot = buildAppearanceSnapshot();
    const html = document.documentElement;
    html.setAttribute("data-shiki-tw-scheme", snapshot.scheme);
    html.setAttribute("data-shiki-tw-custom", snapshot.customCss);
    html.setAttribute("data-shiki-tw-ready", "1");

    injectThemedStyle(THEME_TOKEN_STYLE_ID, tokensToCss(snapshot.tokens));
    restackTweaksStyles();

    const textColor = parseCssColor(snapshot.tokens["--shiki-tw-text"]);
    const bgColor = parseCssColor(snapshot.tokens["--shiki-tw-bg"]);
    const force =
      textColor && bgColor ? contrastRatio(textColor, bgColor) < 4.5 : false;
    setThemeForce(force);

    const changed = snapshotChanged(currentSnapshot, snapshot);
    currentSnapshot = snapshot;
    if (changed && started) notifyListeners(snapshot);
    return snapshot;
  } catch (err) {
    logThemeError(err);
    if (!currentSnapshot) currentSnapshot = defaultSnapshot();
    return currentSnapshot;
  }
}

/** Текущий снимок темы (запасной светлый, если пересчёт ещё не удавался). */
export function getAppearance(): AppearanceSnapshot {
  return currentSnapshot ?? defaultSnapshot();
}

/** Подписаться на смену снимка. Возвращает функцию отписки. */
export function onAppearanceChange(
  listener: AppearanceListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Запустить слой темы один раз: маркеры, токены, подписки, таймеры. */
export function startThemeBridge(): void {
  if (started) return;
  started = true;
  try {
    refreshTheme();
  } catch (err) {
    logThemeError(err);
  }
  try {
    bindDocumentEvents();
    observeRoot();
    observeHead();
    const fonts = (
      document as Document & {
        fonts?: { ready?: Promise<unknown> };
      }
    ).fonts;
    const generation = bridgeGeneration;
    fonts?.ready?.then(() => {
      if (generation === bridgeGeneration && started) refreshTheme();
    });
    for (const delay of REFRESH_DELAYS_MS) {
      const id = setOwnTimeout(() => {
        timerIds.delete(id);
        refreshTheme();
      }, delay);
      timerIds.add(id);
    }
  } catch (err) {
    logThemeError(err);
  }
}

/** Снять подписки и таймеры. Только для тестов. */
export function stopThemeBridgeForTests(): void {
  bridgeGeneration++;
  unbindDocumentEvents();
  rootObserver?.disconnect();
  rootObserver = null;
  headObserver?.disconnect();
  headObserver = null;
  for (const id of [...timerIds]) clearOwnTimeout(id);
  timerIds.clear();
  listeners.clear();
  started = false;
  currentSnapshot = null;
}
