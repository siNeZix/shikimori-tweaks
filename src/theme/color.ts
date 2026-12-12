// Слой темы: разбор цвета, яркость, контраст.

export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

const SPECIAL_VALUES: Record<string, true> = {
  "": true,
  none: true,
  transparent: true,
  currentcolor: true,
  inherit: true,
  initial: true,
  unset: true,
};

/** CSS-число: без hex/bin/oct, пустого `%`, `Infinity` и прочего, что ест `Number()`. */
const CSS_NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?%?$/;

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function parseCssNumber(token: string): number | null {
  if (!CSS_NUMBER_RE.test(token)) return null;
  // Переполнение экспоненты → ±Infinity: downstream clamp приводит к границе.
  return Number(token.endsWith("%") ? token.slice(0, -1) : token);
}

function parseChannel(token: string): number | null {
  const trimmed = token.trim();
  if (!trimmed) return null;
  const value = parseCssNumber(trimmed);
  if (value === null) return null;
  if (trimmed.endsWith("%")) {
    return clamp(Math.round((value / 100) * 255), 0, 255);
  }
  return clamp(Math.round(value), 0, 255);
}

function parseAlpha(token: string | undefined): number | null {
  if (token === undefined) return 1;
  const trimmed = token.trim();
  if (!trimmed) return null;
  const value = parseCssNumber(trimmed);
  if (value === null) return null;
  return clamp(trimmed.endsWith("%") ? value / 100 : value, 0, 1);
}

function parseHexColor(value: string): RgbaColor | null {
  const match = /^#([0-9a-f]+)$/.exec(value);
  if (!match) return null;
  const hex = match[1] ?? "";
  if (hex.length === 3 || hex.length === 4) {
    const r = parseInt(hex[0] as string, 16) * 17;
    const g = parseInt(hex[1] as string, 16) * 17;
    const b = parseInt(hex[2] as string, 16) * 17;
    const a = hex.length === 4 ? (parseInt(hex[3] as string, 16) * 17) / 255 : 1;
    return { r, g, b, a };
  }
  if (hex.length === 6 || hex.length === 8) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  return null;
}

function parseFunctionalColor(value: string): RgbaColor | null {
  const match = /^rgba?\(([\s\S]*)\)$/i.exec(value);
  if (!match) return null;
  const inner = (match[1] ?? "").trim();
  if (!inner) return null;

  let channelTokens: string[];
  let alphaToken: string | undefined;

  if (inner.includes(",")) {
    const parts = inner.split(",").map((part) => part.trim());
    if (parts.length !== 3 && parts.length !== 4) return null;
    if (parts.some((part) => part === "")) return null;
    channelTokens = parts.slice(0, 3);
    alphaToken = parts[3];
  } else {
    const tokens = inner.replace(/\//g, " / ").split(/\s+/).filter(Boolean);
    const slashIndex = tokens.indexOf("/");
    if (slashIndex >= 0) {
      if (slashIndex !== 3 || tokens.length !== 5) return null;
      channelTokens = tokens.slice(0, 3);
      alphaToken = tokens[4];
    } else {
      if (tokens.length !== 3) return null;
      channelTokens = tokens;
    }
  }

  const r = parseChannel(channelTokens[0] ?? "");
  const g = parseChannel(channelTokens[1] ?? "");
  const b = parseChannel(channelTokens[2] ?? "");
  const a = parseAlpha(alphaToken);
  if (r === null || g === null || b === null || a === null) return null;
  return { r, g, b, a };
}

/** Разобрать CSS-цвет из computed style. Битый ввод → null. */
export function parseCssColor(input: string): RgbaColor | null {
  if (typeof input !== "string") return null;
  const value = input.trim().toLowerCase();
  if (SPECIAL_VALUES[value]) return null;
  if (value.startsWith("#")) return parseHexColor(value);
  return parseFunctionalColor(value);
}

function linearize(channel: number): number {
  const c = clamp(Number.isFinite(channel) ? channel : 0, 0, 255) / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Относительная яркость sRGB (alpha не учитывается). */
export function relativeLuminance(color: RgbaColor): number {
  return (
    0.2126 * linearize(color.r) +
    0.7152 * linearize(color.g) +
    0.0722 * linearize(color.b)
  );
}

/** Коэффициент контраста WCAG: (max(L)+0.05)/(min(L)+0.05). */
export function contrastRatio(a: RgbaColor, b: RgbaColor): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const max = Math.max(la, lb);
  const min = Math.min(la, lb);
  return (max + 0.05) / (min + 0.05);
}

/** Линейная смесь: amountA — доля первого цвета, зажата в 0…1. */
export function mixColors(a: RgbaColor, b: RgbaColor, amountA: number): RgbaColor {
  const t = clamp(amountA, 0, 1);
  const safe = (v: number): number => (Number.isFinite(v) ? v : 0);
  const mix = (x: number, y: number): number =>
    clamp(Math.round(safe(x) * t + safe(y) * (1 - t)), 0, 255);
  return {
    r: mix(a.r, b.r),
    g: mix(a.g, b.g),
    b: mix(a.b, b.b),
    a: clamp(safe(a.a) * t + safe(b.a) * (1 - t), 0, 1),
  };
}

/** Цвет в CSS-записи: opaque → rgb(), иначе rgba() с альфой до 3 знаков. */
export function formatCssColor(color: RgbaColor): string {
  const safe = (v: number): number => (Number.isFinite(v) ? v : 0);
  const r = clamp(Math.round(safe(color.r)), 0, 255);
  const g = clamp(Math.round(safe(color.g)), 0, 255);
  const b = clamp(Math.round(safe(color.b)), 0, 255);
  const a = clamp(safe(color.a), 0, 1);
  if (a >= 1) return `rgb(${r}, ${g}, ${b})`;
  const alpha = Math.round(a * 1000) / 1000;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Достаточна ли непрозрачность (по умолчанию alpha >= 0.2). */
export function isOpaqueEnough(color: RgbaColor, minAlpha?: number): boolean {
  const alpha = Number.isFinite(color.a) ? color.a : 0;
  const threshold =
    minAlpha !== undefined && Number.isFinite(minAlpha) ? clamp(minAlpha, 0, 1) : 0.2;
  return alpha >= threshold;
}
