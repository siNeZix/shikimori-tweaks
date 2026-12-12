# TODO: совместимость твикера с кастомным CSS и темами Шикимори

Цель: твикер остаётся читаемым и предсказуемым на штатной светлой/тёмной теме сайта и на кастомном CSS профиля (`@import` тем вроде Material Dark, переменные `--user-*`, правки профиля). Стили твикера не ломают чужой CSS и сами не разваливаются из‑за него. Подробное описание механизма — ниже в этом файле. Для работы читать другие документы не обязательно: всё нужное есть в задачах.

Этапы выполняются строго по порядку. Задачи внутри этапа — тоже по порядку, если в строке «Параллельно» не сказано иное.

## Зачем это нужно

Шикимори даёт в профиле поле своего CSS. Типичная установка:

```css
@import url(https://shiki-theme.web.app/import/main.css);
@import url(https://shiki-theme.web.app/import/theme-material_dark.css);
@media{:root { --user-cover: url(); --user-background: none; }}
.p-profiles .profile-head::before { display: block; background-position: center 50%; }
```

Слои, которые уже есть на странице:

1. Штатная тема сайта: `html[data-color-mode]` (`light` / `dark`) и CSS-переменные вроде `--headline-color`, `--link-color`, `--font-main`.
2. Кастомный CSS пользователя: часто несколько `@import`, свои `:root`-переменные, шрифт, фон, обложка профиля.
3. Наш userscript: `injectStyle` в `documentRoot()`, панель настроек в футере, иконка Rutracker.

Сейчас панель настроек сама выбирает цвета по `html[data-color-mode="dark"]` и частично берёт переменные сайта только в светлом режиме. Этого мало:

- тема Material Dark может сделать страницу тёмной, не меняя `data-color-mode`;
- `@import` приходит позже `document-start`, цвета «доезжают» после первого кадра;
- чужой CSS может перебить `button`, `input`, `a`, `*`, шрифты и `z-index`;
- Turbolinks не перезапускает userscript, а `body` и тема меняются при переходах;
- следующие фичи скопируют тот же hardcoded CSS и сломаются так же.

## Механизм, который нужно построить

Имя механизма в коде и комментариях: **слой темы** (`src/theme/`).

Идея: твикер не парсит и не отключает чужой CSS. Он смотрит на уже вычисленные стили живой страницы, выставляет свои маркеры на `<html>` и красит только свои узлы через стабильный набор токенов `--shiki-tw-*`.

### Маркеры на `<html>`

- `data-shiki-tw-scheme="light"|"dark"` — воспринимаемая схема страницы;
- `data-shiki-tw-custom="none"|"present"` — есть ли признаки кастомного CSS;
- `data-shiki-tw-ready="1"` — первый успешный проход слоя темы.

Чужой код эти атрибуты не использует. Сайт по-прежнему владеет `data-color-mode`.

### Как выбирается схема

Предварительная проверка расхождения применяется первой; внутри средней полосы яркости побеждает официальный режим:

1. Снять `getComputedStyle(document.body)` и `getComputedStyle(document.documentElement)`.
2. Если фон страницы удалось прочитать как непрозрачный цвет и штатный `data-color-mode` известен:
   - режим `light` и яркость фона `< 0.35` → `dark` (явное расхождение, ловится Material Dark при оставленном светлом `data-color-mode`);
   - режим `dark` и яркость фона `> 0.65` → `light`;
   - иначе → официальный режим (`light`/`dark`), даже если яркость между 0.35 и 0.65.
3. Если фон прочитать нельзя (прозрачный, `none`, пусто) или режим неизвестен:
   - яркость фона `< 0.45` → `dark`, иначе → `light` (при известном фоне);
   - `html[data-color-mode="dark"]` → `dark`;
   - иначе → `light`.

Яркость — относительная яркость sRGB из задачи 1.1.

### Как выбираются токены

На `<html>` слой темы пишет CSS-переменные:

| Токен | Смысл |
| --- | --- |
| `--shiki-tw-bg` | фон наших панелей и полей |
| `--shiki-tw-bg-soft` | фон строк списка |
| `--shiki-tw-head` | шапка панели |
| `--shiki-tw-border` | границы |
| `--shiki-tw-text` | основной текст |
| `--shiki-tw-muted` | вторичный текст |
| `--shiki-tw-link` | ссылки и кнопка «Настройки» |
| `--shiki-tw-link-hover` | hover ссылки |
| `--shiki-tw-link-active` | active ссылки |
| `--shiki-tw-focus` | фокус поля поиска |
| `--shiki-tw-shadow` | тень панели |
| `--shiki-tw-switch` | трек выключенного тумблера |
| `--shiki-tw-switch-on` | трек включённого тумблера |
| `--shiki-tw-switch-knob` | кружок тумблера |
| `--shiki-tw-font` | шрифт наших узлов |
| `--shiki-tw-font-alt` | шрифт заголовков наших узлов |

Правило сборки:

1. Взять запасную палитру выбранной схемы (светлая/тёмная палитры совпадают с текущими цветами панели в `src/features/settings-panel.ts`).
2. Попытаться подставить цвета, снятые с живой страницы:
   - текст ← `color` у `body`, иначе у `html`;
   - фон ← `background-color` у `body`, если альфа `>= 0.2`, иначе у `html`;
   - ссылка ← цвет первой `footer.l-footer .links a`, иначе запас;
   - muted ← цвет `footer.l-footer .copyright`, если контраст со всеми поверхностями панели (`bg`/`bg-soft`/`head`) `>= 3`, иначе смесь текста и фона, шаг увеличивают до читаемости на всех поверхностях;
   - шрифт ← `font-family` у `body`, если строка не пустая;
   - hover/active/focus-ссылки и свитч/тень: всегда запас схемы (снятый цвет подменяет только `--shiki-tw-link` при контрасте ≥ 3 на всех поверхностях).
3. Используются только непрозрачные (`alpha >= 1`) снятые цвета. Если контраст текста с любой панельной поверхностью `< 4.5`, отбросить снятые цвета и оставить запасную палитру схемы. Если запасные `muted`/`link`/`hover`/`active` на собранных поверхностях нечитаемы (`< 3`), тоже вернуть полную запасную палитру.
4. Записать токены в `#shiki-tw-tokens`. Фичи больше не объявляют свои hex для фона, текста, границ и ссылок.

Сайтные `--headline-*` и `--link-*` можно читать как подсказку, если computed-цвет узла пустой. Источник правды — computed style живых узлов, потому что кастомный CSS часто переопределяет переменные сайта или рисует цвета без них.

### Признаки кастомного CSS

Не скачивать удалённые таблицы. `grant: none`, лишних запросов нет.

`present`, если верно хотя бы одно:

- в `<style>` есть `@import` и `url(`;
- в `<style>` есть `--user-cover` или `--user-background`;
- у `<html>` или `<body>` есть inline-`style` с `@import` или `--user-`.

Иначе `none`. Маркер нужен для отладки и будущих фич. Схему он не задаёт: схема всегда из яркости и `data-color-mode`.

### Каскад и защита наших узлов

- Стили твикера после появления `<head>` живут в `<head>` и при каждом проходе слоя темы переносятся в конец `<head>`: сначала `#shiki-tw-tokens`, затем стили фич в порядке их `id`.
- Наши селекторы остаются вида `#shikimori-tweaks-settings .shiki-tw-*`.
- Каждый наш корневой узел получает класс `shiki-tw-root`. Изоляция режет наследование чужих `font`, `letter-spacing`, `text-transform`, `text-shadow`, `filter`.
- По умолчанию `!important` не используем.
- Если после прохода контраст текста и фона нашей панели `< 4.5`, слой темы ставит `html` класс `shiki-tw-force`. В этом режиме те же свойства панели дублируются с `!important`. Чужие `!important` на кнопках так перекрываются только у наших узлов.
- Глобальную вёрстку сайта твикер не перекрашивает.

### Когда пересчитывать

Слой темы стартует один раз после появления `<body>` и до `runFeatures()`. Пересчёт:

- сразу;
- `DOMContentLoaded`, `load`;
- `turbolinks:load`;
- смена атрибута `data-color-mode` на `<html>`;
- появление/смена `<style>` и `<link rel="stylesheet">` в `<head>` или в `documentElement`;
- `document.fonts.ready`, если Font Loading API есть;
- таймеры `0`, `50`, `250`, `1000` мс через `setOwnTimeout` — `@import` темы может приехать позже.

Ошибка прохода не роняет фичи: текущие маркеры и токены остаются, в консоль пишется одна строка `[shikimori-tweaks] theme: failed`. Цвета, cookie, CSRF, `data-user` не логировать.

### Что сознательно не делаем

- не выключаем и не редактируем CSS пользователя;
- не ходим на `shiki-theme.web.app` и другие CDN тем;
- не копируем палитру конкретной чужой темы;
- не добавляем `GM_*` и новые npm-зависимости;
- не делаем тумблер слоя темы: он всегда включён;
- не меняем поведение Rutracker, кроме того что новые стили фич после этого плана обязаны идти через слой темы.

## Параллельная работа

У каждой задачи первая строка — «Параллельно». Там написано, с какими задачами её можно делать одновременно (например, отдав субагентам).

Если задачи делаются параллельно:

- каждый исполнитель меняет только файлы из своей строки «Файлы»;
- исполнитель не коммитит и проверяет себя только своей командой «Проверка»;
- если проверка упала из-за чужого файла — подождать минуту и повторить, чужой файл не чинить;
- общая проверка этапа, отметки `[x]` и коммит — когда готовы все задачи этапа.

## Правила

- Вопросы владельцу не задавать. Если план чего-то не описывает — выбрать самый осторожный вариант и записать его одной строкой в «Журнал решений» в конце файла.
- После каждого этапа запустить общую проверку `npm run check` и проверки из строки «Этап готов, когда». Все зелёные → отметить `[x]` и сделать коммит этапа.
- Тестовые серверы и локальные порты слушают только `127.0.0.1`.
- Запрещено:
  - менять `@name`, `@namespace`, `@match`, `@grant`, `@run-at`, `@noframes`;
  - добавлять `GM_*`;
  - скачивать CSS тем, ходить на сторонние хосты из кода твикера, слать данные наружу;
  - отключать, комментировать или переписывать кастомный CSS пользователя и штатные стили Шикимори;
  - перекрашивать глобальные узлы сайта (`body`, `header`, `.l-page`, карточки каталога);
  - писать в `refs/`, `dist/`, `node_modules/`;
  - менять `.env`, секреты, `TMH_API_KEY`;
  - запускать `npm run release:*`, публикацию на THUB, `git push`;
  - поднимать `npm run dev`, если порт `5173` уже занят;
  - логировать cookie, CSRF, `data-user`, токены.
- Новые зависимости добавляются только в этапе 0. В этом плане новых зависимостей нет.
- Публичные функции и типы — точно как в разделе «Код» задачи. Внутренние можно добавлять любые.
- Комментарии и тексты ошибок — на русском, имена в коде — на английском.
- Небезопасные сокращения вроде игнорирования ошибок — только в тестах. В проде слой темы глотает свою ошибку и не мешает фичам, это описано в задаче 5.1.

## Коммиты

- Если до этапа 0 в рабочем дереве есть изменения — сначала коммит `chore: незакоммиченные изменения до плана`.
- Один коммит на этап. Отдельной цели форматирования в проекте нет. Перед коммитом: `npm run check`, затем `git status`.
- В коммит не добавлять: `dist/`, `node_modules/`, `refs/`, `*.log`, секреты, токены, пароли.
- `git add` — явно по файлам. Нельзя: `git push`, `rebase`, `reset --hard`, `--amend`, `--no-verify`, менять `git config`.
- Сообщение коммита: `<тип>(<область>): <что сделано>`, до 72 символов.
  - Типы: `feat`, `fix`, `test`, `build`, `docs`, `chore`.
  - Области: `theme`, `settings`, `preview`, `docs`.
  - В теле коммита — строка `Этап N: <название>`.

## Решения, которые не пересматривать

- Слой темы всегда включён, ключа в `SETTING_KEYS` нет.
- Источник цветов — computed style живой страницы плюс запасные палитры текущей панели. Чужие таблицы стилей не читаем.
- Воспринимаемая схема может не совпадать с `html[data-color-mode]`.
- Токены живут на `html` и в `#shiki-tw-tokens`. Фичи берут только `--shiki-tw-*`.
- `!important` только при классе `html.shiki-tw-force` после провала контраста.
- Не трогать: `@name` / `@namespace` / `@match` / `@grant`; логику поиска Rutracker; хранилище `src/utils/storage.ts`; контракт `Feature`; `package.json` версию; CI.
- Не копировать код, хосты и темы из `vvsu-tweaks`.

---

## Этап 0. Каркас

Цель этапа: заранее создать все новые файлы, чтобы в следующих этапах задачи не мешали друг другу.

- [x] Готово

Решение: в пустых test-файлах этапа 0 стоит `it.todo`, иначе vitest падает без suite и `npm run check` не бывает зелёным.

Параллельно: нет, делать одному.

«Пустой файл» — файл с одной строкой комментария, например `// Слой темы: разбор цвета и контраст.`

Шаги:

1. Создать каталог `src/theme/`.
2. Создать пустые файлы:
   - `src/theme/color.ts` — `// Слой темы: разбор цвета, яркость, контраст.`
   - `src/theme/color.test.ts` — `// Тесты разбора цвета слоя темы.`
   - `src/theme/detect.ts` — `// Слой темы: схема, кастомный CSS, съём цветов.`
   - `src/theme/detect.test.ts` — `// Тесты детекции схемы и кастомного CSS.`
   - `src/theme/tokens.ts` — `// Слой темы: запасные палитры и сборка токенов.`
   - `src/theme/tokens.test.ts` — `// Тесты запасных палитр и сборки токенов.`
   - `src/theme/style.ts` — `// Слой темы: вставка стилей, изоляция, force.`
   - `src/theme/style.test.ts` — `// Тесты вставки стилей и изоляции.`
   - `src/theme/bridge.ts` — `// Слой темы: маркеры, пересчёт, наблюдатели.`
   - `src/theme/bridge.test.ts` — `// Тесты жизненного цикла слоя темы.`
   - `src/theme/index.ts` — `// Публичный вход слоя темы.`
