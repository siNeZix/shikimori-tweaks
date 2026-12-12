// Обёртка запуска UI-стенда: --headed / --workers без кросс-платформенного env.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");
const args = process.argv.slice(2);
const env = { ...process.env };
const pwArgs = ["test", "-c", path.join(repoRoot, "ui-test", "playwright.config.ts")];

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--headed") {
    env.UI_TEST_HEADED = "1";
    pwArgs.push("--headed");
  } else if (arg === "--workers") {
    const value = args[i + 1];
    if (value !== undefined) {
      env.UI_TEST_WORKERS = value;
      i += 1;
    }
  } else if (arg.startsWith("--workers=")) {
    env.UI_TEST_WORKERS = arg.slice("--workers=".length);
  } else {
    pwArgs.push(arg);
  }
}

const result = spawnSync("npx", ["playwright", ...pwArgs], {
  cwd: repoRoot,
  env,
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exitCode = result.status ?? 1;
