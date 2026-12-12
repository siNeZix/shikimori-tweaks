// Пересобирает index.html галереи из уже лежащих PNG, браузер не запускает.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");
const screenshotsDir = path.join(repoRoot, "ui-test", "output", "screenshots");
const catalogPath = path.join(repoRoot, "ui-test", "catalog-names.json");
const names = JSON.parse(readFileSync(catalogPath, "utf8"));

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

mkdirSync(screenshotsDir, { recursive: true });
const rows = [];
let any = false;
for (const name of names) {
  const cells = [];
  for (const project of ["desktop", "mobile"]) {
    const rel = `${project}/${name}.png`;
    const exists = existsSync(path.join(screenshotsDir, rel));
    if (exists) any = true;
    cells.push(
      exists
        ? `<a href="${escapeHtml(rel)}"><img src="${escapeHtml(rel)}" alt="${escapeHtml(name)}" loading="lazy"></a>`
        : "<span>нет</span>",
    );
  }
  rows.push(`<tr><td>${escapeHtml(name)}</td><td>${cells[0]}</td><td>${cells[1]}</td></tr>`);
}
const body = any
  ? `<table><thead><tr><th>Имя</th><th>desktop</th><th>mobile</th></tr></thead><tbody>${rows.join("\n")}</tbody></table>`
  : "<p>Скриншотов нет</p>";
const html = [
  "<!doctype html>",
  '<html lang="ru">',
  '<head><meta charset="utf-8"><title>Shikimori Tweaks — галерея UI</title>',
  "<style>body{font-family:system-ui,sans-serif;margin:16px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;vertical-align:top}img{max-width:480px;height:auto}</style>",
  "</head>",
  "<body>",
  "<h1>Shikimori Tweaks — галерея UI</h1>",
  body,
  "</body>",
  "</html>",
  "",
].join("\n");
const galleryPath = path.join(screenshotsDir, "index.html");
writeFileSync(galleryPath, html, "utf8");
console.log(`gallery rebuilt: ${galleryPath}`);