3. Зависимости не добавлять. `package.json`, `vite.config.ts`, `vitest.config.ts` не менять: Vitest уже берёт `src/**/*.test.ts`.
4. `.gitignore` не менять: новых артефактов нет. `docs/` коммитить можно.

Этап готов, когда: `npm run check` зелёная, все файлы из шага 2 существуют.

Коммит: `build(theme): каркас слоя темы`.

---

## Этап 1. Разбор цвета

Одна задача. От неё зависят детекция и токены.

### Задача 1.1. Цвет, яркость, контраст

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `src/theme/color.ts`, `src/theme/color.test.ts`.

Что сделать: дать чистые функции разбора CSS-цвета и проверки контраста, без обращения к DOM кроме входной строки.

Код:

```ts
export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function parseCssColor(input: string): RgbaColor | null;

export function relativeLuminance(color: RgbaColor): number;

export function contrastRatio(a: RgbaColor, b: RgbaColor): number;

export function mixColors(a: RgbaColor, b: RgbaColor, amountA: number): RgbaColor;

export function formatCssColor(color: RgbaColor): string;

export function isOpaqueEnough(color: RgbaColor, minAlpha?: number): boolean;
```

Как работает:

1. `parseCssColor`: обрезать пробелы, регистр не важен. Пустая строка, `none`, `transparent`, `currentcolor`, `inherit`, `initial`, `unset` → `null`.
2. Hex: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`. Иной hex → `null`.
3. `rgb()` / `rgba()`: запятые или пробелы, альфа 0…1 или проценты. Каналы 0…255, проценты каналов тоже допустимы. Битый ввод → `null`.
4. Именованные цвета не поддерживать, кроме уже перечисленных спецзначений. Вычисленный стиль браузера отдаёт `rgb()`/`rgba()`, этого достаточно.
5. `relativeLuminance`: канал `c/255`; если `<= 0.04045`, то `c/12.92`, иначе `((c+0.055)/1.055)^2.4`; яркость `0.2126 R + 0.7152 G + 0.0722 B`. Альфу в яркость не включать.
6. `contrastRatio`: `(max(L)+0.05)/(min(L)+0.05)`.
7. `mixColors`: `amountA` зажать в `0…1`; каждый канал и альфа линейно. Результат округлить до целых каналов, альфу оставить дробной.
8. `formatCssColor`: при `a >= 1` вернуть `rgb(r, g, b)`, иначе `rgba(r, g, b, a)` с альфой до трёх знаков без хвостовых нулей.
9. `isOpaqueEnough`: альфа `>= (minAlpha ?? 0.2)`.
10. DOM не трогать. Исключения наружу не бросать: битый ввод → `null` или безопасный запас, как выше.

Тесты:

- `parseCssColor_читает_hex_rgb_и_rgba`;
- `parseCssColor_читает_проценты_и_пробельный_синтаксис`;
- `parseCssColor_отбрасывает_transparent_none_и_пустую_строку`;
- `parseCssColor_отбрасывает_битый_hex_и_битый_rgb`;
- `relativeLuminance_белый_около_1_чёрный_около_0`;
- `contrastRatio_чёрный_на_белом_не_ниже_21`;
- `contrastRatio_одинаковые_цвета_равен_1`;
- `mixColors_середина_серого`;
- `formatCssColor_opaque_как_rgb`;
- `isOpaqueEnough_альфа_0_19_ложна_0_2_истинна`.

Проверка:
`npm test -- src/theme/color.test.ts`.

Этап 1 готов, когда:

- `npm run check` зелёная;
- все тесты задачи 1.1 зелёные.

Коммит: `feat(theme): разбор цвета и контраст`.

---

## Этап 2. Детекция схемы и кастомного CSS

Одна задача. Использует этап 1. DOM читает, DOM не меняет.

### Задача 2.1. Схема, кастомный CSS, съём цветов

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `src/theme/detect.ts`, `src/theme/detect.test.ts`.

Что сделать: по текущему документу вернуть схему, официальный режим, признак кастомного CSS и снятые цвета страницы.

Код:

```ts
import type { RgbaColor } from "./color";

export type ColorScheme = "light" | "dark";
export type OfficialColorMode = ColorScheme | "unknown";
export type CustomCssState = "none" | "present";

export interface PagePaint {
  text: RgbaColor | null;
  background: RgbaColor | null;
  link: RgbaColor | null;
  muted: RgbaColor | null;
  fontFamily: string;
  fontFamilyAlt: string;
}

export function readOfficialColorMode(
  root?: HTMLElement | null,
): OfficialColorMode;

export function detectCustomCss(doc?: Document): CustomCssState;

export function readPagePaint(doc?: Document): PagePaint;

