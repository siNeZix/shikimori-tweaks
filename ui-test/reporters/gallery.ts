// Репортер галереи Playwright: собирает index.html из PNG после прогона.
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Reporter } from "@playwright/test/reporter";
import { loadUiTestEnv } from "../env";
import { UI_SHOT_NAMES } from "../catalog";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildGalleryHtml(screenshotsDir: string): string {
  const rows: string[] = [];
  let any = false;
  for (const name of UI_SHOT_NAMES) {
    const cells: string[] = [];
    for (const project of ["desktop", "mobile"] as const) {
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
  return [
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
}

export function writeGallery(screenshotsDir: string): string {
  mkdirSync(screenshotsDir, { recursive: true });
  const galleryPath = path.join(screenshotsDir, "index.html");
  writeFileSync(galleryPath, buildGalleryHtml(screenshotsDir), "utf8");
  return galleryPath;
}

export function findGalleryProblems(screenshotsDir: string): string[] {
  const problems: string[] = [];
  for (const name of UI_SHOT_NAMES) {
    for (const project of ["desktop", "mobile"] as const) {
      const filePath = path.join(screenshotsDir, project, `${name}.png`);
      if (!existsSync(filePath)) {
        problems.push(`нет файла: ${project}/${name}.png`);
      } else {
        const stat = statSync(filePath);
        if (!stat.isFile() || stat.size <= 1000) {
          problems.push(`файл пуст или мал: ${project}/${name}.png`);
        }
      }
    }
  }
  return problems;
}

export default class GalleryReporter implements Reporter {
  async onEnd(): Promise<{ status: "failed" } | undefined> {
    const env = loadUiTestEnv();
    writeGallery(env.screenshotsDir);
    // Полноту каталога требуем только у полного прогона: частичный запуск
    // одного спека по построению не даёт все кадры. run.mjs делает ту же
    // проверку результатом процесса для npm-скриптов.
    const isFilteredRun = process.argv.some((arg) => arg.endsWith(".spec.ts")) || process.argv.includes("--list");
    if (isFilteredRun) return undefined;
    const problems = findGalleryProblems(env.screenshotsDir);
    if (problems.length > 0) {
      console.error("Неполная галерея UI:");
      for (const problem of problems) console.error(`  ${problem}`);
      return { status: "failed" };
    }
    return undefined;
  }
}
