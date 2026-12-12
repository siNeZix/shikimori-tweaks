import { describe, expect, it, vi } from "vitest";
import { detectHost, isShikimoriDomain, isShikimoriHost } from "./host";

describe("detectHost", () => {
  it("распознаёт shikimori.io", () => {
    expect(detectHost("shikimori.io")).toBe("main");
    expect(detectHost("example.com")).toBe("other");
    expect(detectHost("www.shikimori.io")).toBe("other");
  });

  it("в DEV localhost считает main", () => {
    vi.stubEnv("DEV", true);
    expect(detectHost("localhost")).toBe("main");
    expect(detectHost("127.0.0.1")).toBe("main");
    expect(detectHost("[::1]")).toBe("main");
    expect(detectHost("preview.local")).toBe("main");
  });
});

describe("isShikimoriHost", () => {
  it("принимает только shikimori.io", () => {
    expect(isShikimoriDomain("shikimori.io")).toBe(true);
    expect(isShikimoriHost("shikimori.io")).toBe(true);
    expect(isShikimoriHost("evil.com")).toBe(false);
    expect(isShikimoriHost("shikimori.one")).toBe(false);
  });

  it("в DEV принимает локальный preview", () => {
    vi.stubEnv("DEV", true);
    expect(isShikimoriHost("localhost")).toBe(true);
  });
});
