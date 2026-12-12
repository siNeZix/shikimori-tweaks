import { describe, expect, it, vi } from "vitest";
import { features, runFeatures } from "./index";
import { mockLocation, useCleanDom } from "@/test/helpers";

useCleanDom();

describe("runFeatures", () => {
  it("на shikimori.io запускает панель настроек и не падает", () => {
    const restore = mockLocation({
      hostname: "shikimori.io",
      origin: "https://shikimori.io",
      pathname: "/",
      search: "",
      href: "https://shikimori.io/",
      protocol: "https:",
    });

    document.body.id = "dashboards_show";
    document.body.innerHTML = `
      <footer class="l-footer">
        <div class="links"></div>
      </footer>
    `;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    runFeatures();

    expect(features.map((feature) => feature.id)).toEqual([
      "rutracker-search",
      "settings-panel",
    ]);
    expect(error).not.toHaveBeenCalled();
    expect(document.querySelector("[data-shiki-tw-rutracker]")).toBeNull();
    restore();
  });
});
