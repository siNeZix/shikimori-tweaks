// Таблица маршрутов UI-стенда: URL-путь -> файл фикстуры.

export type FixtureRoute = {
  path: string;
  file: string;
  contentType: string;
};

const HTML = "text/html; charset=utf-8";
const ANIME_PATH = "/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season";

export const FIXTURE_ROUTES: readonly FixtureRoute[] = [
  { path: "/", file: "home.html", contentType: HTML },
  { path: "/animes", file: "animes.html", contentType: HTML },
  { path: ANIME_PATH, file: "anime.html", contentType: HTML },
  { path: "/forum", file: "other.html", contentType: HTML },
  { path: "/logged-in", file: "home-logged-in.html", contentType: HTML },
  { path: "/custom-css", file: "home-custom-css.html", contentType: HTML },
  { path: "/no-footer", file: "home-no-footer.html", contentType: HTML },
  { path: "/anime-no-header", file: "anime-no-header.html", contentType: HTML },
  { path: "/turbolinks", file: "turbolinks.html", contentType: HTML },
  { path: "/site.css", file: "site.css", contentType: "text/css; charset=utf-8" },
  { path: "/favicon.ico", file: "favicon.ico", contentType: "image/png" },
];

export function normalizeStandPath(urlPath: string): string {
  let p = urlPath.split("?")[0].split("#")[0];
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p === "" ? "/" : p;
}

export function fixtureForPath(urlPath: string): FixtureRoute | null {
  const normalized = normalizeStandPath(urlPath);
  return FIXTURE_ROUTES.find((route) => route.path === normalized) ?? null;
}
