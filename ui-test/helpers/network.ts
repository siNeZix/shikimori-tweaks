// Сетевой замок стенда: браузер видит https://shikimori.io, ответы — только фикстуры.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { BrowserContext, Page, Route } from "@playwright/test";
import { fixtureForPath, normalizeStandPath } from "../stand/routes";

export type StandRequestLog = {
  url: string;
  action: "fulfill" | "abort";
};

export function isAllowedStandUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.hostname === "shikimori.io"
    );
  } catch {
    return false;
  }
}

export async function fulfillFixture(route: Route, fixturesDir: string): Promise<void> {
  const requestUrl = route.request().url();
  const parsed = new URL(requestUrl);
  const urlPath = normalizeStandPath(parsed.pathname);

  if (urlPath === "/favicon.ico") {
    await route.fulfill({ status: 204, body: "" });
    return;
  }

  const fixture = fixtureForPath(urlPath);
  if (!fixture) {
    await route.fulfill({
      status: 404,
      contentType: "text/plain; charset=utf-8",
      body: "not found",
    });
    return;
  }

  const filePath = path.join(fixturesDir, fixture.file);
  if (!existsSync(filePath)) {
    await route.fulfill({
      status: 404,
      contentType: "text/plain; charset=utf-8",
      body: "not found",
    });
    return;
  }

  let body: string | Buffer = readFileSync(filePath);
  if (
    fixture.contentType.startsWith("text/html") &&
    parsed.searchParams.get("color") === "dark"
  ) {
    body = (body as Buffer)
      .toString("utf8")
      .replaceAll('data-color-mode="light"', 'data-color-mode="dark"')
      .replaceAll("data-color-mode=light", "data-color-mode=dark");
  }

  await route.fulfill({ status: 200, contentType: fixture.contentType, body });
}

export async function installNetworkLock(
  context: BrowserContext,
  options: { fixturesDir: string; log?: StandRequestLog[] },
): Promise<void> {
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (!isAllowedStandUrl(url)) {
      options.log?.push({ url, action: "abort" });
      await route.abort("blockedbyclient");
      return;
    }
    options.log?.push({ url, action: "fulfill" });
    await fulfillFixture(route, options.fixturesDir);
  });
}

export async function injectUserscript(context: BrowserContext, userscriptPath: string): Promise<void> {
  if (!existsSync(userscriptPath)) {
    throw new Error("Userscript для UI-стенда не найден");
  }
  const content = readFileSync(userscriptPath, "utf8");
  await context.addInitScript({ content });
}

export async function openFixture(
  page: Page,
  input: { path: string; theme?: "light" | "dark" },
): Promise<void> {
  const standUrl = new URL(input.path, "https://shikimori.io");
  if (input.theme === "dark") standUrl.searchParams.set("color", "dark");
  await page.goto(standUrl.toString(), { waitUntil: "domcontentloaded" });
  await page.waitForSelector("body", { state: "attached" });
}
