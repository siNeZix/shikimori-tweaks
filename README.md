# Shikimori Tweaks

Userscript с улучшениями интерфейса и UX [shikimori.io](https://shikimori.io/).

Работает через Tampermonkey / Violentmonkey. Сборка — Vite + TypeScript, `grant: none` (без `GM_*`).

## Установка

1. Установите [Tampermonkey](https://www.tampermonkey.net/) или [Violentmonkey](https://violentmonkey.github.io/).
2. Установите скрипт одним из способов:
   - из [Tampermonkey Hub](https://thub.szxx.dad/);
   - локально: `npm run build` → откройте `dist/shikimori-tweaks.user.js` в менеджере скриптов.
3. Откройте [shikimori.io](https://shikimori.io/).

## Разработка

Требования: Node.js 22.12+, npm.

```bash
npm ci
npm run dev        # HTTPS 127.0.0.1:5173, HMR через vite-plugin-monkey
npm run check      # typecheck + test + build + сверка версии в dist
```

### Dev-цикл

1. `npm run dev`
2. Установите userscript, который отдаёт Vite: `https://127.0.0.1:5173/__vite-plugin-monkey.install.user.js`
3. Откройте [shikimori.io](https://shikimori.io/) — entry грузится с localhost по HTTPS (иначе mixed content)

Dev-сервер слушает только localhost. Для проверки с телефона в своей сети: `npm run dev -- --host`.

Локальный макет: `preview.html` (в dev считается `shikimori.io`).

HTML-снимки реальных страниц для отладки держите в `refs/` — каталог в `.gitignore`. Не коммитьте их.

### Скрипты

| Команда | Назначение |
| --- | --- |
| `npm run dev` | Dev-сервер + userscript |
| `npm run build` | typecheck + production-сборка |
| `npm run check` | Всё, что проверяет CI |
| `npm test` | Vitest (happy-dom) |
| `npm run test:watch` | Тесты в watch |
| `npm run typecheck` | `tsc` |
| `npm run preview` | Превью production-сборки |
| `npm run release:patch\|minor\|major` | typecheck + test → bump версии, коммит и тег `vX.Y.Z` |

## UI-стенд

Локальные Playwright-скриншоты UI без живого сайта: `npm run test:ui:install` один раз, затем `npm run test:ui`. Галерея кадров — `ui-test/output/screenshots/index.html`. Команды: `test:ui` (полный прогон, валит при дыре каталога), `test:ui:headed`, `test:ui:parallel`, `test:ui:list`, `test:ui:gallery`, `test:ui:stand`. Детали и каталог поверхностей: [docs/UI_TESTS.md](docs/UI_TESTS.md).

## Архитектура

```
src/
  main.ts              # bootstrap: host check → features
  features/            # одна фича = один файл + Feature { id, hosts?, pages?, run }
  settings/store.ts    # флаги фич
  utils/               # host, page, dom, storage, timers
```

- `run-at: document-start`. На этом этапе `<head>`/`<body>` ещё нет: стили вешаются в `document.head ?? document.documentElement`.
- Фичи изолированы: ошибка одной не роняет остальные.
- Страница определяется по `body.id`: `dashboards_show`, `animes_collection_index`, `animes_show`.
- Match: `https://shikimori.io/*`.

### Новая фича

1. Файл в `src/features/<id>.ts`, экспорт `Feature`.
2. Зарегистрировать в `src/features/index.ts`.
3. Если нужен тумблер — ключ в `SETTING_KEYS` / `SETTING_META` / `DEFAULTS` (`src/settings/store.ts`).
4. Тест рядом: `src/features/<id>.test.ts`.

## Релиз

1. `npm run release:patch` (или `minor` / `major`) — прогонит typecheck и тесты, поднимет версию, создаст коммит и тег.
2. `git push --follow-tags`.
3. CI на теге `v*`: проверит, что тег = `package.json` = `@version` в сборке, создаст GitHub Release с `shikimori-tweaks.user.js` и опубликует сборку в Tampermonkey Hub (секрет `TMH_API_KEY`).

Идентификатор скрипта в менеджерах — пара `@name` + `@namespace`. Не меняйте их: у пользователей появится дубликат вместо обновления.

## CI

GitHub Actions (`.github/workflows/ci.yml`):

1. На каждый push / PR: `npm ci` → typecheck → test → build → сверка версии → артефакт `shikimori-tweaks.user.js`.
2. На тег `v*`: GitHub Release + публикация в Tampermonkey Hub.
