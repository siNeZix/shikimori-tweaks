// Каталог обязательных скриншотов UI-стенда.

export type UiShotSurface =
  | "settings-panel"
  | "rutracker-search"
  | "page-chrome"
  | "turbolinks"
  | "theme-layer"
  | "edge";

export type UiShot = {
  name: string;
  surface: UiShotSurface;
  fixture: string;
  path: string;
  theme: "light" | "dark";
  notes: string;
};

const ANIME_PATH = "/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season";

export const UI_SHOTS: readonly UiShot[] = [
  { name: "10-home-settings-closed", surface: "page-chrome", fixture: "home.html", path: "/", theme: "light", notes: "главная, кнопка Настройки в подвале" },
  { name: "11-home-settings-open", surface: "settings-panel", fixture: "home.html", path: "/", theme: "light", notes: "панель открыта" },
  { name: "12-home-settings-search-hit", surface: "settings-panel", fixture: "home.html", path: "/", theme: "light", notes: "поиск rutracker" },
  { name: "13-home-settings-search-empty", surface: "settings-panel", fixture: "home.html", path: "/", theme: "light", notes: "поиск нет-такой-функции" },
  { name: "14-home-settings-open-dark", surface: "settings-panel", fixture: "home.html", path: "/", theme: "dark", notes: "панель в тёмной теме" },
  { name: "15-home-settings-closed-dark", surface: "page-chrome", fixture: "home.html", path: "/", theme: "dark", notes: "кнопка в тёмном подвале" },
  { name: "16-home-logged-in-settings-open", surface: "settings-panel", fixture: "home-logged-in.html", path: "/logged-in", theme: "light", notes: "гость не единственное состояние" },
  { name: "17-theme-light-markers", surface: "theme-layer", fixture: "home.html", path: "/", theme: "light", notes: "маркеры и токены светлой темы" },
  { name: "18-theme-dark-markers", surface: "theme-layer", fixture: "home.html", path: "/", theme: "dark", notes: "маркеры и токены тёмной темы" },
  { name: "19-theme-custom-css-panel", surface: "theme-layer", fixture: "home-custom-css.html", path: "/custom-css", theme: "dark", notes: "панель на кастомном тёмном CSS без смены data-color-mode" },
  { name: "20-animes-settings-closed", surface: "page-chrome", fixture: "animes.html", path: "/animes", theme: "light", notes: "каталог" },
  { name: "21-animes-settings-open", surface: "settings-panel", fixture: "animes.html", path: "/animes", theme: "light", notes: "панель на каталоге" },
  { name: "30-anime-rutracker-icon", surface: "rutracker-search", fixture: "anime.html", path: ANIME_PATH, theme: "light", notes: "иконка у крошек" },
  { name: "31-anime-settings-open", surface: "settings-panel", fixture: "anime.html", path: ANIME_PATH, theme: "light", notes: "панель на странице аниме" },
  { name: "32-anime-settings-open-dark", surface: "settings-panel", fixture: "anime.html", path: ANIME_PATH, theme: "dark", notes: "панель, тёмная тема" },
  { name: "33-anime-rutracker-disabled", surface: "rutracker-search", fixture: "anime.html", path: ANIME_PATH, theme: "light", notes: "фича выключена, иконки нет" },
  { name: "40-other-settings-closed", surface: "page-chrome", fixture: "other.html", path: "/forum", theme: "light", notes: "тип страницы other" },
  { name: "41-other-settings-open", surface: "settings-panel", fixture: "other.html", path: "/forum", theme: "light", notes: "панель на other" },
  { name: "50-turbolinks-home-to-anime", surface: "turbolinks", fixture: "turbolinks.html", path: "/turbolinks", theme: "light", notes: "после перехода иконка и кнопка на месте" },
  { name: "60-edge-no-footer-settings", surface: "edge", fixture: "home-no-footer.html", path: "/no-footer", theme: "light", notes: "нет footer.l-footer, кнопка в body" },
  { name: "61-edge-anime-no-header", surface: "edge", fixture: "anime-no-header.html", path: "/anime-no-header", theme: "light", notes: "нет header.head, иконки нет, страница жива" },
];

export const UI_SHOT_NAMES: readonly string[] = UI_SHOTS.map((s) => s.name);

const NAME_RE = /^[0-9]{2}-[a-z0-9-]+$/;
const SURFACES: readonly UiShotSurface[] = ["settings-panel", "rutracker-search", "page-chrome", "turbolinks", "theme-layer", "edge"];

export function shotFileName(name: string): string {
  if (!NAME_RE.test(name)) {
    throw new Error("Некорректное имя скриншота");
  }
  return `${name}.png`;
}

export function assertCatalog(shots: readonly UiShot[] = UI_SHOTS): void {
  if (shots.length === 0) {
    throw new Error("Каталог скриншотов пуст");
  }
  const names = new Set<string>();
  const triples = new Set<string>();
  for (const shot of shots) {
    if (!NAME_RE.test(shot.name)) {
      throw new Error("Некорректное имя скриншота");
    }
    if (names.has(shot.name)) {
      throw new Error(`Дубль имени скриншота: ${shot.name}`);
    }
    names.add(shot.name);
    if (!SURFACES.includes(shot.surface)) {
      throw new Error(`Неизвестная поверхность скриншота: ${String(shot.surface)}`);
    }
    if (!shot.fixture.endsWith(".html")) {
      throw new Error(`Фикстура должна быть .html: ${shot.fixture}`);
    }
    const triple = `${shot.fixture}|${shot.theme}|${shot.name}`;
    if (triples.has(triple)) {
      throw new Error(`Дубль кадра каталога: ${triple}`);
    }
    triples.add(triple);
  }
}
