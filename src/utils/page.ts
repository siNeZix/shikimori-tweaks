export type ShikimoriPage = "home" | "animes" | "anime" | "other";

/**
 * Тип страницы по `body.id` из серверной разметки Шикимори.
 * Снимки: refs/home.html, refs/animes.html, refs/anime-re-zero-4th-season.html
 */
export function detectPage(body: HTMLElement | null = document.body): ShikimoriPage {
  if (!body) return "other";

  switch (body.id) {
    case "dashboards_show":
      return "home";
    case "animes_collection_index":
      return "animes";
    case "animes_show":
      return "anime";
    default:
      return "other";
  }
}
