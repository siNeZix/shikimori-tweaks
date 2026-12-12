# Shikimori Tweaks: инструкция агента

## Что это

Userscript-твикер для [shikimori.io](https://shikimori.io/): улучшения интерфейса и UX через Tampermonkey / Violentmonkey.

Сборка: Vite + TypeScript + `vite-plugin-monkey`. Готовый файл: `dist/shikimori-tweaks.user.js`.

Идентификатор в менеджере — пара `@name` + `@namespace`:

- `@name`: `Shikimori Tweaks`
- `@namespace`: `shikimori-tweaks`

После первого релиза их не менять: иначе у людей появится второй скрипт вместо обновления.

## Вдохновение

Можно и нужно опираться на соседний проект `X:\Develop\projects\vvsu-tweaks`.

Брать оттуда:

- раскладку `src/main.ts` → `features/` → `settings/` → `utils/`
- контракт `Feature { id, name, hosts?, run }` и изоляцию ошибок
- `document-start`, `documentRoot()`, ожидание DOM, свои таймеры
- хранилище без `GM_*` (`grant: none`)
- панель настроек, тумблеры, группы UI
- `npm run check`, сверку версии, CI на тег `v*`, публикацию на THUB
- `.gitignore` для `refs/`, локальный `preview.html`

Не копировать домен ВВГУ, хосты `*.vvsu.ru`, cookie `.vvsu.ru`, фичи кабинета/OpenID, автора и URL того репозитория. Переносить только паттерны, адаптируя их к разметке Шикимори.

## С чего начинать

1. Прочитать этот файл и `README.md`.
2. Посмотреть текущий код в `src/`.
3. Перед правкой вёрстки открыть снимки в `refs/`. Если нужной страницы нет — скачать HTML с живого `https://shikimori.io/...` и положить туда же.
4. Если нужна архитектурная опора — открыть соответствующий файл в `vvsu-tweaks`, не весь репозиторий целиком.

Скачанные страницы лежат в `refs/`. Это серверный HTML для разбора вёрстки, не коммитить.

| Файл | URL | `body.id` | Тип страницы |
| --- | --- | --- | --- |
| `refs/home.html` | `https://shikimori.io/` | `dashboards_show` | `home` |
| `refs/animes.html` | `https://shikimori.io/animes` | `animes_collection_index` | `animes` |
| `refs/anime-re-zero-4th-season.html` | `https://shikimori.io/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season` | `animes_show` | `anime` |

Список тех же снимков: `refs/README.txt`. `refs/` в `.gitignore`: в HTML есть CSRF-токены и чужая разметка.

## Карта кода

```
src/main.ts              bootstrap: хост → ожидание body → features
src/features/index.ts    реестр фич, фильтр hosts/pages, изоляция ошибок
src/features/types.ts    контракт Feature
src/settings/store.ts    флаги фич; пока ключей нет
src/utils/host.ts        shikimori.io и локальный preview
src/utils/page.ts        тип страницы по body.id
src/utils/dom.ts         waitForElement, documentRoot, injectStyle
src/utils/storage.ts     cookie shiki_tw_* + localStorage
src/utils/timers.ts      свои setTimeout
src/theme/               слой темы: color/detect/tokens/style/bridge, вход index.ts
preview.html             локальный макет главной (+ переключатель тем)
vite.config.ts           userscript meta, версия из package.json
```

Новая фича:

1. `src/features/<id>.ts`, экспорт `Feature`.
2. Регистрация в `src/features/index.ts`.
3. Если нужен тумблер — ключ в `src/settings/store.ts`. Когда ключи появятся, `SETTING_KEYS` лучше снова сделать `as const`.
4. Тест рядом: `src/features/<id>.test.ts`.
5. При необходимости расширить `detectPage()` новым `body.id`.
6. Стили фичи — через `injectThemedStyle(STYLE_ID, isolationCss("#" + ROOT_ID) + css)` (в `isolationCss` — id корневого элемента `root.id = ROOT_ID`, не STYLE_ID), корень UI — `markThemeRoot`, цвета — только `var(--shiki-tw-*)` с fallback. Одна `markThemeRoot` без `isolationCss` изоляции не даёт.

## Сайт

- Рабочий хост: только `https://shikimori.io/*`. Старые домены в `@match` не добавлять без просьбы.
- Страницы серверные, дальше живут через Turbolinks: `turbolinks:load` / смена `body` без полной перезагрузки скрипта. Фича, которая вешает UI на разметку, должна переживать переход.
- Часть узлов приходит как `.to-process` / `.unprocessed` и дорисовывается скриптами сайта. Вешать хуки и на уже готовый DOM, и на появление узлов.
- Каркас: `header.l-top_menu-v2`, `section.l-page`, `.l-content`. Каталог: `.cc-entries` → `article.c-column.b-catalog_entry`.
- Тема сайта: `html[data-color-mode]`.
- Слой темы (`src/theme/`): токены `--shiki-tw-*` объявлены таблицей `#shiki-tw-tokens` под `html[data-shiki-tw-scheme]`; мост `startThemeBridge()` стартует до фич и держит маркеры `data-shiki-tw-scheme/custom/ready`. Кастомный CSS профиля может сделать страницу тёмной без смены `data-color-mode` — схему определяет слой темы по яркости фона, а не атрибут. Новые фичи со своим UI: `markThemeRoot()` на корень, `injectThemedStyle(STYLE_ID, isolationCss("#" + ROOT_ID) + css)`, цвета только из `var(--shiki-tw-*, fallback)`.
- Пользователь в `body[data-user]` — JSON. Гостевые снимки с `"id":null` не считать единственным состоянием.

## Жёсткие правила

- Менять только то, о чём просили. Не раздувать зависимости и абстракции.
- Версия одна: `package.json`. Сборка подставляет её в `@version`. Не править версию руками в `dist/`.
- `@grant none`, пока хватает DOM/cookie/`localStorage`. `GM_*` добавлять только если без них нельзя, и перечислить ровно использованные гранты.
- `@run-at document-start`. На этом этапе `document.head` может быть `null`. Стили и оверлеи — через `documentRoot()`. Не создавать `<head>`/`<body>` вручную.
- `@noframes`, `@match` узкий.
- Ошибка одной фичи не должна ронять остальные и страницу.
- Не логировать cookies, CSRF, `data-user`, токены. `TMH_API_KEY` не печатать, не коммитить, не класть в URL и в чат.
- Скрипт не должен слать данные на сторону и читать чужие секреты.
- Dev-сервер: HTTPS `127.0.0.1:5173`. Не открывать его в сеть без просьбы.
- Не гасить чужие процессы и не занимать порт 5173, если пользователь уже держит `npm run dev`.
- Не отключать пользовательский CSS и не ходить за CSS тем на сторонние хосты: темы профиля остаются как есть, подстраивается только слой твикера.
- Коммитить только по явной просьбе. В индекс не класть `refs/`, `dist/`, `node_modules/`, секреты.

## Проверка

После изменения кода:

```bash
npm run check
```

Это typecheck, тесты, production-сборка и сверка `@version` в `dist/shikimori-tweaks.user.js` с `package.json`.

Для ручной проверки:

1. `npm run dev`
2. Установить `https://127.0.0.1:5173/__vite-plugin-monkey.install.user.js`
3. Открыть живые страницы из `@match` и `preview.html`

Если менялась вёрстка или селекторы — сверить с `refs/` и с живой страницей.

## Релиз и хаб

Публикация — только когда просят. Версия на хабе должна быть выше текущей.

Локально: `node` helper из скилла Tampermonkey, файл `dist/shikimori-tweaks.user.js`.

Если есть git-тег `v*` и workflow — релиз идёт через CI, секрет репозитория `TMH_API_KEY`. Не дублировать ручной POST.

Правила хаба перед записью: `https://thub.szxx.dad/api/v1/agent` и `https://thub.szxx.dad/llms.txt`.

## UI-стенд

Скриншоты UI — только локальный стенд `ui-test/`: `npm run test:ui:install` один раз, `npm run test:ui` полный прогон. Галерея: `ui-test/output/screenshots/index.html`. Документация: `docs/UI_TESTS.md`, скил: `.cursor/skills/shikimori-ui-tests/SKILL.md`.

Жёсткие правила стенда:

- Браузер видит origin `https://shikimori.io`, ответы — только фикстуры `ui-test/fixtures/` через route-замок. Живой сайт и внешняя сеть запрещены: чужие URL — abort.
- Порт стенда `18733` (`UI_TEST_STAND_PORT`). Порт `5173` (`npm run dev`) не трогать и не открывать из спеков: занятый `npm run dev` должен продолжать работать.
- Стенд не зависит от `npm run dev` и не использует `reuseExistingServer`.
- Полный `test:ui` валит прогон при дыре в каталоге кадров (`ui-test/catalog.ts` + `catalog-names.json`).
- Фикстуры — вручную, без CSRF, cookie и чужих данных. Правила: `ui-test/fixtures/README.md`.
