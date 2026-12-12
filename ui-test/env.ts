// Порты, пути и воркеры UI-стенда.
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const UI_TEST_ORIGIN = "https://shikimori.io" as const;

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");

export const STAND_DEFAULTS: { standPort: string; standHost: string } = readStackDefaults();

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

export function readStackDefaults(raw?: unknown): { standPort: string; standHost: string } {
  let parsed: unknown = raw;
  if (parsed === undefined) {
    try {
      parsed = JSON.parse(readFileSync(path.join(here, "stack-defaults.json"), "utf8")) as unknown;
    } catch {
      throw new Error("Не удалось прочитать ui-test/stack-defaults.json");
    }
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("В stack-defaults.json нужны standPort и standHost");
  }
  const record = parsed as Record<string, unknown>;
  if (typeof record.standPort !== "string" || typeof record.standHost !== "string") {
    throw new Error("В stack-defaults.json нужны standPort и standHost");
  }
  if (record.standHost !== "127.0.0.1") {
    throw new Error("Стенд слушает только 127.0.0.1");
  }
  return { standPort: record.standPort, standHost: record.standHost };
}

export function isForbiddenPort(port: number): boolean {
  return port === 5173 || port === 4173;
}

export function resolveStandPort(
  env: NodeJS.ProcessEnv = process.env,
  defaults: { standPort: string } = readStackDefaults(),
): number {
  const raw = env.UI_TEST_STAND_PORT ?? defaults.standPort;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535 || String(raw).trim() === "" || !/^\d+$/.test(String(raw).trim())) {
    throw new Error("Некорректный порт стенда");
  }
  if (isForbiddenPort(port)) {
    throw new Error(`Порт ${port} занят разработкой, выберите другой UI_TEST_STAND_PORT`);
  }
  return port;
}

export function resolveWorkers(env: NodeJS.ProcessEnv = process.env, cpuCount: number = os.cpus().length): number {
  const raw = env.UI_TEST_WORKERS;
  if (raw !== undefined && raw !== "") {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 8 || !/^\d+$/.test(raw.trim())) {
      throw new Error("UI_TEST_WORKERS должен быть целым от 1 до 8");
    }
    return n;
  }
  if (env.CI === "true") return 2;
  const cpus = Math.max(1, Math.floor(cpuCount) || 1);
  return Math.max(2, Math.min(8, cpus));
}

export function loadUiTestEnv(env: NodeJS.ProcessEnv = process.env): UiTestEnv {
  const defaults = readStackDefaults();
  const standHost = env.UI_TEST_STAND_HOST ?? defaults.standHost;
  if (standHost !== "127.0.0.1") {
    throw new Error("Стенд слушает только 127.0.0.1");
  }
  const standPort = resolveStandPort(env, defaults);
  const join = (...parts: string[]) => path.join(repoRoot, ...parts);
  return {
    origin: UI_TEST_ORIGIN,
    standHost,
    standPort,
    standUrl: `http://127.0.0.1:${standPort}`,
    workers: resolveWorkers(env),
    headed: env.UI_TEST_HEADED === "1",
    outputDir: join("ui-test", "output"),
    screenshotsDir: join("ui-test", "output", "screenshots"),
    reportDir: join("ui-test", "output", "report"),
    runtimeDir: join("ui-test", ".runtime"),
    fixturesDir: join("ui-test", "fixtures"),
    userscriptPath: join("dist", "shikimori-tweaks.user.js"),
    galleryPath: join("ui-test", "output", "screenshots", "index.html"),
  };
}
