// Стабильные PNG-скриншоты стенда: без анимаций, в каталог проекта Playwright.
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { loadUiTestEnv } from "../env";
import { shotFileName } from "../catalog";

export type CaptureMode = "viewport" | "fullPage";

const VIEWPORT_MARKERS = ["settings-open", "search-hit", "search-empty", "logged-in-settings-open"];

export function defaultCaptureMode(name: string): CaptureMode {
  return VIEWPORT_MARKERS.some((marker) => name.includes(marker)) ? "viewport" : "fullPage";
}

export async function disableMotion(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (document.getElementById("shiki-tw-uitest-motion")) return;
    const style = document.createElement("style");
    style.id = "shiki-tw-uitest-motion";
    style.textContent =
      "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";
    (document.head ?? document.documentElement).appendChild(style);
  });
}

export async function settle(page: Page): Promise<void> {
  await disableMotion(page);
  await page.evaluate(async () => {
    try {
      await (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
    } catch {
      /* fonts недоступны */
    }
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  });
}

const PROJECTS: Record<string, true> = { desktop: true, mobile: true };

export async function capture(page: Page, name: string, projectName?: string, mode?: CaptureMode): Promise<string> {
  const fileName = shotFileName(name);
  const project = projectName ?? "desktop";
  if (!PROJECTS[project]) {
    throw new Error("Неизвестный проект скриншота");
  }
  const env = loadUiTestEnv();
  const dir = path.join(env.screenshotsDir, project);
  mkdirSync(dir, { recursive: true });
  const fullPath = path.join(dir, fileName);
  const chosen = mode ?? defaultCaptureMode(name);
  await page.screenshot({
    path: fullPath,
    fullPage: chosen === "fullPage",
    animations: "disabled",
  });
  return fullPath;
}