export function detectColorScheme(doc?: Document): ColorScheme;
```

Как работает:

1. Документ по умолчанию — `document`. Если `document.body` нет, `readPagePaint` возвращает все цвета `null` и пустые шрифты; `detectColorScheme` тогда опирается только на официальный режим и запас `light`.
2. `readOfficialColorMode`: атрибут `data-color-mode` у `document.documentElement`. Значения `light` и `dark` без учёта регистра. Иное или нет атрибута → `unknown`.
3. `detectCustomCss`:
   - обойти `document.querySelectorAll("style")`;
   - текст стиля в нижнем регистре;
   - `present`, если есть `@import` и `url(`, либо `--user-cover`, либо `--user-background`;
   - то же проверить у `document.documentElement.getAttribute("style")` и `document.body?.getAttribute("style")`;
   - удалённые `<link>` не скачивать и по `href` тему не угадывать;
   - иначе `none`.
4. `readPagePaint`:
   - `text` ← `parseCssColor(getComputedStyle(body).color)`, иначе то же у `html`;
   - `background` ← `background-color` у `body`, если `isOpaqueEnough`, иначе то же у `html`, иначе `null`;
   - `link` ← computed `color` у первого `footer.l-footer .links a`, иначе `null`;
   - `muted` ← computed `color` у `footer.l-footer .copyright`, иначе `null`;
   - `fontFamily` ← computed `font-family` у `body`, иначе `""`;
   - `fontFamilyAlt` ← computed `font-family` у первого `h1, h2, .l-page header.head`, иначе `fontFamily`.
5. `detectColorScheme` — ровно алгоритм из раздела «Как выбирается схема». Пороги: схема по фону `0.45`, расхождение light/`dark` `0.35` и `0.65`.
6. Функции не пишут атрибуты, не вставляют стили, не логируют.

Тесты:

- `readOfficialColorMode_light_dark_unknown`;
- `detectCustomCss_нет_признаков_none`;
- `detectCustomCss_import_в_style_present`;
- `detectCustomCss_user_cover_в_style_present`;
- `detectCustomCss_не_считает_обычный_style_твикера`;
- `detectColorScheme_тёмный_фон_без_data_color_mode`;
- `detectColorScheme_светлый_data_color_mode_и_тёмный_фон_даёт_dark`;
- `detectColorScheme_тёмный_data_color_mode_и_светлый_фон_даёт_light`;
- `detectColorScheme_прозрачный_фон_берёт_официальный_dark`;
- `detectColorScheme_без_body_и_без_режима_light`;
- `readPagePaint_берёт_цвет_ссылки_из_футера`;
- `readPagePaint_игнорирует_почти_прозрачный_фон`.

Проверка:
`npm test -- src/theme/detect.test.ts`.

Этап 2 готов, когда:

- `npm run check` зелёная;
- в `detect.ts` нет `fetch`, `XMLHttpRequest`, чтения `cssRules` у чужих таблиц.

Коммит: `feat(theme): детекция схемы и кастомного CSS`.

---

## Этап 3. Токены

Одна задача. Собирает CSS-переменные из схемы и снятых цветов.

### Задача 3.1. Палитры и сборка токенов

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `src/theme/tokens.ts`, `src/theme/tokens.test.ts`.

Что сделать: из снимка страницы получить полный набор `--shiki-tw-*` и CSS-текст таблицы токенов.

Код:

```ts
import type { ColorScheme, CustomCssState, OfficialColorMode, PagePaint } from "./detect";

export const THEME_TOKEN_STYLE_ID = "shiki-tw-tokens";

export const THEME_TOKEN_NAMES = [
  "--shiki-tw-bg",
  "--shiki-tw-bg-soft",
  "--shiki-tw-head",
  "--shiki-tw-border",
  "--shiki-tw-text",
  "--shiki-tw-muted",
  "--shiki-tw-link",
  "--shiki-tw-link-hover",
  "--shiki-tw-link-active",
  "--shiki-tw-focus",
  "--shiki-tw-shadow",
  "--shiki-tw-switch",
  "--shiki-tw-switch-on",
  "--shiki-tw-switch-knob",
  "--shiki-tw-font",
  "--shiki-tw-font-alt",
] as const;

export type ThemeTokenName = (typeof THEME_TOKEN_NAMES)[number];

export type ThemeTokens = Record<ThemeTokenName, string>;

export interface AppearanceSnapshot {
  scheme: ColorScheme;
  officialMode: OfficialColorMode;
  customCss: CustomCssState;
  tokens: ThemeTokens;
  usedFallbackPalette: boolean;
}

export function fallbackTokens(scheme: ColorScheme): ThemeTokens;

export function buildThemeTokens(
  scheme: ColorScheme,
  paint: PagePaint,
): { tokens: ThemeTokens; usedFallbackPalette: boolean };

export function tokensToCss(tokens: ThemeTokens): string;

export function buildAppearanceSnapshot(doc?: Document): AppearanceSnapshot;
```

Как работает:

1. Запасная светлая палитра, как у текущей панели:
   - bg `#ffffff`
   - bg-soft `#f5f7f9`
   - head `#e8ebef`
   - border `#d8dde4`
   - text `#112233`
   - muted `#7b8084`
   - link `#176093`
   - link-hover `#dd5202`
   - link-active `#ff0202`
   - focus `#1d78b7`
   - shadow `0 8px 24px rgba(18, 32, 48, 0.18)`
   - switch `#c5ced6`
   - switch-on `#4b80c0`
   - switch-knob `#ffffff`
   - font `"Helvetica Neue", Arial, Verdana, sans-serif`
   - font-alt `"Open Sans", "Helvetica Neue", Arial, sans-serif`
2. Запасная тёмная палитра, как у текущего dark-блока панели:
   - bg `#2b3036`
   - bg-soft `#24292e`
   - head `#343b42`
   - border `#3f474f`
   - text `#e6eaee`
   - muted `#9aa3ab`
   - link `#7eb6e0`
   - link-hover `#f0a15a`
   - link-active `#ff8a80`
   - focus `#7eb6e0`
   - shadow `0 10px 28px rgba(0, 0, 0, 0.45)`
   - switch `#4a535c`
   - switch-on `#4b80c0`
   - switch-knob `#ffffff`
   - шрифты те же, что в светлой.
3. `buildThemeTokens` начинает с `fallbackTokens(scheme)`.
4. Если `paint.background` есть, записать его в `--shiki-tw-bg`. `--shiki-tw-bg-soft` = смесь 88% фона и 12% текста, если текст есть, иначе запас bg-soft. `--shiki-tw-head` = смесь 82% фона и 18% текста. `--shiki-tw-border` = смесь 70% фона и 30% текста.
5. Если `paint.text` есть, записать в `--shiki-tw-text`.
6. Только непрозрачные (`alpha >= 1`) цвета из paint. Если после шагов 4–5 контраст текста с любой из `bg`/`bg-soft`/`head` `< 4.5`, вернуть целиком запасную палитру схемы и `usedFallbackPalette: true`.
7. Иначе:
   - muted: `paint.muted`, если контраст со всеми поверхностями `>= 3`, иначе смесь текста и фона с шагом 0.05 от 0.55 до читаемости на всех поверхностях;
   - link: `paint.link`, если контраст со всеми поверхностями `>= 3`, иначе запас схемы;
   - hover/active/focus/switch/shadow оставить из запаса схемы, чтобы не гадать палитру чужой темы;
   - font: `paint.fontFamily`, если не пусто; font-alt: `paint.fontFamilyAlt`, если не пусто.
8. `usedFallbackPalette: false`, если шаги 6 и финальная проверка запасных `muted`/`link`/`hover`/`active` (`< 3` на поверхностях → запасная палитра целиком) не сработали.
9. `tokensToCss`: селектор `html[data-shiki-tw-scheme]` и блок всех токенов из `THEME_TOKEN_NAMES`. Значения шрифтов писать как есть, без своих кавычек вокруг уже готовой строки `font-family`.
10. `buildAppearanceSnapshot` вызывает функции этапа 2 и `buildThemeTokens`. DOM не меняет.

Тесты:

- `fallbackTokens_светлая_палитра_совпадает_с_панелью`;
- `fallbackTokens_тёмная_палитра_совпадает_с_панелью`;
- `buildThemeTokens_подставляет_снятый_фон_и_текст`;
- `buildThemeTokens_плохой_контраст_возвращает_запас`;
- `buildThemeTokens_пустой_paint_оставляет_запас`;
- `buildThemeTokens_слабая_ссылка_не_подменяет_link`;
- `tokensToCss_содержит_все_имена_токенов`;
- `buildAppearanceSnapshot_тёмный_фон_даёт_scheme_dark`.

Проверка:
`npm test -- src/theme/tokens.test.ts`.

Этап 3 готов, когда:

- `npm run check` зелёная;
- `THEME_TOKEN_NAMES` покрывает таблицу токенов из описания механизма.

Коммит: `feat(theme): токены оформления твикера`.

---

## Этап 4. Вставка стилей и изоляция

Одна задача. Расширяет вставку CSS, не ломая текущий `injectStyle`.

### Задача 4.1. Тематические стили, порядок в head, изоляция

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `src/theme/style.ts`, `src/theme/style.test.ts`, `src/utils/dom.ts`, `src/utils/dom.test.ts`.

Что сделать: дать фичам безопасную вставку CSS и защиту корневых узлов; после появления `<head>` держать стили твикера в конце `<head>`.

Код:

```ts
export const THEME_ROOT_CLASS = "shiki-tw-root";
export const THEME_FORCE_CLASS = "shiki-tw-force";

export function injectThemedStyle(id: string, css: string): HTMLStyleElement;

export function restackTweaksStyles(): void;

export function markThemeRoot(root: HTMLElement): void;

export function setThemeForce(enabled: boolean): void;

export function isolationCss(rootSelector: string): string;
```

`src/utils/dom.ts` дополнительно экспортирует:

```ts
export function moveStyleToEnd(style: HTMLStyleElement): void;
```

Как работает:

1. `injectStyle` не менять по смыслу: прежние тесты должны остаться зелёными.
2. `moveStyleToEnd`: если узла нет в документе — ничего; иначе `appendChild` в `document.head ?? document.documentElement`. Не создавать `<head>` и `<body>`.
3. `injectThemedStyle`: вызвать `injectStyle(css, id)`, затем `moveStyleToEnd`. Повтор с тем же `id` обновляет текст и снова переносит в конец.
4. `restackTweaksStyles`:
   - собрать `style` с id `shiki-tw-tokens`, `shikimori-tweaks-settings-style` и любой `style`, чей id начинается с `shiki-tw-` или `shikimori-tweaks-`;
   - сначала перенести `#shiki-tw-tokens`, затем остальные в порядке появления id по алфавиту, чтобы порядок был стабильным;
   - отсутствующие id пропускать.
5. `markThemeRoot`: добавить класс `shiki-tw-root`, если его нет. Другие классы не трогать.
6. `setThemeForce(true)` ставит `shiki-tw-force` на `document.documentElement`; `false` снимает.
7. `isolationCss(rootSelector)` возвращает CSS без внешних обёрток `@media`:
   - сам корень: `box-sizing: border-box`, `font-family: var(--shiki-tw-font)`, `color: var(--shiki-tw-text)`, `letter-spacing: normal`, `text-transform: none`, `text-shadow: none`, `filter: none`, `line-height: normal`;
   - потомки `*`: `box-sizing: border-box`;
   - `button`, `input`, `a` внутри корня: сброс `appearance`, `font: inherit`, без чужого `text-shadow`;
   - блок `html.shiki-tw-force ${rootSelector}` повторяет `color`, `background`, `border-color`, `font-family` с `!important` для корня, полей и всех потомков; кнопки и ссылки получают цвет/шрифт/границу без фона (фон на них не рисуют). Фон своих поверхностей (панель/head) фича задаёт сама своими токенами force-правилами рядом со своими классами; force в `isolationCss` только страхует читаемость текста и фона корня.
8. `isolationCss` использует только `var(--shiki-tw-*, <light fallback>)` с hex-fallback'ами палитры; голых `var()` без fallback нет.

Тесты:

- существующие тесты `documentRoot` и `injectStyle` остаются;
- `moveStyleToEnd_переносит_style_в_конец_head`;
- `moveStyleToEnd_без_head_остаётся_на_html_и_не_создаёт_head`;
- `injectThemedStyle_обновляет_по_id_и_держит_один_узел`;
- `restackTweaksStyles_токены_раньше_стилей_фич`;
- `markThemeRoot_ставит_класс_один_раз`;
- `setThemeForce_ставит_и_снимает_класс`;
- `isolationCss_содержит_токены_и_блок_force`.

Проверка:
`npm test -- src/theme/style.test.ts src/utils/dom.test.ts`.

Этап 4 готов, когда:

- `npm run check` зелёная;
- `injectStyle` по-прежнему обновляет содержимое по id.

Коммит: `feat(theme): вставка стилей и изоляция узлов`.

---

## Этап 5. Жизненный цикл слоя темы

Сначала задача 5.1, она пишет мост. Задача 5.2 только реэкспорт.

### Задача 5.1. Мост: маркеры, токены, наблюдатели

- [x] Готово

Параллельно: нет. Сделать до задачи 5.2.

Файлы: `src/theme/bridge.ts`, `src/theme/bridge.test.ts`.

Что сделать: один раз запустить слой темы, выставить маркеры и токены, переживать Turbolinks и поздний `@import`.

Код:

```ts
import type { AppearanceSnapshot } from "./tokens";

export function startThemeBridge(): void;

export function refreshTheme(): AppearanceSnapshot;

export function getAppearance(): AppearanceSnapshot;

export function onAppearanceChange(
  listener: (snapshot: AppearanceSnapshot) => void,
): () => void;

export function stopThemeBridgeForTests(): void;
```

Как работает:

1. `startThemeBridge` идемпотентна. Повторный вызов ничего не дублирует.
2. Первый вызов: `refreshTheme()`, подписки, отложенные таймеры.
3. `refreshTheme`:
   - `buildAppearanceSnapshot()`;
   - на `document.documentElement` выставить `data-shiki-tw-scheme`, `data-shiki-tw-custom`, `data-shiki-tw-ready="1"`;
   - `injectThemedStyle(THEME_TOKEN_STYLE_ID, tokensToCss(snapshot.tokens))`;
   - `restackTweaksStyles()`;
   - если контраст `--shiki-tw-text` и `--shiki-tw-bg` `< 4.5` → `setThemeForce(true)`, иначе `setThemeForce(false)`;
   - сохранить снимок;
   - если схема, customCss, force или любой токен изменились относительно прошлого снимка — вызвать слушателей;
   - вернуть снимок.
4. Контраст для force считать через `parseCssColor` по уже собранным токенам. Если разбор не удался, force выключить.
5. Подписки:
   - `turbolinks:load` → `refreshTheme`;
   - `DOMContentLoaded` и `load`, если ещё не наступили;
   - `MutationObserver` на `document.documentElement`: атрибут `data-color-mode`, `childList` у `documentElement` и позже у `head`;
   - появление `<head>`: перенести стили и `refreshTheme`;
   - `document.fonts?.ready?.then(() => refreshTheme())`.
6. Таймеры `setOwnTimeout`: `0`, `50`, `250`, `1000`. Повторный `startThemeBridge` новые таймеры не ставит.
7. Наблюдатель не реагирует на атрибуты `data-shiki-tw-*` и класс `shiki-tw-force`, иначе будет цикл. Для атрибутов смотреть только `data-color-mode`. Для `childList` игнорировать узлы, чей id начинается с `shiki-tw-` или `shikimori-tweaks-`.
8. Ошибка любого шага: `console.error("[shikimori-tweaks] theme: failed", err)`, наружу не бросать. Если снимка ещё не было, `getAppearance` возвращает снимок из запасной светлой палитры, `scheme: "light"`, `officialMode: "unknown"`, `customCss: "none"`, `usedFallbackPalette: true`.
9. `onAppearanceChange` возвращает функцию отписки. Слушатель, который бросил ошибку, не снимает остальных: ошибку слушателя тоже залогировать той же строкой.
10. `stopThemeBridgeForTests`: снять наблюдатели, таймеры через `clearOwnTimeout`, слушателей, флаги старта. Нужна только тестам. В `main.ts` не вызывать.
11. Не читать `body[data-user]`, cookie, CSRF.

Тесты:

- `startThemeBridge_ставит_маркеры_и_токены`;
- `startThemeBridge_повторно_не_дублирует_style`;
- `refreshTheme_светлый_фон_scheme_light`;
- `refreshTheme_тёмный_фон_scheme_dark_даже_при_light_mode`;
- `refreshTheme_кастомный_import_ставит_custom_present`;
- `refreshTheme_после_смены_data_color_mode_пересчитывает_схему_если_фон_прозрачный`;
- `refreshTheme_поздний_style_с_тёмным_фоном_меняет_scheme`;
- `onAppearanceChange_зовётся_при_смене_схемы_и_молчит_при_том_же_снимке`;
- `refreshTheme_плохой_контраст_ставит_shiki_tw_force`;
- `ошибка_refresh_не_бросается_наружу`;
- `stopThemeBridgeForTests_позволяет_стартовать_заново`.

Для смены фона в happy-dom задавать inline-style у `body`/`html` и при необходимости `document.documentElement.setAttribute("data-color-mode", ...)`. Если `getComputedStyle` в happy-dom не отдаёт заданный фон, в тесте выставить фон так, как это уже делают другие DOM-тесты проекта; не подменять `detectColorScheme`.

Проверка:
`npm test -- src/theme/bridge.test.ts`.

### Задача 5.2. Публичный вход слоя темы

- [x] Готово

Параллельно: нет, после 5.1.

Файлы: `src/theme/index.ts`.

Что сделать: реэкспортировать публичный контракт, чтобы фичи и `main.ts` не импортировали внутренности без нужды.

Код:

```ts
export type {
  ColorScheme,
  OfficialColorMode,
  CustomCssState,
} from "./detect";
export type { AppearanceSnapshot, ThemeTokens, ThemeTokenName } from "./tokens";
export {
  THEME_TOKEN_STYLE_ID,
  THEME_TOKEN_NAMES,
} from "./tokens";
export {
  THEME_ROOT_CLASS,
  THEME_FORCE_CLASS,
  injectThemedStyle,
  isolationCss,
  markThemeRoot,
} from "./style";
export {
  startThemeBridge,
  refreshTheme,
  getAppearance,
  onAppearanceChange,
} from "./bridge";
```

`stopThemeBridgeForTests` и `setThemeForce` из `index.ts` не экспортировать. Тесты моста импортируют `bridge.ts` напрямую.

Проверка:
`npm run typecheck`.

Этап 5 готов, когда:

- `npm run check` зелёная;
- повторный `startThemeBridge` оставляет один `#shiki-tw-tokens`.

Коммит: `feat(theme): жизненный цикл слоя темы`.

---

## Этап 6. Подключение к bootstrap

Одна задача.

### Задача 6.1. Старт слоя темы до фич

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `src/main.ts`.

Что сделать: после появления `<body>` сначала запустить слой темы, затем фичи.

Код: публичных новых экспортов нет. Внутри текущего `whenBody` колбэка порядок такой:

```ts
startThemeBridge();
bootstrap();
```

Как работает:

1. Импорт `startThemeBridge` из `@/theme`.
2. `whenDocumentElement` / `whenBody` не менять по смыслу: по-прежнему не создавать `head`/`body`.
3. Если `startThemeBridge` внутри себя поймала ошибку, `bootstrap()` всё равно вызывается.
4. `runFeatures` и фильтры хоста не менять.
5. Отдельный тест `main.ts` не обязателен: мост уже покрыт, `main.ts` в тестах не исполняется. Существующие тесты фич не должны сломаться от отсутствия слоя темы, потому что фичи пока его не вызывают. После этапа 7 панель сама вызовет `injectThemedStyle` / `isolationCss`, а `startThemeBridge` в юнит-тестах панели не обязателен: панель должна выглядеть корректно и без маркеров, опираясь на запасные значения `var(--shiki-tw-*, fallback)`.

Проверка:
`npm run typecheck`.

Этап 6 готов, когда:

- `npm run check` зелёная;
- в `src/main.ts` слой темы стартует раньше `runFeatures()`.

Коммит: `feat(theme): старт слоя темы до фич`.

---

## Этап 7. Панель настроек на токенах

Сначала задача 7.1 переводит CSS панели, затем 7.2 закрывает тестами.

### Задача 7.1. CSS панели через токены и изоляцию

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `src/features/settings-panel.ts`.

Что сделать: панель больше не выбирает палитру по `data-color-mode` и не держит свою тёмную ветку; все цвета и шрифты берутся из `--shiki-tw-*`.

Код: новых экспортов нет. Внутри файла:

- импорт `injectThemedStyle`, `isolationCss`, `markThemeRoot` из `@/theme`;
- `injectSettingsStyles` вызывает `injectThemedStyle(STYLE_ID, css)`, не голый `injectStyle`;
- после создания `root` вызвать `markThemeRoot(root)`;
- CSS панели начинается с `isolationCss("#" + ROOT_ID)` либо с эквивалентной склейки строк.

Как работает:

1. Удалить блоки `html[data-color-mode="dark"] #shikimori-tweaks-settings` и dark-правило поля поиска. Схему выбирает слой темы.
2. Каждый цвет панели заменить так:
   - фон панели и поля → `var(--shiki-tw-bg)`;
   - мягкий фон строк → `var(--shiki-tw-bg-soft)`;
   - шапка → `var(--shiki-tw-head)`;
   - границы → `var(--shiki-tw-border)`;
   - текст → `var(--shiki-tw-text)`;
   - вторичный текст → `var(--shiki-tw-muted)`;
   - ссылка/триггер → `var(--shiki-tw-link)`;
   - hover → `var(--shiki-tw-link-hover)`;
   - active триггера → `var(--shiki-tw-link-active)`;
   - фокус поиска → `var(--shiki-tw-focus)`;
   - тень → `var(--shiki-tw-shadow)`;
   - трек тумблера → `var(--shiki-tw-switch)`;
   - включённый тумблер → `var(--shiki-tw-switch-on)`;
   - кружок → `var(--shiki-tw-switch-knob)`;
   - шрифт корня → `var(--shiki-tw-font)`;
   - заголовок и названия групп → `var(--shiki-tw-font-alt)`.
3. У каждого `var(--shiki-tw-…)` оставить запасное значение из светлой палитры задачи 3.1, чтобы панель не стала прозрачной, если слой темы ещё не успел.
4. Селекторы, размеры, `z-index: 1002`, мобильные правила, `prefers-reduced-motion`, `[hidden]` не менять по смыслу.
5. Поведение открытия, поиска, Turbolinks, вставки в `footer.l-footer .links` не менять.
6. Не подписывать панель на `onAppearanceChange`: токены на `html` обновляет мост, CSS панели читает их сам.
7. Hex внутри правил панели допустимы только как fallback внутри `var()`. Отдельных dark-hex больше нет.

Тесты: в этой задаче тесты не писать, их добавляет 7.2. Существующие тесты панели должны остаться зелёными.

Проверка:
`npm test -- src/features/settings-panel.test.ts`.

### Задача 7.2. Тесты панели на слой темы

- [x] Готово

Параллельно: нет, после 7.1.

Файлы: `src/features/settings-panel.test.ts`.

Что сделать: зафиксировать, что панель изолирована и не содержит своей ветки `data-color-mode`.

Код: новых публичных функций нет.

Как работает:

1. Оставить текущие сценарии монтирования, повторного запуска, открытия и Turbolinks.
2. Добавить проверки CSS и классов. Текст стиля брать из `#shikimori-tweaks-settings-style`.

Тесты:

- текущие `ставит кнопку в l-footer рядом со ссылками`;
- текущие `не дублирует кнопку при повторном запуске`;
- текущие `открывает и закрывает панель`;
- текущие `после turbolinks:load монтирует кнопку заново`;
- `корень панели получает класс shiki-tw-root`;
- `стиль панели использует токены shiki-tw и не содержит data-color-mode`;
- `стиль панели содержит isolation и html.shiki-tw-force`;
- `повторный run не плодит второй style панели`.

Проверка:
`npm test -- src/features/settings-panel.test.ts`.

Этап 7 готов, когда:

- `npm run check` зелёная;
- в `src/features/settings-panel.ts` нет подстроки `data-color-mode`;
- Rutracker не менялся.

Коммит: `feat(settings): панель на токенах слоя темы`.

---

## Этап 8. Локальный preview

Одна задача. Нужен ручной просмотр без живого профиля.

### Задача 8.1. Макеты светлой, тёмной и кастомной темы

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `preview.html`.

Что сделать: на локальном макете можно переключить три визуальных режима и увидеть панель настроек.

Как работает:

1. Оставить текущую разметку: `body#dashboards_show`, `header.l-top_menu-v2`, `section.l-page`, `footer.l-footer .links`. Скрипт `/src/main.ts` не менять.
2. Добавить в начало `body` панель переключателей preview, не внутрь футера:
   - кнопка `data-preview-theme="light"` — текст `Светлая`;
   - кнопка `data-preview-theme="dark"` — текст `Тёмная`;
   - кнопка `data-preview-theme="custom-dark"` — текст `Кастомная тёмная`.
3. Режимы:
   - светлая: `html[data-color-mode="light"]`, фон `#f3f3f5`, текст `#222`, без кастомного `<style id="preview-custom-css">`;
   - тёмная: `data-color-mode="dark"`, фон `#1c2126`, текст `#e6eaee`, без кастомного style;
   - кастомная тёмная: `data-color-mode="light"`, плюс `<style id="preview-custom-css">` с текстом, где есть `@import url("https://example.invalid/theme.css");`, `--user-cover`, `--user-background`, тёмный фон `body` `#121212`, светлый текст `#eeeeee`, шрифт `Roboto, sans-serif`. Настоящий CSS с `example.invalid` не загрузится; для детекции достаточно текста `@import` в нашем preview-style. Фон и цвет задать обычными правилами того же блока, чтобы страница стала тёмной без смены `data-color-mode`.
4. Переключение не использует сеть. Кнопки только меняют атрибуты и наличие `#preview-custom-css`.
5. Стили preview не должны задавать цвета `#shikimori-tweaks-settings`: панель красится сама.
6. Подпись на странице коротко объясняет три режима. Язык — русский.

Тесты: для `preview.html` юнит-тестов нет.

Проверка:
`npm run typecheck`.

Этап 8 готов, когда:

- `npm run check` зелёная;
- в `preview.html` есть три режима и кастомный блок с `@import` и `--user-cover`.

Коммит: `feat(preview): макеты тем для слоя темы`.

---

## Этап 9. Сквозная проверка слоя темы

Одна задача. Собирает мост и панель в одном сценарии.

### Задача 9.1. Интеграционный тест темы и панели

- [x] Готово

Параллельно: нет, делать одному.

Файлы: `src/theme/bridge.test.ts` — только добавить сценарии в конец файла, старые тесты не переписывать без нужды.

Что сделать: показать, что после старта моста и панели маркеры, токены и корень панели согласованы на кастомной тёмной странице.

Как работает:

1. Смонтировать футер как в тестах панели.
2. Поставить `data-color-mode="light"`, тёмный фон `body`, style с `@import url("https://example.invalid/x.css");` и `--user-background`.
3. Вызвать `startThemeBridge()`, затем `settingsPanel.run()`.
4. Проверить маркеры, наличие `#shiki-tw-tokens`, класс `shiki-tw-root`, отсутствие `data-color-mode` в CSS панели.

Тесты:

- `мост_и_панель_на_кастомной_тёмной_странице_дают_scheme_dark`;
- `после_turbolinks_load_маркеры_темы_сохраняются`.

В этих тестах вызывать `stopThemeBridgeForTests` в `afterEach`, чтобы не протекали наблюдатели. Импорт панели — из `@/features/settings-panel`.

Проверка:
`npm test -- src/theme/bridge.test.ts src/features/settings-panel.test.ts`.

Этап 9 готов, когда:

- `npm run check` зелёная;
- оба новых теста зелёные.

Коммит: `test(theme): мост и панель на кастомной теме`.

---

## Этап 10. Документация

- [x] Готово

Параллельно: нет.

Шаги:

1. `README.md`: в раздел «Архитектура» добавить `src/theme/` — слой темы, маркеры `data-shiki-tw-*`, токены `--shiki-tw-*`. Написать, что фичи красят свои узлы только этими токенами и переживают кастомный CSS профиля. Не обещать идеальную поддержку любой темы с `!important` на всём сайте: при провале контраста включается `shiki-tw-force`.
2. `AGENTS.md`:
   - в карту кода добавить `src/theme/`;
   - в «Новая фича» добавить пункт: стили фичи вставлять через `injectThemedStyle`, корень помечать `markThemeRoot`, цвета только `var(--shiki-tw-*)`;
   - в «Сайт» уточнить: кроме `html[data-color-mode]` страница может быть визуально тёмной из‑за кастомного CSS; слой темы сам выставляет `data-shiki-tw-scheme`;
   - в жёсткие правила добавить запрет отключать пользовательский CSS и запрет ходить за CSS тем на сторонние хосты.
3. Этот файл `docs/todo.md` не переписывать, кроме отметок `[x]` и журнала решений.
4. Прочитать `README.md` и `AGENTS.md` и убрать противоречия с кодом.

Этап 10 готов, когда: `npm run check` зелёная, документация не противоречит коду.

Коммит: `docs(theme): слой темы реализован`.

---

## Этап 11. Ручная приёмка (делает владелец, не агент)

Нужны браузер, Tampermonkey или Violentmonkey, аккаунт Шикимори с кастомным CSS либо возможность временно вставить CSS из профиля. Живой сайт: `https://shikimori.io/`.

Сборка: `npm run check`.

Запуск: `npm run dev`, затем установить `https://127.0.0.1:5173/__vite-plugin-monkey.install.user.js`. Если порт 5173 уже занят текущим dev-сервером владельца, новый не поднимать и проверить уже открытый.

- [!] `preview.html`: режим «Светлая» — панель светлая, текст читается, кнопка «Настройки» в футере на месте;
- [!] `preview.html`: режим «Тёмная» — панель тёмная, поиск и тумблеры читаются;
- [!] `preview.html`: режим «Кастомная тёмная» при `data-color-mode=light` — панель всё равно тёмная, шрифт близок к Roboto страницы;
- [!] живая главная без кастомного CSS, штатная светлая тема — панель как раньше по смыслу, сайт не перекрашен;
- [!] живая главная, штатная тёмная тема через `data-color-mode` — панель тёмная;
- [!] профиль с CSS владельца (`@import` Material Dark и соседние файлы `shiki-theme.web.app`) — панель читается, обложка профиля и чужая тема на месте, твикер их не отключил;
- [!] страница аниме с тем же кастомным CSS — иконка Rutracker на месте, панель в футере читается;
- [!] переход Turbolinks главная → аниме → профиль — панель не пропадает насовсем, после перехода снова открывается, цвета соответствуют текущей странице;
- [!] открытая панель, поиск «rutracker», тумблер Rutracker — поведение как до этапа, страница перезагружается после переключения;
- [!] узкое окно ~375px — панель не вылезает за экран и остаётся читаемой на тёмной кастомной теме;
- [!] в консоли нет ошибок слоя темы на обычном проходе; если поведение спорное, записать в журнал: какая тема, какой `data-color-mode`, какой `data-shiki-tw-scheme`.

---

## Журнал решений

Формат: дата, номер задачи, решение одной строкой.

2026-12-12, этап 11: пункты 995–1005 помечены [!] — требуют ручной визуальной проверки владельцем в браузере (Tampermonkey, живой shikimori.io, профиль с кастомным CSS); программно тестами этапов 1–9 покрыты только схема/маркеры/интеграция мост+панель, визуал, узкое окно ~375px и живой сайт — нет.
2026-12-12, ревью: hysteresis 0.35/0.65 в detectColorScheme; muted/text контраст на bg/soft/head в buildThemeTokens; CSS-number валидация и NaN guards в color.ts; снятие document/window подписок и removedNodes в bridge; force без фона на кнопках и fallback'и в isolationCss; panel-тест пинит все var(--shiki-tw-*) с light fallback.
2026-12-12, ревью-2: fallback muted/link/hover гейтятся на поверхностях, только opaque paint; bridge видит nested/target foreign style и шлёт officialMode, отложенные повторы 50/250/1000 мс; color clamp Infinity и newline в rgb; generic isolationCss без panel-классов (panel force в settings-panel.ts); panel fallback-тест починен regex'ом и ходит через fallbackTokens.


---

<!-- Дальше — второй документ из main, приклеенный при слиянии веток: план изолированного UI-стенда. -->

# TODO: изолированный UI-стенд со скриншотами

Цель: получить локальный тестовый стенд интерфейсов Shikimori Tweaks: Playwright + Chromium, изолированный HTML-стенд без живого shikimori.io, галерея PNG всех поверхностей UI, параллельные воркеры, npm-скрипты, проектный скил для агентов и документация. Реализация заканчивается зелёными unit-тестами стенда, полным `npm run test:ui` и `npm run check`. Подробное описание — `docs/UI_TESTS.md` (появляется в этапе документации). Для работы его читать не обязательно: всё нужное есть в задачах ниже.

Этапы выполняются строго по порядку. Задачи внутри этапа — тоже по порядку, если в строке «Параллельно» не сказано иное.

## Параллельная работа

У каждой задачи первая строка — «Параллельно». Там написано, с какими задачами её можно делать одновременно (например, отдав субагентам).

Если задачи делаются параллельно:

- каждый исполнитель меняет только файлы из своей строки «Файлы»;
- исполнитель не коммитит и проверяет себя только своей командой «Проверка»;
- если проверка упала из-за чужого файла — подождать минуту и повторить, чужой файл не чинить;
- общая проверка этапа, отметки `[x]` и коммит — когда готовы все задачи этапа.

## Правила

- Вопросы владельцу не задавать. Если план чего-то не описывает — выбрать самый осторожный вариант и записать его одной строкой в «Журнал решений» в конце файла.
- После каждого этапа запустить общую проверку `npm run check` и проверки из строки «Этап готов, когда». Все зелёные → отметить `[x]` и сделать коммит этапа.
- Тестовые серверы и локальные порты слушают только `127.0.0.1`.
- Запрещено:
  - ходить UI-тестами на живой `https://shikimori.io`, `https://rutracker.org` и любые внешние хосты;
  - занимать, перезапускать или гасить порт `5173` и процесс `npm run dev`;
  - убивать чужие процессы на любых портах; если тестовый порт занят — завершить прогон с ошибкой;
  - подхватывать уже запущенный сервер (`reuseExistingServer: true`);
  - писать в `src/` поведение фич, `preview.html`, `vite.config.ts` (хост/порт dev), `refs/`, `dist/` вручную;
  - коммитить `refs/`, `dist/`, `node_modules/`, `ui-test/output/`, `ui-test/.runtime/`, скриншоты, CSRF, `data-user` живых страниц, `TMH_API_KEY`;
  - логировать cookies, CSRF, `data-user`, токены;
  - добавлять `GM_*` и менять `@name` / `@namespace` / `@match`;
  - ставить визуальный baseline-дифф PNG в репозиторий: галерея — артефакт прогона;
  - добавлять Firefox/WebKit и pixel-perfect сравнение с эталоном;
  - запускать публикацию на THUB, `npm run release:*`, `git push`.
- Новые зависимости добавляются только в этапе 0.
- Публичные функции и типы — точно как в разделе «Код» задачи. Внутренние можно добавлять любые.
- Комментарии и тексты ошибок — на русском, имена в коде — на английском.
- Небезопасные сокращения вроде игнорирования ошибок — только в тестах.

## Коммиты

- Если до этапа 0 в рабочем дереве есть изменения — сначала коммит `chore: незакоммиченные изменения до плана`.
- Один коммит на этап. Перед коммитом: отдельного форматтера в проекте нет, затем `git status`.
- В коммит не добавлять: `dist/`, `ui-test/output/`, `ui-test/.runtime/`, `refs/`, секреты, токены, пароли, PNG галереи.
- `git add` — явно по файлам. Нельзя: `git push`, `rebase`, `reset --hard`, `--amend`, `--no-verify`, менять `git config`.
- Сообщение коммита: `<тип>(<область>): <что сделано>`, до 72 символов.
  - Типы: `feat`, `fix`, `test`, `build`, `docs`, `chore`.
  - Области: `ui-test`, `docs`, `ci`, `skills`.
  - В теле коммита — строка `Этап N: <название>`.

## Решения, которые не пересматривать

- Инструмент: `@playwright/test`, браузер только Chromium.
- Боевой userscript для прогона: production-файл `dist/shikimori-tweaks.user.js`, инъекция через `context.addInitScript` на document-start.
- Страницы открываются как `https://shikimori.io/...`. HTML, CSS, картинки и прочие запросы к этому origin отдаёт локальный `page.route`. Запросы к другим origin — abort, тест падает.
- Причина такого origin: production-сборка считает хостом shikimori.io только `hostname === "shikimori.io"`. `127.0.0.1` разрешён только в `import.meta.env.DEV`. Менять `src/utils/host.ts` ради стенда нельзя.
- Стенд HTML: `ui-test/stand/server.mjs` слушает HTTP `127.0.0.1:18733`. Браузер в тестах открывает `https://shikimori.io` и получает ответы через `page.route`. Стенд нужен для ручного просмотра фикстур, health-check изоляции и как канонический файловый сервер.
- Порт стенда по умолчанию: `18733`. Переопределение: `UI_TEST_STAND_PORT`. Порт `5173` не использовать.
- `reuseExistingServer: false`. Занятый тестовый порт — ошибка старта.
- Изоляция данных: у каждого теста свой `browser context`, пустые cookies/localStorage, фикстуры только на чтение. Общей БД нет.
- Параллельность: `fullyParallel: true`, workers = `UI_TEST_WORKERS` если задан, иначе `max(2, min(8, os.cpus().length))`. На CI workers = 2.
- Проекты Playwright: `desktop` viewport `1440×900`, `mobile` Pixel 7 (`412×915`, deviceScaleFactor как у устройства). Оба проекта снимают все именованные скриншоты.
- Темы: фикстуры с `html[data-color-mode="light"]` и `html[data-color-mode="dark"]`.
- Скриншоты: `ui-test/output/screenshots/{desktop,mobile}/<имя>.png`. Галерея: `ui-test/output/screenshots/index.html`. HTML-отчёт Playwright: `ui-test/output/report/`.
- Имена скринов: префикс-номер + смысл, латиница, дефисы: `10-home-settings-closed`.
- Анимации на время скрина отключать CSS `*{animation:none!important;transition:none!important}` после готовности UI.
- `npm run check` по-прежнему: typecheck + vitest `src/` + production build + сверка версии. UI-прогон в `check` не входит: на CI отдельный job.
- Vitest не должен подхватывать Playwright-спеки: `include` остаётся `src/**/*.test.ts` плюс `ui-test/**/*.test.ts`. Спеки только `ui-test/tests/*.spec.ts`.
- Коммит скриншотов в git запрещён.
- Скил проекта: `.cursor/skills/shikimori-ui-tests/SKILL.md` и `.cursor/skills/shikimori-ui-tests/reference.md`. Личные каталоги `~/.cursor/skills` не трогать.
- Не трогать: контракт `Feature`, реестр фич, панель настроек, rutracker-search, storage, host, page, `package.json` version, `@name`/`@namespace`, workflow публикации на тег, `preview.html`.

---

## Этап 0. Каркас

Цель этапа: заранее создать все новые файлы и добавить все зависимости, чтобы в следующих этапах задачи не мешали друг другу.

- [x] Готово

Параллельно: нет, делать одному.

«Пустой файл» — файл с одной строкой комментария на русском, например `// Порты и пути UI-стенда.`

Шаги:

1. `package.json`: добавить в `devDependencies` пакет `@playwright/test` версии `1.58.2` (точная версия, без `^`). Выполнить `npm install --save-dev --save-exact @playwright/test@1.58.2`. Других пакетов не добавлять.
2. `package.json` скрипты (значения команд появятся в этапе 10, сейчас заглушки, которые завершаются кодом 0 и печатают, что каркас ещё не готов, кроме тех, что уже можно вызвать безопасно):

```json
"test:ui:install": "playwright install chromium",
"test:ui": "node -e \"console.error('UI-стенд ещё не реализован'); process.exit(1)\"",
"test:ui:headed": "node -e \"console.error('UI-стенд ещё не реализован'); process.exit(1)\"",
"test:ui:parallel": "node -e \"console.error('UI-стенд ещё не реализован'); process.exit(1)\"",
"test:ui:list": "node -e \"console.error('UI-стенд ещё не реализован'); process.exit(1)\"",
"test:ui:gallery": "node -e \"console.error('UI-стенд ещё не реализован'); process.exit(1)\"",
"test:ui:stand": "node -e \"console.error('UI-стенд ещё не реализован'); process.exit(1)\""
```

Пока этап 0 не дошёл до реализации, эти команды с `exit 1` ломают привычный `npm run check` только если их туда включить. В `check` их не включать. Заглушки нужны, чтобы имена скриптов были зафиксированы.

3. `tsconfig.json`: в `include` добавить `"ui-test"`.
4. `vitest.config.ts`: `test.include` сделать `["src/**/*.test.ts", "ui-test/**/*.test.ts"]`.
5. `.gitignore` дописать:

```
# Артефакты UI-стенда
ui-test/output/
ui-test/.runtime/
```

6. Создать каталоги и пустые файлы:

- `docs/UI_TESTS.md` — `# UI-тесты` и строка `Каркас. Текст появится в этапе документации.`
- `ui-test/stack-defaults.json` — ровно `{"standPort":"18733","standHost":"127.0.0.1"}`
- `ui-test/env.ts`
- `ui-test/playwright.config.ts` — минимальный конфиг, который импортирует `@playwright/test` и экспортирует `defineConfig({ testDir: "./tests" })`
- `ui-test/stand/server.mjs`
- `ui-test/stand/routes.ts`
- `ui-test/fixtures/README.md` — одна строка: `Санитизированные HTML-фикстуры UI-стенда. Живые CSRF сюда не класть.`
- `ui-test/fixtures/site.css`
- `ui-test/fixtures/home.html`
- `ui-test/fixtures/animes.html`
- `ui-test/fixtures/anime.html`
- `ui-test/fixtures/other.html`
- `ui-test/fixtures/home-logged-in.html`
- `ui-test/fixtures/home-no-footer.html`
- `ui-test/fixtures/anime-no-header.html`
- `ui-test/fixtures/turbolinks.html`
- `ui-test/helpers/fixtures.ts`
- `ui-test/helpers/inject.ts`
- `ui-test/helpers/network.ts`
- `ui-test/helpers/network.test.ts`
- `ui-test/helpers/storage.ts`
- `ui-test/helpers/nav.ts`
- `ui-test/helpers/capture.ts`
- `ui-test/helpers/settings.ts`
- `ui-test/helpers/rutracker.ts`
- `ui-test/reporters/gallery.ts`
- `ui-test/catalog.ts`
- `ui-test/catalog-names.json` — `[]`
- `ui-test/global-setup.ts`
- `ui-test/global-teardown.ts`
- `ui-test/scripts/assert-gallery.mjs`
- `ui-test/scripts/build-userscript.mjs`
- `ui-test/scripts/run.mjs`
- `ui-test/scripts/rebuild-gallery.mjs`
- `ui-test/tests/isolation.spec.ts`
- `ui-test/tests/settings-panel.spec.ts`
- `ui-test/tests/rutracker-search.spec.ts`
- `ui-test/tests/pages.spec.ts`
- `ui-test/tests/turbolinks.spec.ts`
- `ui-test/tests/coverage.spec.ts`
- `ui-test/env.test.ts`
- `ui-test/catalog.test.ts`
- `ui-test/stand/routes.test.ts`
- `ui-test/helpers/capture.test.ts`
- `ui-test/scripts/assert-gallery.test.ts`
- `.cursor/skills/shikimori-ui-tests/SKILL.md` — frontmatter `name: shikimori-ui-tests` и строка `Каркас скила UI-стенда.`
- `.cursor/skills/shikimori-ui-tests/reference.md` — строка `Каркас справочника UI-стенда.`
- `.github/workflows/ui.yml`

7. Пустые `.ts` модули экспортируют `export {}`. Пустые `.mjs` содержат `export {};` либо комментарий и `process.exitCode = 0`. Пустые spec-файлы содержат:

```ts
import { test } from "@playwright/test";
test.skip("stand scaffold", () => {});
```

8. `.github/workflows/ui.yml` на этом этапе — валидный workflow с `on: workflow_dispatch` и job, который делает `echo scaffold` и завершается успешно. Полное содержимое — этап 10.

9. `npm run check` должен остаться зелёным: vitest не запускает `*.spec.ts`.

Этап готов, когда: `npm run check` зелёная; `npx playwright --version` печатает `Version 1.58.2`.

Коммит: `build(ui-test): каркас изолированного UI-стенда`.

---

## Этап 1. Конфиг стенда и каталог поверхностей

Две задачи, файлы не пересекаются, можно одновременно.

### Задача 1.1. Env, порты, пути, число воркеров

- [x] Готово

Параллельно: да, с задачей 1.2.

Файлы: `ui-test/env.ts`, `ui-test/env.test.ts`, `ui-test/stack-defaults.json`.

Что сделать: единый источник порта, путей, origin и числа воркеров.

Код:

```ts
export const UI_TEST_ORIGIN: "https://shikimori.io";
export const STAND_DEFAULTS: { standPort: string; standHost: string };

export type UiTestEnv = {
  origin: typeof UI_TEST_ORIGIN;
  standHost: string;
  standPort: number;
  standUrl: string;
  workers: number;
  headed: boolean;
  outputDir: string;
  screenshotsDir: string;
  reportDir: string;
  runtimeDir: string;
  fixturesDir: string;
  userscriptPath: string;
  galleryPath: string;
};

export function readStackDefaults(raw?: unknown): { standPort: string; standHost: string };
export function resolveWorkers(env?: NodeJS.ProcessEnv, cpuCount?: number): number;
export function resolveStandPort(env?: NodeJS.ProcessEnv, defaults?: { standPort: string }): number;
export function isForbiddenPort(port: number): boolean;
export function loadUiTestEnv(env?: NodeJS.ProcessEnv): UiTestEnv;
```

Как работает:

1. `readStackDefaults`: читает `ui-test/stack-defaults.json`. Нет файла или битый JSON → ошибка `Не удалось прочитать ui-test/stack-defaults.json`. Нет строковых `standPort`/`standHost` → ошибка `В stack-defaults.json нужны standPort и standHost`.
2. `standHost` всегда `127.0.0.1`. Иное значение в JSON или `UI_TEST_STAND_HOST` → ошибка `Стенд слушает только 127.0.0.1`.
3. `resolveStandPort`: берёт `UI_TEST_STAND_PORT`, иначе `standPort` из JSON. Не целое 1..65535 → ошибка `Некорректный порт стенда`.
4. `isForbiddenPort`: `true` для `5173`, `4173` (`vite preview` по умолчанию), иначе `false`.
5. Если итоговый порт запрещён → ошибка `Порт <n> занят разработкой, выберите другой UI_TEST_STAND_PORT`.
6. `resolveWorkers`: если `UI_TEST_WORKERS` задан — целое 1..8, иначе ошибка `UI_TEST_WORKERS должен быть целым от 1 до 8`. Если не задан: на `CI=true` вернуть `2`, иначе `max(2, min(8, cpuCount))`. `cpuCount` по умолчанию `os.cpus().length`, минимум для расчёта считать `1` CPU → итог `2`.
7. `headed`: `true` только если `UI_TEST_HEADED=1`.
8. Пути абсолютные от корня репозитория:
   - `outputDir` = `ui-test/output`
   - `screenshotsDir` = `ui-test/output/screenshots`
   - `reportDir` = `ui-test/output/report`
   - `runtimeDir` = `ui-test/.runtime`
   - `fixturesDir` = `ui-test/fixtures`
   - `userscriptPath` = `dist/shikimori-tweaks.user.js`
   - `galleryPath` = `ui-test/output/screenshots/index.html`
   - `standUrl` = `http://127.0.0.1:<port>`
   - `origin` = `https://shikimori.io`
9. `loadUiTestEnv` собирает объект. Секреты и cookies не читает.

Тесты:

- `readStackDefaults_читает_порт_и_хост`;
- `readStackDefaults_битый_json`;
- `resolveStandPort_из_env`;
- `resolveStandPort_из_defaults`;
- `resolveStandPort_отклоняет_5173`;
- `resolveStandPort_отклоняет_ноль_и_мусор`;
- `isForbiddenPort_5173_и_4173`;
- `resolveWorkers_ci_равно_2`;
- `resolveWorkers_из_UI_TEST_WORKERS`;
- `resolveWorkers_отклоняет_0_и_9`;
- `resolveWorkers_локально_не_больше_8`;
- `loadUiTestEnv_пути_внутри_ui_test`;
- `loadUiTestEnv_отклоняет_чужой_standHost`.

Проверка:
`npx vitest run ui-test/env.test.ts`.

### Задача 1.2. Каталог обязательных скриншотов

- [x] Готово

Параллельно: да, с задачей 1.1.

Файлы: `ui-test/catalog.ts`, `ui-test/catalog.test.ts`.

Что сделать: зафиксировать полный список поверхностей UI, которые стенд обязан снять.

Код:

```ts
export type UiShotSurface =
  | "settings-panel"
  | "rutracker-search"
  | "page-chrome"
  | "turbolinks"
  | "edge";

export type UiShot = {
  name: string;
  surface: UiShotSurface;
  fixture: string;
  path: string;
  theme: "light" | "dark";
  notes: string;
};

export const UI_SHOTS: readonly UiShot[];
export const UI_SHOT_NAMES: readonly string[];
export function shotFileName(name: string): string;
export function assertCatalog(shots?: readonly UiShot[]): void;
```

Как работает:

1. `name` — `/^[0-9]{2}-[a-z0-9-]+$/`, уникален.
2. `shotFileName(name)` возвращает `${name}.png`. Иное → ошибка `Некорректное имя скриншота`.
3. `UI_SHOTS` ровно этот список, порядок сохранить:

| name | surface | fixture | path | theme | notes |
| --- | --- | --- | --- | --- | --- |
| `10-home-settings-closed` | page-chrome | `home.html` | `/` | light | главная, кнопка Настройки в подвале |
| `11-home-settings-open` | settings-panel | `home.html` | `/` | light | панель открыта |
| `12-home-settings-search-hit` | settings-panel | `home.html` | `/` | light | поиск `rutracker` |
| `13-home-settings-search-empty` | settings-panel | `home.html` | `/` | light | поиск `нет-такой-функции` |
| `14-home-settings-open-dark` | settings-panel | `home.html` | `/` | dark | панель в тёмной теме |
| `15-home-settings-closed-dark` | page-chrome | `home.html` | `/` | dark | кнопка в тёмном подвале |
| `16-home-logged-in-settings-open` | settings-panel | `home-logged-in.html` | `/` | light | гость не единственное состояние |
| `20-animes-settings-closed` | page-chrome | `animes.html` | `/animes` | light | каталог |
| `21-animes-settings-open` | settings-panel | `animes.html` | `/animes` | light | панель на каталоге |
| `30-anime-rutracker-icon` | rutracker-search | `anime.html` | `/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season` | light | иконка у крошек |
| `31-anime-settings-open` | settings-panel | `anime.html` | `/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season` | light | панель на странице аниме |
| `32-anime-settings-open-dark` | settings-panel | `anime.html` | `/animes/61316-...` | dark | панель, тёмная тема |
| `33-anime-rutracker-disabled` | rutracker-search | `anime.html` | `/animes/61316-...` | light | фича выключена, иконки нет |
| `40-other-settings-closed` | page-chrome | `other.html` | `/forum` | light | тип страницы other |
| `41-other-settings-open` | settings-panel | `other.html` | `/forum` | light | панель на other |
| `50-turbolinks-home-to-anime` | turbolinks | `turbolinks.html` | `/` | light | после перехода иконка и кнопка на месте |
| `60-edge-no-footer-settings` | edge | `home-no-footer.html` | `/` | light | нет `footer.l-footer`, кнопка в `body` |
| `61-edge-anime-no-header` | edge | `anime-no-header.html` | `/animes/61316-...` | light | нет `header.head`, иконки нет, страница жива |

Для строк с укороченным path в таблице полный path тот же, что у `30-anime-rutracker-icon`.

4. `assertCatalog`: пустой список, дубль `name`, дубль пары `(fixture, theme, name)`, неизвестный `surface`, `fixture` без `.html` → ошибка с русской причиной.
5. `UI_SHOT_NAMES` — массив `name` в том же порядке.

Тесты:

- `catalog_содержит_все_имена_из_таблицы`;
- `catalog_имена_уникальны`;
- `catalog_каждое_имя_проходит_shotFileName`;
- `assertCatalog_пустой_список`;
- `assertCatalog_дубль_имени`;
- `shotFileName_отклоняет_пробел_и_кириллицу`;
- `catalog_покрывает_light_и_dark`;
- `catalog_покрывает_все_фикстуры_html`.

Проверка:
`npx vitest run ui-test/catalog.test.ts`.

Этап 1 готов, когда:

- `npm run check` зелёная;
- `npx vitest run ui-test/env.test.ts ui-test/catalog.test.ts` зелёная.

Коммит: `feat(ui-test): env стенда и каталог скриншотов`.

---

## Этап 2. Санитизированные фикстуры и локальный стенд

Сначала задача 2.0. Потом 2.1 и 2.2 можно одновременно: 2.1 пишет HTML/CSS, 2.2 пишет сервер и route-таблицу. После них задача 2.3.

### Задача 2.0. Контракт фикстур

- [x] Готово

Параллельно: нет. Сделать до задач 2.1–2.2.

Файлы: `ui-test/fixtures/README.md`, `ui-test/stand/routes.ts`.

Что сделать: описать правила фикстур и записать таблицу маршрутов.

В `ui-test/fixtures/README.md` зафиксировать:

- фикстуры пишутся вручную по каркасу `header.l-top_menu-v2`, `section.l-page`, `.l-content`, `footer.l-footer`;
- `body.id`: `dashboards_show`, `animes_collection_index`, `animes_show`, для other — `forums_show`;
- `body[data-user]` только фейковый JSON: гость `{"id":null}`, пользователь `{"id":1,"nickname":"uitest"}`;
- в HTML нет `csrf-token`, нет живых cookie, нет чужих ников;
- CSS только `ui-test/fixtures/site.css`;
- живой HTML класть в `refs/` и в git не добавлять; если `refs/` есть локально — можно подсмотреть структуру, копировать CSRF нельзя.

Код `ui-test/stand/routes.ts`:

```ts
export type FixtureRoute = {
  path: string;
  file: string;
  contentType: string;
};

export const FIXTURE_ROUTES: readonly FixtureRoute[];
export function normalizeStandPath(urlPath: string): string;
export function fixtureForPath(urlPath: string): FixtureRoute | null;
```

Как работает:

1. Известные path:
   - `/` → `home.html`, `text/html; charset=utf-8`
   - `/animes` → `animes.html`
   - `/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season` → `anime.html`
   - `/forum` → `other.html`
   - `/logged-in` → `home-logged-in.html`
   - `/no-footer` → `home-no-footer.html`
   - `/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season/no-header` — нет, отдельный path `/anime-no-header` → `anime-no-header.html`
   - `/turbolinks` → `turbolinks.html`
   - `/site.css` → `site.css`, `text/css; charset=utf-8`
   - `/favicon.ico` → пустой ответ не нужен; маршрут `/favicon.ico` отдаёт 1×1 png из data, файл не обязателен. Если проще: `fixtureForPath("/favicon.ico")` возвращает `{ path, file: "favicon.ico", contentType: "image/png" }`, а сервер если файла нет отвечает 204.
2. `normalizeStandPath`: отрезать query/hash, схлопнуть повторные `/`, убрать хвостовой `/` кроме корня. Пустая строка → `/`.
3. Неизвестный path → `null`.

Проверка:
`npx vitest run ui-test/catalog.test.ts` (ещё без сервера; маршруты проверяются в 2.2).

### Задача 2.1. HTML и CSS фикстур

- [x] Готово

Параллельно: да, с задачей 2.2, после 2.0.

Файлы:

- `ui-test/fixtures/site.css`
- `ui-test/fixtures/home.html`
- `ui-test/fixtures/animes.html`
- `ui-test/fixtures/anime.html`
- `ui-test/fixtures/other.html`
- `ui-test/fixtures/home-logged-in.html`
- `ui-test/fixtures/home-no-footer.html`
- `ui-test/fixtures/anime-no-header.html`
- `ui-test/fixtures/turbolinks.html`
- `ui-test/fixtures/README.md` — только если 2.0 уже закрыта; иначе не трогать.

Что сделать: сверстать минимальные, но структурно верные страницы, на которых текущие фичи монтируются так же, как на сайте.

Общие требования к каждому HTML:

- `<!doctype html>`, `lang="ru"`, `html[data-color-mode]` по умолчанию `light`. Тема `dark` выставляется стендом через query `?color=dark` на стороне сервера/route, в файле хранится light.
- `<link rel="stylesheet" href="/site.css">`
- шапка `header.l-top_menu-v2` с текстом `Шикимори`
- `section.l-page` > `.l-content`
- подвал `footer.l-footer` > `.copyright` и `.links` со ссылками `Соглашение`, `Для правообладателей`, `Карта сайта`
- `body[data-user]='{"id":null}'` кроме `home-logged-in.html`

Страницы:

- `home.html`: `body#dashboards_show.p-dashboards.p-dashboards-show`, заголовок `Главная`.
- `animes.html`: `body#animes_collection_index`, внутри `.cc-entries` минимум два `article.c-column.b-catalog_entry` с названиями `Entry A` и `Entry B`.
- `anime.html`: `body#animes_show`, `section.l-page header.head` содержит `h1` с русским названием, `span.b-separator.inline` с `/`, ромадзи `Re:Zero kara Hajimeru Isekai Seikatsu 4th Season`, затем `div.b-breadcrumbs` с текстом `Аниме / Сериалы`.
- `other.html`: `body#forums_show`, заголовок `Форум`.
- `home-logged-in.html`: как home, `data-user='{"id":1,"nickname":"uitest"}'`.
- `home-no-footer.html`: как home, узла `footer.l-footer` нет.
- `anime-no-header.html`: `body#animes_show`, `header.head` отсутствует.
- `turbolinks.html`: как home, плюс локальный `<script>` без сети:
  1. кнопка `#uitest-go-anime` с текстом `Открыть аниме`;
  2. по клику `history.pushState` на path аниме из каталога;
  3. заменить `document.body.id` на `animes_show`, class на `p-animes p-animes-show`;
  4. вставить в `.l-content` разметку `header.head` как в `anime.html`;
  5. подвал оставить;
  6. вызвать `document.dispatchEvent(new Event("turbolinks:load"))`.
- `site.css`: фон, шапка, контент `max-width: 960px`, подвал, ссылки цвета `#176093`, тёмная тема через `html[data-color-mode="dark"]` фон `#1c2126` цвет `#e6eaee`. Картинок с внешних URL нет.

Проверка:
`node -e "const fs=require('fs'); for (const f of ['home.html','animes.html','anime.html','other.html','home-logged-in.html','home-no-footer.html','anime-no-header.html','turbolinks.html','site.css']) { if(!fs.existsSync('ui-test/fixtures/'+f)) process.exit(1);} "`

### Задача 2.2. HTTP-стенд и таблица маршрутов

- [x] Готово

Параллельно: да, с задачей 2.1, после 2.0.

Файлы: `ui-test/stand/server.mjs`, `ui-test/stand/routes.ts`, `ui-test/stand/routes.test.ts`.

Что сделать: стенд отдаёт фикстуры на loopback и умеет подставить тёмную тему.

Код сервера (публичный запуск):

```text
node ui-test/stand/server.mjs
```

Сервер:

1. Читает порт через ту же логику, что `loadUiTestEnv` (можно продублировать чтение JSON, без импорта TS). Хост только `127.0.0.1`.
2. Если порт занят — stderr `Порт стенда <port> уже занят` и `exit 1`. Процессы не убивать.
3. `GET /health` → `200 text/plain` тело `ok`.
4. Остальные GET: `normalizeStandPath` + `fixtureForPath`. Нет маршрута → `404 text/plain` `not found`.
5. Файл читается из `ui-test/fixtures/`. Path traversal (`..`) → `400`.
6. Для HTML: если query `color=dark`, заменить в отдаваемом HTML `data-color-mode="light"` на `data-color-mode="dark"` и `data-color-mode=light` тоже. Иное значение `color` игнорировать.
7. Логировать только method, path, status. Cookies и тело запроса не логировать.
8. SIGINT/SIGTERM закрывают сервер.

`routes.test.ts` (vitest, без listen если можно проверить чистые функции; listen-тест допустим на порту `18743`, не на `18733` и не на `5173`):

Тесты:

- `normalizeStandPath_корень_и_query`;
- `normalizeStandPath_хвостовой_слэш`;
- `fixtureForPath_известные_страницы`;
- `fixtureForPath_неизвестный_null`;
- `fixtureForPath_site_css`;
- `server_health_ok` (если есть listen);
- `server_html_color_dark_меняет_атрибут`;
- `server_unknown_404`;
- `server_dotdot_400`;
- `server_занятый_порт_exit_1`.

Проверка:
`npx vitest run ui-test/stand/routes.test.ts`.

### Задача 2.3. Скрипт ручного стенда

- [x] Готово
Решение (этап 2, задача 2.2): тесты сервера ходят через node:http, не глобальный fetch: happy-dom перехватывает fetch и запросы не доходят до loopback.

Параллельно: нет, после 2.1 и 2.2.

Файлы: `package.json` — только скрипт `test:ui:stand`.

Что сделать: `"test:ui:stand": "node ui-test/stand/server.mjs"`.

Проверка:
запустить стенд, `curl.exe -s http://127.0.0.1:18733/health` печатает `ok`, остановить процесс стенда. Порт `5173` не трогать.

Этап 2 готов, когда:

- `npm run check` зелёная;
- все фикстуры на месте;
- `npx vitest run ui-test/stand/routes.test.ts` зелёная;
- `npm run test:ui:stand` поднимает `/health`.

Коммит: `feat(ui-test): фикстуры страниц и локальный стенд`.

---

## Этап 3. Инъекция userscript и сетевой замок

Две задачи, файлы не пересекаются, можно одновременно. Затем 3.3.

### Задача 3.1. Сборка userscript для стенда

- [x] Готово

Параллельно: да, с задачей 3.2.

Файлы: `ui-test/scripts/build-userscript.mjs`.

Что сделать: перед прогоном гарантировать свежий `dist/shikimori-tweaks.user.js`.

Как работает:

1. Если `dist/shikimori-tweaks.user.js` отсутствует — выполнить `npm run build`.
2. Если любой файл из `src/**`, `package.json`, `vite.config.ts` новее dist (сравнивать mtime файлов, не каталогов: на NTFS mtime каталога ненадёжен) — снова `npm run build`.
3. После сборки файла нет → ошибка `Нет dist/shikimori-tweaks.user.js после сборки`.
4. Скрипт печатает `userscript ready` и путь. Содержимое бандла не печатает.
5. Не менять версию в dist руками.

Проверка:
`node ui-test/scripts/build-userscript.mjs` и проверка, что файл существует.

### Задача 3.2. Сеть, origin, инъекция, storage

- [x] Готово

Параллельно: да, с задачей 3.1.

Файлы:

- `ui-test/helpers/network.ts`
- `ui-test/helpers/inject.ts`
- `ui-test/helpers/storage.ts`
- `ui-test/helpers/fixtures.ts`

Что сделать: браузер видит `https://shikimori.io`, получает только фикстуры, userscript стартует до скриптов страницы.

Код:

```ts
import type { BrowserContext, Page, Route } from "@playwright/test";

export type StandRequestLog = {
  url: string;
  action: "fulfill" | "abort";
};

export function isAllowedStandUrl(url: string): boolean;
export async function installNetworkLock(
  context: BrowserContext,
  options: { fixturesDir: string; log?: StandRequestLog[] },
): Promise<void>;
export async function fulfillFixture(route: Route, fixturesDir: string): Promise<void>;

export async function injectUserscript(
  context: BrowserContext,
  userscriptPath: string,
): Promise<void>;

export async function seedSettings(
  page: Page,
  state: Record<string, boolean>,
): Promise<void>;
export async function clearClientState(page: Page): Promise<void>;

export async function openFixture(
  page: Page,
  input: { path: string; theme?: "light" | "dark" },
): Promise<void>;
```

Как работает `isAllowedStandUrl`:

1. URL парсится. Битый URL → `false`.
2. Разрешены только `https://shikimori.io` и `http://shikimori.io` с любым path.
3. Любой другой host → `false`, включая `rutracker.org`, CDN, `127.0.0.1`.

Как работает `installNetworkLock`:

1. `context.route("**/*", ...)`.
2. Если `isAllowedStandUrl` ложь: записать abort в log, `route.abort("blockedbyclient")`.
3. Если истина: `fulfillFixture`. Нет файла → `404` text `not found`, это не abort.
4. HTML с query `color=dark` обрабатывается так же, как на стенде.
5. `favicon.ico` без файла → `204`.

Как работает `injectUserscript`:

1. Прочитать файл. Нет файла → ошибка `Userscript для UI-стенда не найден`.
2. `context.addInitScript({ content })` — весь текст `.user.js`. Комментарии метаданных допустимы.
3. Повторный вызов на том же context не делать.

Как работает `openFixture`:

1. Собрать URL `https://shikimori.io` + path. Для dark добавить `?color=dark`.
2. `page.goto(url, { waitUntil: "domcontentloaded" })`.
3. Дождаться `document.body`.

Как работает storage:

1. `seedSettings` пишет в `localStorage` ключ `shikimori-tweaks.settings` JSON объекта и cookie `shiki_tw_shikimori-tweaks_settings` тем же JSON. Ключ storage совпадает с `src/settings/store.ts`.
2. `clearClientState` чистит localStorage, sessionStorage и cookies контекста.
3. Каждый тест начинает с чистого context Playwright: фикстура теста создаёт новый context. Общих cookie между воркерами нет.

Тесты на этом шаге не обязательны: helpers проверяются спеками этапа 6. Имеет смысл маленький vitest, если функции чистые (`isAllowedStandUrl`). Добавить в `ui-test/helpers/network.test.ts` (файл создать в этой задаче):

- `isAllowedStandUrl_shikimori_https`;
- `isAllowedStandUrl_чужой_host`;
- `isAllowedStandUrl_битый_url`;
- `isAllowedStandUrl_rutracker`.

Проверка:
`npx vitest run ui-test/helpers/network.test.ts`.

### Задача 3.3. Склейка context в фикстуре Playwright

- [x] Готово

Параллельно: нет, после 3.1 и 3.2.

Файлы: `ui-test/helpers/fixtures.ts`.

Что сделать: базовая фикстура теста.

Код:

```ts
import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export type ShotFn = (name: string) => Promise<void>;

export const test: typeof base & {
  // расширенные фикстуры ниже
};
export { expect };

export type UiFixtures = {
  standPage: Page;
  shot: ShotFn;
  networkLog: { url: string; action: "fulfill" | "abort" }[];
};
```

Как работает:

1. Фикстура `standPage`:
   - `build-userscript` уже выполнен globalSetup (этап 5); здесь считать, что dist есть;
   - создать context;
   - `installNetworkLock`;
   - `injectUserscript`;
   - открыть `about:blank`;
   - отдать `page`;
   - после теста закрыть context.
2. Фикстура `networkLog` — массив, который наполняет lock.
3. Фикстура `shot` на этом этапе — заглушка, которая бросает `capture ещё не реализован`. Реализация в задаче 4.2. Спеки этапа 6 вызывать `shot` будут уже после 4.2.
4. Импорт спеков только из `../helpers/fixtures`, не из `@playwright/test`, кроме случаев где нужен только тип.

Проверка:
`npx tsc --pretty false` либо `npm run typecheck`. Если typecheck ещё не включает этот файл из-за ошибок заглушек — исправить только файлы этой задачи.

Этап 3 готов, когда:

- `npm run check` зелёная;
- `node ui-test/scripts/build-userscript.mjs` создаёт dist;
- `npx vitest run ui-test/helpers/network.test.ts` зелёная.

Коммит: `feat(ui-test): инъекция userscript и сетевой замок`.

---

## Этап 4. Скриншоты, навигация, helpers UI

Сначала 4.0 с сигнатурами capture, затем 4.1 и 4.2 параллельно, затем 4.3.

### Задача 4.0. Сигнатуры capture

- [x] Готово

Параллельно: нет.

Файлы: `ui-test/helpers/capture.ts`.

Что сделать: записать публичный контракт, тела можно минимальные.

Код:

```ts
import type { Page } from "@playwright/test";

export type CaptureMode = "viewport" | "fullPage";

export async function disableMotion(page: Page): Promise<void>;
export async function settle(page: Page): Promise<void>;
export async function capture(
  page: Page,
  name: string,
  mode?: CaptureMode,
): Promise<string>;
```

Проверка:
`npm run typecheck`.

### Задача 4.1. Навигация и действия панели / rutracker

- [x] Готово

Параллельно: да, с задачей 4.2, после 4.0.

Файлы: `ui-test/helpers/nav.ts`, `ui-test/helpers/settings.ts`, `ui-test/helpers/rutracker.ts`.

Что сделать: устойчивые действия по текущей вёрстке фич.

Код:

```ts
import type { Page } from "@playwright/test";

export const SETTINGS_ROOT = "#shikimori-tweaks-settings";
export const SETTINGS_TRIGGER = "#shikimori-tweaks-settings .shiki-tw-trigger";
export const SETTINGS_PANEL = "#shikimori-tweaks-settings-panel";
export const SETTINGS_SEARCH = "#shikimori-tweaks-settings .shiki-tw-search-input";
export const SETTINGS_CLOSE = "#shikimori-tweaks-settings .shiki-tw-close";
export const RUTRACKER_ICON = "img[data-shiki-tw-rutracker]";

export async function waitForSettingsTrigger(page: Page): Promise<void>;
export async function openSettings(page: Page): Promise<void>;
export async function closeSettings(page: Page): Promise<void>;
export async function searchSettings(page: Page, query: string): Promise<void>;
export async function toggleSetting(page: Page, key: string): Promise<void>;
export async function waitForRutrackerIcon(page: Page): Promise<void>;
export async function expectNoRutrackerIcon(page: Page): Promise<void>;
export async function clickTurbolinksAnime(page: Page): Promise<void>;
```

Как работает:

1. `waitForSettingsTrigger`: ждать `SETTINGS_TRIGGER` до 10 секунд. Для `home-no-footer` кнопка всё равно должна появиться в `body` (фича так делает после таймаута `waitForElement("footer.l-footer")` 10 с). Таймаут этой helper — 15 с.
2. `openSettings`: клик по trigger, ждать класс `is-open` у корня и `aria-expanded=true`.
3. `closeSettings`: клик по `.shiki-tw-close`, ждать отсутствия `is-open`.
4. `searchSettings`: открыть панель если закрыта, `fill` в search input.
5. `toggleSetting`: клик по `input[aria-label]` внутри строки. Текущий `setFeatureEnabled` делает `location.reload()`. После клика ждать load и снова `waitForSettingsTrigger`.
6. `waitForRutrackerIcon`: ждать `RUTRACKER_ICON` в `section.l-page header.head` до 10 с.
7. `expectNoRutrackerIcon`: подождать 1 с, иконки нет. Для страницы без header ждать тоже 1 с.
8. `clickTurbolinksAnime`: клик `#uitest-go-anime`, ждать `body#animes_show` и повторного монтирования кнопки настроек.

Селекторы не выдумывать. Если фича изменит id — это уже другая работа; сейчас id из `src/features/settings-panel.ts` и `src/features/rutracker-search.ts`.

Проверка:
`npm run typecheck`.

### Задача 4.2. Capture, settle, имена файлов

- [x] Готово

Параллельно: да, с задачей 4.1, после 4.0.

Файлы: `ui-test/helpers/capture.ts`, `ui-test/helpers/capture.test.ts`, `ui-test/helpers/fixtures.ts` — только реализация `shot`.

Что сделать: стабильный PNG и запись в каталог проекта Playwright.

Как работает:

1. `disableMotion`: вставить style `#shiki-tw-uitest-motion` с правилом `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}`.
2. `settle`: `disableMotion`, `document.fonts.ready` если доступно, `requestAnimationFrame` двойной через `page.evaluate`. Не ждать networkidle: внешних сетей нет, а userscript может держать таймеры.
3. `capture`:
   - `name` прогнать через каталожный `shotFileName` логику (импорт из `catalog.ts`);
   - каталог `ui-test/output/screenshots/<projectName>/`, `projectName` из `test.info().project.name`; неизвестный project → ошибка `Неизвестный проект скриншота`;
   - `mode` по умолчанию: для имён, где открыта панель (`settings-open`, `search-hit`, `search-empty`, `logged-in-settings-open`), использовать `viewport`; для остальных `fullPage`;
   - `page.screenshot({ path, fullPage: mode==="fullPage", animations: "disabled" })`;
   - вернуть абсолютный путь.
4. `shot` в фикстуре вызывает `settle` затем `capture`.
5. Скрин не аттачить в HTML-report Playwright (`screenshot: "only-on-failure"` остаётся только для падений).
6. Перед прогоном каталог скриншотов проекта очищать в globalSetup этапа 5, не внутри каждого `capture`.

Тесты vitest для чистой части (вынести выбор mode в функцию):

```ts
export function defaultCaptureMode(name: string): CaptureMode;
```

- `defaultCaptureMode_панель_viewport`;
- `defaultCaptureMode_закрытая_кнопка_fullPage`;
- `defaultCaptureMode_иконка_rutracker_fullPage`;
- `shotFileName_через_capture_отклоняет_плохое_имя` — если capture валидирует имя.

Проверка:
`npx vitest run ui-test/helpers/capture.test.ts`.

### Задача 4.3. Галерея HTML

- [x] Готово

Параллельно: нет, после 4.2.

Файлы: `ui-test/reporters/gallery.ts`, `ui-test/scripts/assert-gallery.mjs`, `ui-test/scripts/assert-gallery.test.ts`.

Что сделать: после прогона собрать одну страницу со всеми PNG и проверить полноту каталога.

Код репортера Playwright:

```ts
import type { Reporter } from "@playwright/test/reporter";

export default class GalleryReporter implements Reporter {
  onEnd(): Promise<void> | void;
}
```

Как работает галерея:

1. Читает PNG из `ui-test/output/screenshots/desktop` и `.../mobile`.
2. Пишет `index.html` на русском: заголовок `Shikimori Tweaks — галерея UI`, таблица имя / desktop / mobile, картинки относительными путями.
3. Нет ни одного PNG → всё равно пишет HTML с текстом `Скриншотов нет`.
4. Не встраивать base64. Не ходить в сеть.

`assert-gallery.mjs`:

1. Для каждого `name` из каталога проверить файл `desktop/<name>.png` и `mobile/<name>.png`.
2. Размер файла `> 1000` байт.
3. Лишние PNG не валят прогон, печатают предупреждение.
4. Нет файла → `exit 1` и список дыр.
5. Каталог имён читать из заранее записанного `ui-test/output/catalog-names.json`, который пишет галерея или globalSetup. Чтобы не импортировать TS из mjs без сборки: продублировать список имён в `ui-test/catalog-names.json` на этапе 4.3, содержимое = `UI_SHOT_NAMES`. `catalog.test.ts` дополнить тестом `catalog-names.json_совпадает_с_UI_SHOT_NAMES`. Файл `ui-test/catalog-names.json` создать в этой задаче.

Тесты:

- `assertGallery_находит_дыру`;
- `assertGallery_маленький_файл`;
- `assertGallery_полный_набор_ok` (временный каталог внутри `ui-test/.runtime/gallery-test`);
- `catalog-names.json_совпадает_с_UI_SHOT_NAMES`.

Проверка:
`npx vitest run ui-test/scripts/assert-gallery.test.ts ui-test/catalog.test.ts`.

Этап 4 готов, когда:

- `npm run check` зелёная;
- typecheck видит helpers;
- vitest по capture и gallery зелёный.

Коммит: `feat(ui-test): скриншоты, helpers UI и галерея`.

---

## Этап 5. Playwright config, воркеры, globalSetup

- [x] Готово
Решение (этап 5): build-userscript.mjs на Windows спавнит npm через shell, иначе spawnSync npm ENOENT не находит npm.cmd.

Параллельно: нет.

Файлы: `ui-test/playwright.config.ts`, `ui-test/global-setup.ts`, `ui-test/global-teardown.ts`, `package.json` только скрипты `test:ui`, `test:ui:headed`, `test:ui:parallel`, `test:ui:list`.

Что сделать: рабочий конфиг изолированного параллельного прогона.

`ui-test/global-setup.ts`:

1. `loadUiTestEnv`.
2. Создать `runtimeDir`, `outputDir`, очистить `screenshotsDir` и `reportDir`.
3. Запустить `node ui-test/scripts/build-userscript.mjs`.
4. Проверить, что TCP `standPort` на `127.0.0.1` свободен. Занят → ошибка `Порт стенда занят` без убийства процесса.
5. Поднять `ui-test/stand/server.mjs` дочерним процессом, дождаться `/health` до 15 с. PID писать в `ui-test/.runtime/stand.pid`. Логи стенда — `ui-test/.runtime/stand.log`.
6. Playwright-тесты всё равно ходят через route на origin shikimori.io. Стенд нужен как health-check изоляции и для ручного `test:ui:stand`. Если стенд не поднялся — прогон не стартует.

`ui-test/global-teardown.ts`:

1. Прочитать pid, остановить только этот дочерний процесс стенда.
2. На Windows останавливать дерево этого pid. Чужие node не трогать.
3. Удалить pid-файл.

`playwright.config.ts`:

- `testDir`: `ui-test/tests`
- `outputDir`: `ui-test/output/test-results`
- `fullyParallel: true`
- `forbidOnly: !!process.env.CI`
- `retries: CI ? 1 : 0`
- `workers`: из `resolveWorkers`
- `timeout: 45_000`, `expect.timeout: 10_000`
- `globalSetup` / `globalTeardown`
- reporter: `list`, `html` в `reportDir` с `open: "never"`, галерея
- `use.baseURL`: не обязателен, спеки открывают полный origin
- `locale: "ru-RU"`, `timezoneId: "UTC"`
- `screenshot: "only-on-failure"`, `video: "off"`, `trace: "on-first-retry"`
- `ignoreHTTPSErrors: true` на случай если какой-то запрос всё же пойдёт на стенд; основной путь — fulfill
- проекты: только `desktop` и `mobile`, без отдельного setup-проекта (логина нет)
- desktop: `viewport 1440×900`, `Desktop Chrome`
- mobile: `devices["Pixel 7"]`
- `webServer` не использовать: сервер поднимает globalSetup, чтобы контролировать pid
- браузер: Chromium из Playwright

Скрипты:

```json
"test:ui": "playwright test -c ui-test/playwright.config.ts",
"test:ui:headed": "cross-env не добавлять; UI_TEST_HEADED=1 задавать через команду ОС нельзя кроссплатформенно без пакета. Сделать ui-test/scripts/run.mjs, который выставляет env и вызывает playwright. test:ui:headed = node ui-test/scripts/run.mjs --headed",
"test:ui:parallel": "node ui-test/scripts/run.mjs --workers 8",
"test:ui:list": "playwright test -c ui-test/playwright.config.ts --list"
```

Файл `ui-test/scripts/run.mjs` создать в этом этапе. Он:

- `--headed` → `UI_TEST_HEADED=1` и `playwright test ... --headed`;
- `--workers N` → `UI_TEST_WORKERS=N`;
- прочие аргументы пробросить в playwright;
- не ставит `reuseExistingServer`.

Спеки пока skip-заглушки: `test:ui:list` должен перечислить файлы. Полный `test:ui` на skip допустим и зелёный.

Проверка:
`npm run test:ui:list` показывает шесть spec-файлов; `npm run test:ui` завершается успешно на skip; после прогона существует `ui-test/.runtime` и порт `18733` свободен.

Этап 5 готов, когда:

- `npm run check` зелёная;
- `npm run test:ui:list` зелёная;
- `npm run test:ui` зелёная на skip-заглушках;
- стенд после прогона не остаётся висеть.

Коммит: `feat(ui-test): playwright config и параллельные воркеры`.

---

## Этап 6. Спеки всех поверхностей

Шесть задач, каждая пишет свой spec. Можно одновременно. Общие helpers не менять. Если helper не хватает — самая осторожная правка только своего spec через локальные шаги, helper не трогать; дыру helper записать в журнал и обойти в spec минимальным `page.locator`.

Общие правила спеков:

- импорт `{ test, expect }` из `../helpers/fixtures`;
- `test.describe.configure({ mode: "parallel" })`;
- в начале `openFixture`;
- лёгкие `expect` видимости, без дублирования unit-тестов `src/`;
- каждый обязательный кадр из каталога снимается `shot("<name>")` ровно в одном spec;
- после сценария проверить `networkLog`: не должно быть запросов, которые ушли бы во внешнюю сеть успешно; abort чужих URL допустим, если страница их инициировала; если userscript сам открыл внешний URL — тест падает;
- `window.open` rutracker в клик-тесте перехватывать `page.addInitScript` недостаточно после inject; в спеке rutracker повесить `page.evaluate` нельзя до загрузки. В `rutracker-search.spec.ts` перед `openFixture` вызвать `page.addInitScript(() => { window.open = ((url) => { (window as unknown as { __uitestOpened?: string }).__uitestOpened = String(url); return null; }) as typeof window.open; })`. InitScript userscript уже стоит на context; дополнительный initScript страницы выполняется тоже до скриптов документа. Порядок: сначала context init userscript, затем page init — зафиксировать в журнале, если порядок окажется иным, и проверять `__uitestOpened`.

### Задача 6.1. Изоляция

- [x] Готово

Параллельно: да, с 6.2–6.6.

Файлы: `ui-test/tests/isolation.spec.ts`.

Что сделать: доказать, что стенд не ходит наружу и не зависит от `5173`.

Сценарии:

1. `openFixture({ path: "/" })` → `location.hostname === "shikimori.io"`, кнопка настроек видна.
2. Попытка `page.goto("https://rutracker.org/")` завершается ошибкой навигации или abort; живой HTML трекера не появляется.
3. В HTML фикстуры нет строки `csrf`.
4. `GET http://127.0.0.1:18733/health` из Node в тесте (через `request` fixture Playwright на стенд) возвращает `ok`. Это loopback health, не страница.
5. Тест не открывает `https://127.0.0.1:5173`.

Скрины в этом файле не снимать.

Проверка:
`npx playwright test -c ui-test/playwright.config.ts ui-test/tests/isolation.spec.ts`.

### Задача 6.2. Панель настроек

- [x] Готово

Параллельно: да, с 6.1, 6.3–6.6.

Файлы: `ui-test/tests/settings-panel.spec.ts`.

Что сделать: все кадры surface `settings-panel` и связанные проверки.

Сценарии и кадры:

1. home light: открыть панель, видны заголовок `Shikimori Tweaks`, поиск, группа `Интерфейс`, тумблер `Поиск на Rutracker`, версия `v` + версия из `package.json`. Кадр `11-home-settings-open`.
2. поиск `rutracker` — строка видна, счётчик вида `1/1`. Кадр `12-home-settings-search-hit`.
3. поиск `нет-такой-функции` — текст `Ничего не найдено`. Кадр `13-home-settings-search-empty`.
4. home dark open. Кадр `14-home-settings-open-dark`.
5. logged-in home open. Кадр `16-home-logged-in-settings-open`.
6. animes open. Кадр `21-animes-settings-open`.
7. anime open. Кадр `31-anime-settings-open`.
8. anime dark open. Кадр `32-anime-settings-open-dark`.
9. other open. Кадр `41-other-settings-open`.
10. закрытие крестиком, Escape, клик снаружи — без отдельных кадров, `expect` что `is-open` снят.
11. повторный заход на `/` не плодит вторую кнопку.

Проверка:
`npx playwright test -c ui-test/playwright.config.ts ui-test/tests/settings-panel.spec.ts`.

### Задача 6.3. Rutracker

- [x] Готово

Параллельно: да, с 6.1, 6.2, 6.4–6.6.

Файлы: `ui-test/tests/rutracker-search.spec.ts`.

Что сделать: иконка, отсутствие иконки, клик без выхода в сеть.

Сценарии:

1. anime light: иконка видна, `alt=Rutracker`. Кадр `30-anime-rutracker-icon`.
2. клик по иконке: `__uitestOpened` содержит `https://rutracker.org/forum/tracker.php?nm=` и encoded ромадзи. Новая вкладка живого трекера не открывается.
3. выключить тумблер `Поиск на Rutracker`, дождаться reload, иконки нет, кнопка настроек есть. Кадр `33-anime-rutracker-disabled`.
4. home и animes: иконки нет.

Кадры закрытых страниц с иконкой/без — в 6.4, здесь только свои два кадра из списка.

Проверка:
`npx playwright test -c ui-test/playwright.config.ts ui-test/tests/rutracker-search.spec.ts`.

### Задача 6.4. Каркас страниц

- [x] Готово

Параллельно: да, с 6.1–6.3, 6.5, 6.6.

Файлы: `ui-test/tests/pages.spec.ts`.

Что сделать: закрытые состояния и края.

Кадры:

- `10-home-settings-closed`
- `15-home-settings-closed-dark`
- `20-animes-settings-closed`
- `40-other-settings-closed`
- `60-edge-no-footer-settings` — кнопка есть, лежит в `body`
- `61-edge-anime-no-header` — иконки нет, кнопка настроек есть

На каталоге проверить наличие двух `article.c-column.b-catalog_entry`. На other `detectPage` для фич: rutracker не монтируется.

Проверка:
`npx playwright test -c ui-test/playwright.config.ts ui-test/tests/pages.spec.ts`.

### Задача 6.5. Turbolinks

- [x] Готово

Параллельно: да, с 6.1–6.4, 6.6.

Файлы: `ui-test/tests/turbolinks.spec.ts`.

Что сделать: переход без полной перезагрузки userscript.

1. Открыть `/turbolinks`, дождаться кнопки настроек.
2. `clickTurbolinksAnime`.
3. `body.id === "animes_show"`, иконка rutracker появилась, кнопка настроек одна.
4. Кадр `50-turbolinks-home-to-anime`.
5. Открыть панель — она работает.

Проверка:
`npx playwright test -c ui-test/playwright.config.ts ui-test/tests/turbolinks.spec.ts`.

### Задача 6.6. Coverage walk

- [x] Готово
Решение (этап 6): coverage не ждёт видимости закрытой панели (панель скрыта до is-open). Кадры 60/61 edge снимает pages.spec.ts.

Параллельно: да, с 6.1–6.5.

Файлы: `ui-test/tests/coverage.spec.ts`.

Что сделать: один desktop-only обход без скринов.

- `test.skip(({ isMobile }) => isMobile)` или проверка `test.info().project.name !== "desktop"`.
- Пройти `/`, `/animes`, path аниме, `/forum`, `/logged-in`, `/no-footer`, `/anime-no-header`, `/turbolinks`.
- На каждой странице кнопка настроек видна, открывается, закрывается.
- Скрины не снимать: они уже есть в других файлах.

Проверка:
`npx playwright test -c ui-test/playwright.config.ts ui-test/tests/coverage.spec.ts`.

Этап 6 готов, когда:

- `npm run check` зелёная;
- `npm run test:ui` зелёная;
- `node ui-test/scripts/assert-gallery.mjs` зелёная;
- в `ui-test/output/screenshots/index.html` есть все имена каталога.

Коммит: `test(ui-test): спеки и скриншоты всех поверхностей`.

---

## Этап 7. Проверка полноты галереи в прогоне

- [x] Готово
Решение (этап 7): process.exitCode репортера Playwright перезаписывает, поэтому полноту галереи после прогона проверяет run.mjs через assert-gallery.mjs и ставит exit 1 при дыре. test:ui идёт через run.mjs.

Параллельно: нет.

Файлы: `ui-test/reporters/gallery.ts`, `package.json` скрипт `test:ui:gallery`, `ui-test/scripts/run.mjs` если нужно.

Что сделать: полный `test:ui` сам валит прогон, если каталог скринов дырявый.

Как работает:

1. GalleryReporter в `onEnd` вызывает ту же проверку, что `assert-gallery.mjs`. Дыра → статус прогона failed.
2. `"test:ui:gallery": "node ui-test/scripts/rebuild-gallery.mjs"`. Файл `ui-test/scripts/rebuild-gallery.mjs` создать: пересобрать `index.html` из уже лежащих PNG, браузер не запускать.
3. Повторный `assert-gallery` после полного прогона.

Проверка:
`npm run test:ui` и `npm run test:ui:gallery` и `node ui-test/scripts/assert-gallery.mjs`.

Этап 7 готов, когда все три команды зелёные и `npm run check` зелёная.

Коммит: `feat(ui-test): галерея валит прогон при дырах каталога`.

---

## Этап 8. CI

- [x] Готово

Параллельно: нет.

Файлы: `.github/workflows/ui.yml`. Существующий `.github/workflows/ci.yml` не менять: релизный контур трогать нельзя.

Что сделать: отдельный workflow UI-стенда.

Как работает `ui.yml`:

- `on: push` веток `main`/`master`, `pull_request`, `workflow_dispatch`
- `permissions: contents: read`
- `concurrency` группа `ui-${{ github.ref }}`, `cancel-in-progress: true`
- job `ui` на `ubuntu-latest`, `timeout-minutes: 20`
- `actions/checkout` и `actions/setup-node` — те же SHA, что в `ci.yml`
- `node-version: "24"`, `cache: npm`
- `npm ci`
- `npx playwright install --with-deps chromium`
- `npm run test:ui`
- `node ui-test/scripts/assert-gallery.mjs`
- upload artifact `ui-screenshots` путь `ui-test/output/screenshots` `if-no-files-found: error`
- upload artifact `ui-playwright-report` путь `ui-test/output/report`
- секреты не используются
- job не публикует хаб и не собирает релиз

Проверка:
локально повторить шаги без `--with-deps`: `npx playwright install chromium` уже должен быть сделан; `npm run test:ui`. YAML прочитать глазами на совпадение SHA с `ci.yml`.

Этап 8 готов, когда: `npm run check` зелёная, локальный `npm run test:ui` зелёная, `ui.yml` валиден как YAML.

Коммит: `ci(ui-test): workflow скриншотов UI-стенда`.

---

## Этап 9. Документация и скил

- [x] Готово

Параллельно: нет.

Файлы:

- `docs/UI_TESTS.md`
- `README.md` — только новый подраздел про UI-стенд, остальной текст не переписывать
- `AGENTS.md` — короткий блок «UI-стенд»: команды, изоляция, запрет 5173 и живого сайта, путь галереи, скил
- `.cursor/skills/shikimori-ui-tests/SKILL.md`
- `.cursor/skills/shikimori-ui-tests/reference.md`

Что сделать: документация совпадает с кодом; агент по скилу умеет гонять стенд, смотреть галерею, добавлять кадр новой фичи.

`docs/UI_TESTS.md` разделы:

1. Цель: скриншоты UI userscript и лёгкие expect.
2. Установка: `npm ci`, `npm run test:ui:install`.
3. Команды: таблица всех `test:ui*`.
4. Изоляция: origin через route, порт стенда 18733, запрет 5173, `reuseExistingServer` нет, внешняя сеть abort.
5. Артефакты и пути.
6. Параллельность и env `UI_TEST_WORKERS`, `UI_TEST_STAND_PORT`, `UI_TEST_HEADED`.
7. Каталог поверхностей — таблица из задачи 1.2.
8. Как добавить фичу: фикстура если нужна новая разметка, spec, имя в `catalog.ts` и `catalog-names.json`, прогон, галерея.
9. Что стенд не делает: живой shikimori, Tampermonkey UI, pixel baseline, публикация.

Скил `SKILL.md`:

- frontmatter:
  - `name: shikimori-ui-tests`
  - `description`: третье лицо, WHAT+WHEN, триггеры: UI-стенд, test:ui, Playwright, скриншоты, галерея, ui-test, визуальная проверка панели настроек. До 1024 символов.
  - без `disable-model-invocation`, скил должен находиться по контексту UI-проверки этого репо.
- тело < 200 строк: когда запускать, команды, изоляция, как смотреть галерею, как добавить кадр, чего не делать.
- ссылка на `reference.md` одним уровнем.

`reference.md`: таблица файлов стенда, карта спеков, типичные сбои (порт занят, нет Chromium, нет dist, дыра каталога, внешний abort, кнопка не смонтировалась за 15 с на странице без footer), Windows-команды через npm scripts.

README: после таблицы скриптов разработки добавить UI-стенд в 10–20 строк.

Этап 9 готов, когда: `npm run check` и `npm run test:ui` зелёные; пути и команды в docs/скиле совпадают с `package.json`; в скиле нет плейсхолдеров.

Коммит: `docs(skills): UI-стенд и скил shikimori-ui-tests`.

---

## Этап 10. Ручная приёмка (делает владелец, не агент)

Нужны: Node.js 22.12+, установленный Chromium Playwright, возможность открыть локальный HTML. Живой shikimori.io и Tampermonkey для закрытия плана не обязательны.

Сборка: `npm run check`.

Запуск: `npm run test:ui:install` один раз, затем `npm run test:ui`. Открыть `ui-test/output/screenshots/index.html`. Для headed: `npm run test:ui:headed`. Для ручного стенда фикстур: `npm run test:ui:stand` и браузер на `http://127.0.0.1:18733/`.

- [x] Полный прогон зелёный, в галерее есть все имена из каталога в desktop и mobile;
- [x] На кадрах панели читаются заголовок, поиск, тумблер, версия; тёмная тема отличается от светлой;
- [x] На кадре аниме видна иконка Rutracker у крошек; на кадре disabled иконки нет;
- [x] Мобильные кадры: панель не обрезана безнадёжно, кнопка Настройки доступна;
- [x] Во время прогона `npm run dev` на 5173, если был запущен, продолжает работать;
- [x] Стенд не открывает живой shikimori.io (в логе route только fulfill/abort);
- [x] После прогона порт 18733 свободен;
- [!] CI workflow `ui.yml` на PR показывает артефакт галереи — локально не проверяется: нет push/PR в GitHub; workflow валиден, SHA совпадают с ci.yml;
- [x] Если какой-то кадр спорный — записать в журнал решений дату и имя кадра — спорных кадров не найдено.

---

## Журнал решений

Формат: дата, номер задачи, решение одной строкой.
