# UI-стенд: скриншоты и лёгкие проверки

## 1. Цель

Локальный Playwright-стенд снимает PNG-кадры UI userscript и делает лёгкие `expect` видимости. Цель — быстро увидеть регрессии вёрстки панели настроек и иконки Rutracker без живого сайта и без Tampermonkey. Стенд не заменяет юнит-тесты `src/` и ручную проверку на живом shikimori.io.

## 2. Установка

```bash
npm ci
npm run test:ui:install
```

`test:ui:install` — это `playwright install chromium`. Нужно один раз на машине; в CI шаг делает `npx playwright install --with-deps chromium`.

## 3. Команды

| Команда | Что делает |
| --- | --- |
| `npm run test:ui` | Полный прогон: сборка userscript, стенд, все спеки, галерея, проверка полноты |
| `npm run test:ui:headed` | То же с видимым браузером |
| `npm run test:ui:parallel` | Полный прогон с `UI_TEST_WORKERS=8` |
| `npm run test:ui:list` | Список тестов без запуска |
| `npm run test:ui:gallery` | Пересобрать `index.html` из уже снятых PNG |
| `npm run test:ui:stand` | Только HTTP-стенд фикстур на `http://127.0.0.1:18733/` |
| `npm run test:ui:install` | Установить Chromium для Playwright |

Полный прогон валит exit code, если в галерее нет хотя бы одного кадра каталога: `run.mjs` после Playwright запускает `assert-gallery.mjs`.

## 4. Изоляция

- Браузер открывает `https://shikimori.io/...`, но все ответы перехватывает route-замок (`ui-test/helpers/network.ts`): известные path отдаются из `ui-test/fixtures/`, неизвестные — 404, favicon — 204.
- Чужие host (CDN, rutracker.org, localhost) — `abort`. Живой HTML трекера в стенде не появляется.
- Userscript инжектится init-скриптом context из свежего `dist/shikimori-tweaks.user.js`. Сборку перед прогоном гарантирует `ui-test/scripts/build-userscript.mjs` (global setup).
- Порт стенда: `18733` по умолчанию (`UI_TEST_STAND_PORT`). Стенд только для health-check и ручного просмотра; спеки ходят через route, не через HTTP-стенд.
- `reuseExistingServer` нет и не будет: занятый порт стенда — ошибка `Порт стенда занят`, чужой процесс не убивается.
- Dev-сервер `https://127.0.0.1:5173` стенд не трогает и не открывает. Во время прогона `npm run dev` продолжает работать.
- Секреты, CSRF и чужие данные в фикстурах запрещены: фикстуры пишутся вручную, `body[data-user]` — только фейковый JSON. Правила: `ui-test/fixtures/README.md`.

## 5. Артефакты и пути

| Путь | Что |
| --- | --- |
| `ui-test/output/screenshots/index.html` | Галерея: таблица всех кадров desktop/mobile |
| `ui-test/output/screenshots/{desktop,mobile}/*.png` | Кадры по проектам |
| `ui-test/output/report/` | HTML-отчёт Playwright |
| `ui-test/output/test-results/` | Артефакты упавших тестов (скриншоты, трейсы) |
| `ui-test/.runtime/stand.pid`, `stand.log` | PID и лог дочернего стенда; удаляются в teardown |

`ui-test/output/` в git не попадает. В CI галерея и отчёт загружаются артефактами workflow `ui.yml`.

## 6. Параллельность и env

- Проекты: `desktop` (1440x900) и `mobile` (Pixel 7). Спеки идут параллельно (`fullyParallel`, `test.describe.configure({ mode: "parallel" })`).
- `UI_TEST_WORKERS` — число воркеров; по умолчанию `max(2, min(8, cores))`, в CI — 2.
- `UI_TEST_STAND_PORT` — порт HTTP-стенда (по умолчанию 18733).
- `UI_TEST_HEADED=1` — видимый браузер (через `test:ui:headed`).
- Каждый тест — свой изолированный BrowserContext: сеть, init-скрипты и storage не текут между тестами.

## 7. Каталог поверхностей

