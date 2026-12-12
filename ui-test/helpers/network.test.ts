import { describe, expect, it } from "vitest";
import { isAllowedStandUrl } from "./network";

describe("сетевой замок", () => {
  it("isAllowedStandUrl_shikimori_https", () => {
    expect(isAllowedStandUrl("https://shikimori.io/")).toBe(true);
    expect(isAllowedStandUrl("https://shikimori.io/animes?x=1")).toBe(true);
    expect(isAllowedStandUrl("http://shikimori.io/forum")).toBe(true);
  });

  it("isAllowedStandUrl_чужой_host", () => {
    expect(isAllowedStandUrl("https://cdn.example.org/a.js")).toBe(false);
    expect(isAllowedStandUrl("http://127.0.0.1:18733/")).toBe(false);
    expect(isAllowedStandUrl("https://shikimori.io.evil.example/")).toBe(false);
  });

  it("isAllowedStandUrl_битый_url", () => {
    expect(isAllowedStandUrl("не url")).toBe(false);
    expect(isAllowedStandUrl("")).toBe(false);
    expect(isAllowedStandUrl("://broken")).toBe(false);
  });

  it("isAllowedStandUrl_rutracker", () => {
    expect(isAllowedStandUrl("https://rutracker.org/forum/tracker.php?nm=x")).toBe(false);
  });
});
