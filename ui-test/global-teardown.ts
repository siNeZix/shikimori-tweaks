// Global teardown UI-стенда: остановить только свой дочерний процесс по PID из .runtime.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import type { FullConfig } from "@playwright/test";
import { loadUiTestEnv } from "./env";

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function stopPid(pid: number): void {
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
      return;
    } catch {
      /* уже мёртв */
    }
  }
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    /* уже мёртв */
  }
}

export default async function globalTeardown(_config: FullConfig): Promise<void> {
  const env = loadUiTestEnv();
  const pidPath = path.join(env.runtimeDir, "stand.pid");
  if (!existsSync(pidPath)) return;
  const raw = readFileSync(pidPath, "utf8").trim();
  const pid = Number(raw);
  if (Number.isInteger(pid) && pid > 0 && isAlive(pid)) {
    stopPid(pid);
  }
  rmSync(pidPath, { force: true });
}
