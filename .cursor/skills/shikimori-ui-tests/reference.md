# Reference: файлы стенда, спеки, сбои

## Файлы стенда

| Путь | Назначение |
| --- | --- |
| `ui-test/playwright.config.ts` | Проекты desktop/mobile, параллель, репортеры, global setup/teardown |
| `ui-test/global-setup.ts` | Сборка userscript, чистка артефактов, подъём стенда, PID в `.runtime/stand.pid` |
| `ui-test/global-teardown.ts` | Остановка только своего дочернего стенда по PID |
| `ui-test/env.ts` | Env стенда: порты, воркеры, пути, каталоги |
| `ui-test/catalog.ts` | `UI_SHOTS`: обязательные кадры (имя, surface, fixture, path, theme) |
| `ui-test/catalog-names.json` | Плоский список имён кадров; должен совпадать с каталогом |
| `ui-test/stand/routes.ts` | Таблица маршрутов path → фикстура |
| `ui-test/stand/server.mjs` | HTTP-стенд фикстур (ручной просмотр, health-check) |
| `ui-test/fixtures/*.html`, `site.css` | Ручные фикстуры страниц; правила — `ui-test/fixtures/README.md` |
| `ui-test/helpers/network.ts` | Route-замок, инъекция userscript, `openFixture` |
| `ui-test/helpers/fixtures.ts` | Фикстура Playwright: изолированный context, `standPage`, `shot`, `networkLog` |
| `ui-test/helpers/settings.ts` | Действия с панелью: открыть/закрыть/поиск/тумблеры |
| `ui-test/helpers/rutracker.ts` | Ожидание иконки, turbolinks-клик |
| `ui-test/helpers/capture.ts` | `settle`, `capture`, выбор viewport/fullPage |
| `ui-test/helpers/storage.ts` | Seed настроек в localStorage/cookie, очистка состояния |
| `ui-test/reporters/gallery.ts` | Репортер галереи: `index.html`, проверка полноты в `onEnd` |
| `ui-test/scripts/build-userscript.mjs` | Гарантия свежего `dist/shikimori-tweaks.user.js` |
| `ui-test/scripts/run.mjs` | Обёртка запуска: `--headed`, `--workers`, post-check галереи |
| `ui-test/scripts/assert-gallery.mjs` | Проверка: каждый кадр есть в desktop и mobile, размер > 1000 байт |
| `ui-test/scripts/rebuild-gallery.mjs` | Пересборка `index.html` без браузера |
| `docs/UI_TESTS.md` | Документация стенда |
| `.github/workflows/ui.yml` | CI: push/PR/manual, артефакты галереи и отчёта |

## Карта спеков

| Spec | Что проверяет |
| --- | --- |
| `ui-test/tests/isolation.spec.ts` | Origin shikimori.io, rutracker.org не грузится, в фикстуре нет csrf, health стенда. Кадров не снимает |
| `ui-test/tests/settings-panel.spec.ts` | Панель: открытие, поиск, счётчик, темы, закрытие крестиком/Escape/кликом, без дублей. Кадры 11–14, 16, 21, 31, 32, 41 |
| `ui-test/tests/rutracker-search.spec.ts` | Иконка, клик без сети (`__uitestOpened`), выключение тумблера. Кадры 30, 33 |
| `ui-test/tests/pages.spec.ts` | Каркас страниц и кнопка в подвале. Кадры 10, 15, 20, 40, edge 60, 61 |
| `ui-test/tests/turbolinks.spec.ts` | Переход home → anime без перезагрузки. Кадр 50 |
| `ui-test/tests/coverage.spec.ts` | Desktop-only обход всех фикстур: панель открывается/закрывается |

## Типичные сбои

| Симптом | Причина и действие |
| --- | --- |
| `Порт стенда занят` | Порт `18733` занят (возможно, висит старый стенд). Найти владельца порта и завершить его или поменять `UI_TEST_STAND_PORT`. Чужой процесс не убивать молча |
| Нет Chromium | Не установлен браузер Playwright. `npm run test:ui:install` |
| Нет dist / stale userscript | Сборка не прошла или dist старее `src/`. `node ui-test/scripts/build-userscript.mjs` или `npm run build`, затем повторить |
| Дыра каталога | `Неполная галерея UI` после прогона: кадра нет в одном из проектов или файл ≤ 1000 байт. Открыть spec кадра, проверить `shot(...)` и ожидание монтирования |
| Внешний abort | В `networkLog` есть abort чужого URL: страница тянет внешнее. Это допустимо, пока успешных внешних fulfill нет; если userscript сам открыл внешний URL — разбираться в spec |
| Кнопка не смонтировалась за 15 с на странице без footer | Панель ждёт `footer.l-footer` до 10 с, хелпер ждёт триггер 15 с. На фикстуре без footer панель монтируется в body; если не смонтировалась — смотреть `ensureMounted` в `src/features/settings-panel.ts` |
| Export package.json без json-атрибута | ESM требует `createRequire` для `package.json`; в spec брать версию через `createRequire(import.meta.url)` |

## Команды Windows

Через npm scripts (кросс-платформенно):

```bat
npm run test:ui
npm run test:ui:headed
npm run test:ui:parallel
npm run test:ui:list
npm run test:ui:gallery
npm run test:ui:stand
```

Напрямую Playwright — с конфигом стенда:

```bat
npx playwright test -c ui-test/playwright.config.ts ui-test/tests/settings-panel.spec.ts
```
