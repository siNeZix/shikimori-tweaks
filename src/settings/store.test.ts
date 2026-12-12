import { describe, expect, it } from "vitest";
import {
  SETTING_KEYS,
  getSettings,
  getSettingsByGroup,
  isToggleableFeature,
} from "./store";
import { useCleanDom } from "@/test/helpers";

useCleanDom();

describe("settings store", () => {
  it("пока без тумблеров", () => {
    expect(SETTING_KEYS).toEqual([]);
    expect(getSettings()).toEqual({});
    expect(isToggleableFeature("nope")).toBe(false);
    expect(getSettingsByGroup()).toEqual([]);
  });
});
