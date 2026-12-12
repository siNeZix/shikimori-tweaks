// Global setup UI-стенда: сборка userscript, чистка артефактов, подъём стенда, PID.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FullConfig } from "@playwright/test";
import { loadUiTestEnv, resolveStandPort } from "./env";

const here = path.dirname(fileURLToPath(import.meta.url));

function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => {
      server.close(() => resolve(true));
    });
  });
}

function httpGetStatus(port: number, urlPath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: urlPath, timeout: 3000 }, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("timeout")));
  });
}

async function waitHealth(port: number, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const status = await httpGetStatus(port, "/health");
      if (status === 200) return;
    } catch {
      /* retry */
    }
    if (Date.now() > deadline) {
      throw new Error("Стенд не поднялся за 15 секунд");
    }
    await new Promise((r) => setTimeout(r, 150));
  }
}

export default async function globalSetup(_config: FullConfig): Promise<void> {
  const env = loadUiTestEnv();
  mkdirSync(env.runtimeDir, { recursive: true });
  mkdirSync(env.outputDir, { recursive: true });
  mkdirSync(env.screenshotsDir, { recursive: true });
  mkdirSync(env.reportDir, { recursive: true });

  for (const dir of [env.screenshotsDir, env.reportDir]) {
    if (existsSync(dir)) {
      for (const entry of readdirSync(dir)) {
        rmSync(path.join(dir, entry), { recursive: true, force: true });
      }
    }
  }

  execFileSync(process.execPath, [path.join(here, "scripts", "build-userscript.mjs")], {
    cwd: path.resolve(here, ".."),
    stdio: "inherit",
  });

  const port = resolveStandPort();
  if (!(await isPortFree(port))) {
    throw new Error("Порт стенда занят");
  }

  const serverPath = path.join(here, "stand", "server.mjs");
  const logPath = path.join(env.runtimeDir, "stand.log");
  const logFd = openSync(logPath, "a");
  const child = spawn(process.execPath, [serverPath], {
    cwd: path.resolve(here, ".."),
    env: { ...process.env, UI_TEST_STAND_PORT: String(port) },
    stdio: ["ignore", logFd, logFd],
    detached: false,
  });
  writeFileSync(path.join(env.runtimeDir, "stand.pid"), String(child.pid ?? ""), "utf8");
  await waitHealth(port);
}
