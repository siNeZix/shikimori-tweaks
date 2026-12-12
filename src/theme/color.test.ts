// Тесты разбора цвета слоя темы.
import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  formatCssColor,
  isOpaqueEnough,
  mixColors,
  parseCssColor,
  relativeLuminance,
} from "./color";

describe("parseCssColor", () => {
  it("parseCssColor_читает_hex_rgb_и_rgba", () => {
    expect(parseCssColor("#112233")).toEqual({ r: 17, g: 34, b: 51, a: 1 });
    expect(parseCssColor("#123")).toEqual({ r: 17, g: 34, b: 51, a: 1 });
    expect(parseCssColor("rgb(17, 34, 51)")).toEqual({ r: 17, g: 34, b: 51, a: 1 });
    expect(parseCssColor("rgba(17, 34, 51, 0.5)")).toEqual({
      r: 17,
      g: 34,
      b: 51,
      a: 0.5,
    });
    expect(parseCssColor("#11223380")?.a).toBeCloseTo(128 / 255, 5);
    expect(parseCssColor("#1238")?.a).toBeCloseTo(8 / 15, 5);
  });

  it("parseCssColor_читает_проценты_и_пробельный_синтаксис", () => {
    expect(parseCssColor("rgb(100%, 0%, 0%)")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseCssColor("rgb(255 0 0 / 50%)")).toEqual({
      r: 255,
      g: 0,
      b: 0,
      a: 0.5,
    });
    expect(parseCssColor("RGBA(255, 0, 0, 25%)")).toEqual({
      r: 255,
      g: 0,
      b: 0,
      a: 0.25,
    });
  });

  it("parseCssColor_отбрасывает_transparent_none_и_пустую_строку", () => {
    expect(parseCssColor("")).toBeNull();
    expect(parseCssColor("   ")).toBeNull();
    expect(parseCssColor("transparent")).toBeNull();
    expect(parseCssColor("none")).toBeNull();
    expect(parseCssColor("currentColor")).toBeNull();
    expect(parseCssColor("inherit")).toBeNull();
  });

  it("parseCssColor_отбрасывает_битый_hex_и_битый_rgb", () => {
    expect(parseCssColor("#12")).toBeNull();
    expect(parseCssColor("#12345")).toBeNull();
    expect(parseCssColor("#gggggg")).toBeNull();
    expect(parseCssColor("rgb(1, 2)")).toBeNull();
    expect(parseCssColor("rgb(a, b, c)")).toBeNull();
    expect(parseCssColor("rgb(1, 2, 3, 4, 5)")).toBeNull();
    expect(parseCssColor("red")).toBeNull();
  });
});

describe("яркость и контраст", () => {
  it("relativeLuminance_белый_около_1_чёрный_около_0", () => {
    expect(relativeLuminance({ r: 255, g: 255, b: 255, a: 1 })).toBeCloseTo(1, 5);
    expect(relativeLuminance({ r: 0, g: 0, b: 0, a: 1 })).toBeCloseTo(0, 5);
  });

  it("contrastRatio_чёрный_на_белом_не_ниже_21", () => {
    const ratio = contrastRatio(
      { r: 0, g: 0, b: 0, a: 1 },
      { r: 255, g: 255, b: 255, a: 1 },
    );
    expect(ratio).toBeGreaterThanOrEqual(21);
  });

  it("contrastRatio_одинаковые_цвета_равен_1", () => {
    const color = { r: 43, g: 48, b: 54, a: 1 };
    expect(contrastRatio(color, color)).toBeCloseTo(1, 5);
  });
});

describe("смесь и формат", () => {
  it("mixColors_середина_серого", () => {
    const mixed = mixColors(
      { r: 0, g: 0, b: 0, a: 1 },
      { r: 255, g: 255, b: 255, a: 1 },
      0.5,
    );
    expect(mixed).toEqual({ r: 128, g: 128, b: 128, a: 1 });
  });

  it("formatCssColor_opaque_как_rgb", () => {
    expect(formatCssColor({ r: 17, g: 34, b: 51, a: 1 })).toBe("rgb(17, 34, 51)");
    expect(formatCssColor({ r: 17, g: 34, b: 51, a: 0.5 })).toBe(
      "rgba(17, 34, 51, 0.5)",
    );
  });

  it("isOpaqueEnough_альфа_0_19_ложна_0_2_истинна", () => {
    expect(isOpaqueEnough({ r: 0, g: 0, b: 0, a: 0.19 })).toBe(false);
    expect(isOpaqueEnough({ r: 0, g: 0, b: 0, a: 0.2 })).toBe(true);
    expect(isOpaqueEnough({ r: 0, g: 0, b: 0, a: 0.5 }, 0.6)).toBe(false);
  });
});

describe("битый ввод ревью", () => {
  it("parseCssColor_голый_процент_и_hex_числа_отбрасывает", () => {
    expect(parseCssColor("rgb(%, 0, 0)")).toBeNull();
    expect(parseCssColor("rgba(1, 2, 3, %)")).toBeNull();
    expect(parseCssColor("rgb(0x10, 0, 0)")).toBeNull();
    expect(parseCssColor("rgb(0b101, 0, 0)")).toBeNull();
    expect(parseCssColor("rgb(50 %, 0, 0)")).toBeNull();
  });

  it("parseCssColor_null_не_бросает", () => {
    expect(parseCssColor(null as unknown as string)).toBeNull();
    expect(parseCssColor(undefined as unknown as string)).toBeNull();
  });

  it("parseCssColor_exponent_overflow_клампит_к_границе", () => {
    expect(parseCssColor("rgb(1e999, 0, 0)")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseCssColor("rgb(1e308%, 0, 0)")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseCssColor("rgba(0, 0, 0, 1e999%)")).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(mixColors({ r: 10, g: 0, b: 0, a: 1 }, { r: 200, g: 0, b: 0, a: 1 }, Infinity).r).toBe(10);
  });

  it("parseCssColor_newline_внутри_rgb_читается", () => {
    expect(parseCssColor("rgb(255,\n0, 0)")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseCssColor("rgb(255\r\n0 0 / 0.5)")).toEqual({ r: 255, g: 0, b: 0, a: 0.5 });
  });

  it("isOpaqueEnough_неконечная_альфа_или_порог_безопасны", () => {
    expect(isOpaqueEnough({ r: 0, g: 0, b: 0, a: Infinity })).toBe(false);
    expect(isOpaqueEnough({ r: 0, g: 0, b: 0, a: NaN })).toBe(false);
    expect(isOpaqueEnough({ r: 0, g: 0, b: 0, a: 0.5 }, Infinity)).toBe(true);
    expect(isOpaqueEnough({ r: 0, g: 0, b: 0, a: 0.5 }, -Infinity)).toBe(true);
  });

  it("mixColors_formatCssColor_не_плодят_NaN", () => {
    const nan = Number.NaN;
    const mixed = mixColors({ r: nan, g: 0, b: 0, a: nan }, { r: 10, g: 20, b: 30, a: 1 }, nan);
    expect(Number.isFinite(mixed.r)).toBe(true);
    expect(Number.isFinite(mixed.a)).toBe(true);
    expect(formatCssColor({ r: nan, g: 0, b: 0, a: nan })).toBe("rgba(0, 0, 0, 0)");
    const lum = relativeLuminance({ r: 300, g: -10, b: nan, a: 1 });
    expect(lum).toBeGreaterThanOrEqual(0);
    expect(lum).toBeLessThanOrEqual(1);
  });
});