Полный список кадров — `ui-test/catalog.ts` (`UI_SHOTS`), плоский список имён — `ui-test/catalog-names.json`. Имена вида `NN-<slug>`, режим съёмки: кадры панели — viewport, остальные — fullPage.

| name | surface | fixture | path | theme | notes |
| --- | --- | --- | --- | --- | --- |
| `10-home-settings-closed` | page-chrome | `home.html` | `/` | light | главная, кнопка Настройки в подвале |
| `11-home-settings-open` | settings-panel | `home.html` | `/` | light | панель открыта |
| `12-home-settings-search-hit` | settings-panel | `home.html` | `/` | light | поиск `rutracker` |
| `13-home-settings-search-empty` | settings-panel | `home.html` | `/` | light | поиск `нет-такой-функции` |
| `14-home-settings-open-dark` | settings-panel | `home.html` | `/` | dark | панель в тёмной теме |
| `15-home-settings-closed-dark` | page-chrome | `home.html` | `/` | dark | кнопка в тёмном подвале |
| `16-home-logged-in-settings-open` | settings-panel | `home-logged-in.html` | `/logged-in` | light | залогиненный пользователь |
| `17-theme-light-markers` | theme-layer | `home.html` | `/` | light | маркеры и токены светлой темы |
| `18-theme-dark-markers` | theme-layer | `home.html` | `/` | dark | маркеры и токены тёмной темы |
| `19-theme-custom-css-panel` | theme-layer | `home-custom-css.html` | `/custom-css` | dark | панель на кастомном тёмном CSS без смены `data-color-mode` |
| `20-animes-settings-closed` | page-chrome | `animes.html` | `/animes` | light | каталог |
| `21-animes-settings-open` | settings-panel | `animes.html` | `/animes` | light | панель на каталоге |
| `30-anime-rutracker-icon` | rutracker-search | `anime.html` | `/animes/61316-...` | light | иконка у крошек |
| `31-anime-settings-open` | settings-panel | `anime.html` | `/animes/61316-...` | light | панель на странице аниме |
| `32-anime-settings-open-dark` | settings-panel | `anime.html` | `/animes/61316-...` | dark | панель в тёмной теме |
| `33-anime-rutracker-disabled` | rutracker-search | `anime.html` | `/animes/61316-...` | light | тумблер выключен, иконки нет |
| `40-other-settings-closed` | page-chrome | `other.html` | `/forum` | light | чужая страница |
| `41-other-settings-open` | settings-panel | `other.html` | `/forum` | light | панель на other |
| `50-turbolinks-home-to-anime` | turbolinks | `turbolinks.html` | `/turbolinks` | light | переход home → anime без перезагрузки |
| `60-edge-no-footer-settings` | edge | `home-no-footer.html` | `/no-footer` | light | нет `footer.l-footer`, кнопка в body |
| `61-edge-anime-no-header` | edge | `anime-no-header.html` | `/anime-no-header` | light | нет `header.head`, иконки нет |

## 8. Как добавить фичу

1. Если нужна новая разметка — новая фикстура в `ui-test/fixtures/` по правилам `ui-test/fixtures/README.md` и маршрут в `ui-test/stand/routes.ts`.
2. Кадр: имя `NN-<slug>` в `UI_SHOTS` (`ui-test/catalog.ts`) и та же строка в `ui-test/catalog-names.json`.
3. Spec в `ui-test/tests/`: `openFixture`, действия хелперов, `shot("NN-<slug>")` ровно в одном spec.
4. `npm run check`, затем `npm run test:ui`.
5. Открыть галерею и проверить кадр глазами.

## 9. Что стенд не делает

- Не открывает живой shikimori.io и не ходит во внешнюю сеть.
- Не проверяет Tampermonkey UI, установку и обновления скрипта.
- Не сравнивает пиксели с baseline: кадры смотрит человек или агент глазами.
- Не публикует скрипт и не собирает релиз (это `ci.yml` по тегу `v*`).

CI стенда — отдельный `.github/workflows/ui.yml`: push в main/master, PR и ручной запуск. Релизный `ci.yml` не меняется.
