// Гарантирует свежий dist/shikimori-tweaks.user.js перед прогоном стенда.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");
const distPath = path.join(repoRoot, "dist", "shikimori-tweaks.user.js");

function newestMtime(dir) {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      newest = Math.max(newest, newestMtime(full));
    } else if (entry.isFile()) {
      newest = Math.max(newest, statSync(full).mtimeMs);
    }
  }
  return newest;
}

function needsBuild() {
  if (!existsSync(distPath)) return true;
  const distMtime = statSync(distPath).mtimeMs;
  const sources = [
    path.join(repoRoot, "src"),
    path.join(repoRoot, "package.json"),
    path.join(repoRoot, "vite.config.ts"),
  ];
  for (const source of sources) {
    if (!existsSync(source)) continue;
    const mtime = statSync(source).isDirectory() ? newestMtime(source) : statSync(source).mtimeMs;
    if (mtime > distMtime) return true;
  }
  return false;
}

if (needsBuild()) {
  execFileSync("npm", ["run", "build"], {
    cwd: repoRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

if (!existsSync(distPath)) {
  console.error("Нет dist/shikimori-tweaks.user.js после сборки");
  process.exit(1);
}

console.log(`userscript ready: ${distPath}`);
