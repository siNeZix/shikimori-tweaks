import { describe, expect, it, vi } from "vitest";
import {
  SETTING_KEYS,
  getSettings,
  getSettingsByGroup,
  isFeatureEnabled,
  isToggleableFeature,
  setFeatureEnabled,
} from "./store";
import { mockLocation, useCleanDom } from "@/test/helpers";

useCleanDom();

describe("settings store", () => {
  it("по умолчанию все фичи включены", () => {
    const settings = getSettings();
    for (const key of SETTING_KEYS) {
      expect(settings[key]).toBe(true);
      expect(isFeatureEnabled(key)).toBe(true);
    }
  });

  it("читает сохранённые флаги и игнорирует мусор", () => {
    localStorage.setItem(
      "shikimori-tweaks.settings",
      JSON.stringify({
        "rutracker-search": false,
        unknown: true,
      }),
    );

    const settings = getSettings();
    expect(settings["rutracker-search"]).toBe(false);
  });

  it("при битом JSON возвращает defaults", () => {
    localStorage.setItem("shikimori-tweaks.settings", "{broken");
    expect(getSettings()["rutracker-search"]).toBe(true);
  });

  it("setFeatureEnabled сохраняет и вызывает reload", () => {
    const restore = mockLocation({
      hostname: "localhost",
      protocol: "http:",
      origin: "http://localhost",
    });
    const reload = vi.fn();
    Object.defineProperty(window.location, "reload", {
      configurable: true,
      value: reload,
    });

    setFeatureEnabled("rutracker-search", false);

    expect(
      JSON.parse(localStorage.getItem("shikimori-tweaks.settings")!)[
        "rutracker-search"
      ],
    ).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
    restore();
  });

  it("isToggleableFeature и группы", () => {
    expect(isToggleableFeature("rutracker-search")).toBe(true);
    expect(isToggleableFeature("nope")).toBe(false);

    const groups = getSettingsByGroup();
    expect(groups.map((g) => g.id)).toEqual(["interface"]);
    expect(groups.find((g) => g.id === "interface")?.keys).toEqual([
      "rutracker-search",
    ]);
  });
});
