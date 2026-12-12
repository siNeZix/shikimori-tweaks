import { describe, expect, it, vi } from "vitest";
import {
  animeSearchName,
  rutrackerSearch,
  rutrackerSearchUrl,
} from "./rutracker-search";
import { useCleanDom } from "@/test/helpers";

useCleanDom();

function mountAnimeHeader(name = "Re:Zero kara Hajimeru Isekai Seikatsu 4th Season"): void {
  document.body.id = "animes_show";
  document.body.innerHTML = `
    <section class="l-page">
      <div>
        <header class="head">
          <h1>
            Re:Zero. Жизнь с нуля в альтернативном мире 4
            <span class="b-separator inline">/</span>
            ${name}
          </h1>
          <div class="b-breadcrumbs">Аниме / Сериалы</div>
        </header>
      </div>
    </section>
  `;
}

describe("rutracker-search", () => {
  it("берёт ромадзи-название после слэша в h1", () => {
    const h1 = document.createElement("h1");
    h1.innerHTML =
      'Re:Zero. Жизнь с нуля 4 <span class="b-separator inline">/</span> Re:Zero kara Hajimeru Isekai Seikatsu 4th Season';
    expect(animeSearchName(h1)).toBe(
      "Re:Zero kara Hajimeru Isekai Seikatsu 4th Season",
    );
  });

  it("кодирует запрос в URL трекера", () => {
    expect(rutrackerSearchUrl("Fate/stay night")).toBe(
      "https://rutracker.org/forum/tracker.php?nm=Fate%2Fstay%20night",
    );
  });

  it("ставит иконку перед хлебными крошками", async () => {
    mountAnimeHeader();
    await rutrackerSearch.run();

    const header = document.querySelector("header.head");
    const icon = header?.querySelector<HTMLImageElement>("[data-shiki-tw-rutracker]");
    const breadcrumbs = header?.querySelector("div.b-breadcrumbs");

    expect(icon).toBeTruthy();
    expect(icon?.height).toBe(16);
    expect(icon?.nextElementSibling).toBe(breadcrumbs);
  });

  it("не дублирует иконку при повторном запуске", async () => {
    mountAnimeHeader();
    await rutrackerSearch.run();
    await rutrackerSearch.run();

    expect(document.querySelectorAll("[data-shiki-tw-rutracker]")).toHaveLength(1);
  });

  it("клик открывает поиск на Rutracker", async () => {
    mountAnimeHeader();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    await rutrackerSearch.run();

    document.querySelector<HTMLImageElement>("[data-shiki-tw-rutracker]")?.click();

    expect(open).toHaveBeenCalledWith(
      "https://rutracker.org/forum/tracker.php?nm=Re%3AZero%20kara%20Hajimeru%20Isekai%20Seikatsu%204th%20Season",
    );
  });

  it("на каталоге иконку не ставит", async () => {
    document.body.id = "animes_collection_index";
    document.body.innerHTML = `
      <section class="l-page">
        <header class="head">
          <h1>Аниме</h1>
        </header>
      </section>
    `;
    await rutrackerSearch.run();

    expect(document.querySelector("[data-shiki-tw-rutracker]")).toBeNull();
  });

  it("выключенная настройка иконку не ставит", async () => {
    localStorage.setItem(
      "shikimori-tweaks.settings",
      JSON.stringify({ "rutracker-search": false }),
    );
    mountAnimeHeader();
    await rutrackerSearch.run();

    expect(document.querySelector("[data-shiki-tw-rutracker]")).toBeNull();
  });

  it("после turbolinks:load монтирует иконку заново", async () => {
    mountAnimeHeader();
    await rutrackerSearch.run();
    expect(document.querySelector("[data-shiki-tw-rutracker]")).toBeTruthy();

    mountAnimeHeader("Mushoku Tensei III");
    expect(document.querySelector("[data-shiki-tw-rutracker]")).toBeNull();

    document.dispatchEvent(new Event("turbolinks:load"));
    await vi.waitFor(() => {
      expect(document.querySelector("[data-shiki-tw-rutracker]")).toBeTruthy();
    });
  });
});
