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

