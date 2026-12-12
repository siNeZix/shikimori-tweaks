import { describe, expect, it, vi } from "vitest";
import { features, runFeatures } from "./index";
import { mockLocation, useCleanDom } from "@/test/helpers";

useCleanDom();

describe("runFeatures", () => {
  it("на shikimori.io не падает, пока фич нет", () => {
    const restore = mockLocation({
      hostname: "shikimori.io",
      origin: "https://shikimori.io",
      pathname: "/",
      search: "",
      href: "https://shikimori.io/",
      protocol: "https:",
    });

    document.body.id = "dashboards_show";
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    runFeatures();

    expect(features).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    restore();
  });
});
