import { describe, expect, it } from "vitest";
import { defaultCaptureMode } from "./capture";
import { capture } from "./capture";

describe("capture", () => {
  it("defaultCaptureMode_панель_viewport", () => {
    expect(defaultCaptureMode("11-home-settings-open")).toBe("viewport");
    expect(defaultCaptureMode("12-home-settings-search-hit")).toBe("viewport");
    expect(defaultCaptureMode("13-home-settings-search-empty")).toBe("viewport");
    expect(defaultCaptureMode("14-home-settings-open-dark")).toBe("viewport");
    expect(defaultCaptureMode("16-home-logged-in-settings-open")).toBe("viewport");
  });

  it("defaultCaptureMode_закрытая_кнопка_fullPage", () => {
    expect(defaultCaptureMode("10-home-settings-closed")).toBe("fullPage");
    expect(defaultCaptureMode("20-animes-settings-closed")).toBe("fullPage");
    expect(defaultCaptureMode("40-other-settings-closed")).toBe("fullPage");
    expect(defaultCaptureMode("60-edge-no-footer-settings")).toBe("fullPage");
  });

  it("defaultCaptureMode_иконка_rutracker_fullPage", () => {
    expect(defaultCaptureMode("30-anime-rutracker-icon")).toBe("fullPage");
    expect(defaultCaptureMode("33-anime-rutracker-disabled")).toBe("fullPage");
    expect(defaultCaptureMode("50-turbolinks-home-to-anime")).toBe("fullPage");
  });

  it("shotFileName_через_capture_отклоняет_плохое_имя", async () => {
    const fakePage = {
      screenshot: async () => {},
    } as unknown as Parameters<typeof capture>[0];
    await expect(capture(fakePage, "плохое имя", "desktop")).rejects.toThrow("Некорректное имя");
  });
});
