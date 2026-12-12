---
name: shikimori-ui-tests
description: "Локальный Playwright UI-стенд Shikimori Tweaks: скриншоты панели настроек, иконки Rutracker и страниц на фикстурах без живого сайта. Использовать, когда пользователь упоминает UI-стенд, test:ui, Playwright, скриншоты, галерею, ui-test или визуальную проверку панели настроек в этом репозитории."
---

# Shikimori UI Tests

Локальный стенд: браузер открывает `https://shikimori.io`, но все ответы — фикстуры `ui-test/fixtures/` через route-замок. Живой сайт и внешняя сеть не затрагиваются. Полная документация: `docs/UI_TESTS.md`; карта файлов и сбои: [reference.md](reference.md).

## Команды

- Установка один раз: `npm run test:ui:install`
- Проверка кода: `npm run check`
- Полный прогон (сборка, спеки, галерея, проверка полноты): `npm run test:ui`
- Видимый браузер: `npm run test:ui:headed`
- Быстрый параллельный: `npm run test:ui:parallel`
- Список тестов: `npm run test:ui:list`
- Только пересобирание галереи: `npm run test:ui:gallery`
- Только HTTP-стенд фикстур: `npm run test:ui:stand` (`http://127.0.0.1:18733/`)

Галерея после прогона: `ui-test/output/screenshots/index.html`. Кадры: `ui-test/output/screenshots/desktop/*.png` и `mobile/*.png`.

## Когда запускать

- После изменения вёрстки, стилей или селекторов панели настроек и фичи Rutracker.
- Перед коммитом, если тронуты `src/features/settings-panel.ts`, `src/features/rutracker-search.ts` или их стили.
- Когда пользователь просит показать UI, снять скриншоты или проверить вид.

## Изоляция

- Порт стенда `18733` (`UI_TEST_STAND_PORT`). Порт `5173` (`npm run dev`) стенд не трогает: если dev-сервер занят, он должен продолжить работать.
- `reuseExistingServer` нет: занятый порт — ошибка `Порт стенда занят`, чужой процесс не убивать.
- Чужие URL — abort. Если userscript сам открыл внешний URL успешно — это падение теста, а не норма.
- Фикстуры без CSRF, cookie и чужих данных; правила в `ui-test/fixtures/README.md`.

## Как смотреть галерею

1. Прогнать `npm run test:ui`.
2. Открыть `ui-test/output/screenshots/index.html`.
3. Проверить кадры по каталогу: панель читается, тёмная тема отличается, иконка Rutracker видна и исчезает при выключенном тумблере, мобильные кадры не обрезаны безнадёжно.

## Как добавить кадр фичи

1. При новой разметке — фикстура в `ui-test/fixtures/` и маршрут в `ui-test/stand/routes.ts`.
2. Имя `NN-<slug>` в `UI_SHOTS` (`ui-test/catalog.ts`) и в `ui-test/catalog-names.json`.
3. Spec в `ui-test/tests/`: `openFixture`, действия хелперов, `shot("NN-<slug>")` ровно в одном spec.
4. `npm run check`, `npm run test:ui`, проверить кадр в галерее.

## Чего не делать

- Не открывать живой shikimori.io из спеков и не ходить во внешнюю сеть.
- Не занимать и не убивать порт `5173`; не гасить чужой dev-сервер.
- Не класть в фикстуры CSRF, cookie, токены и данные реальных пользователей.
- Не считать pixel-baseline проверкой: кадры смотрит глаз, не diff.
