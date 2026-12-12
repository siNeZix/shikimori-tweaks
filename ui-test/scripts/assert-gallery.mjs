// Проверка полноты галереи: каждый кадр каталога есть в desktop и mobile, размер > 1000 байт.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");

export function loadCatalogNames(catalogPath) {
  const raw = readFileSync(catalogPath, "utf8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("catalog-names.json должен быть массивом");
  return parsed;
}

export function assertGallery({ screenshotsDir, names }) {
  const missing = [];
  const tooSmall = [];
  const seen = new Set();
  for (const name of names) {
    for (const project of ["desktop", "mobile"]) {
      const filePath = path.join(screenshotsDir, project, `${name}.png`);
      if (!existsSync(filePath)) {
        missing.push(`${project}/${name}.png`);
        continue;
      }
      seen.add(`${project}/${name}`);
      if (statSync(filePath).size <= 1000) {
        tooSmall.push(`${project}/${name}.png`);
      }
    }
  }
  const extras = [];
  for (const project of ["desktop", "mobile"]) {
    const dir = path.join(screenshotsDir, project);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".png")) continue;
      const name = file.slice(0, -4);
      if (!names.includes(name)) extras.push(`${project}/${file}`);
    }
  }
  return { missing, tooSmall, extras };
}

export function main(argv = process.argv.slice(2)) {
  const screenshotsDir =
    argv.find((a) => a.startsWith("--screenshots-dir="))?.slice("--screenshots-dir=".length) ??
    path.join(repoRoot, "ui-test", "output", "screenshots");
  const catalogPath =
    argv.find((a) => a.startsWith("--catalog="))?.slice("--catalog=".length) ??
    path.join(repoRoot, "ui-test", "catalog-names.json");
  const names = loadCatalogNames(catalogPath);
  const { missing, tooSmall, extras } = assertGallery({ screenshotsDir, names });
  for (const extra of extras) {
    console.warn(`Лишний скриншот в галерее: ${extra}`);
  }
  const problems = [...missing, ...tooSmall];
  if (problems.length > 0) {
    console.error("Неполная галерея UI:");
    for (const p of missing) console.error(`  нет файла: ${p}`);
    for (const p of tooSmall) console.error(`  слишком маленький файл: ${p}`);
    return 1;
  }
  console.log(`Галерея полная: ${names.length} кадров x 2 проекта`);
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  process.exitCode = main();
}
