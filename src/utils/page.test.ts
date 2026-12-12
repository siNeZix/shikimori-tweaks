import { describe, expect, it } from "vitest";
import { detectPage } from "./page";
import { useCleanDom } from "@/test/helpers";

useCleanDom();

describe("detectPage", () => {
  it("распознаёт главную, каталог и карточку аниме", () => {
    document.body.id = "dashboards_show";
    expect(detectPage()).toBe("home");

    document.body.id = "animes_collection_index";
    expect(detectPage()).toBe("animes");

    document.body.id = "animes_show";
    expect(detectPage()).toBe("anime");
  });

  it("неизвестную страницу считает other", () => {
    document.body.id = "topics_index";
    expect(detectPage()).toBe("other");
    expect(detectPage(null)).toBe("other");
  });
});
