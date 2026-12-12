import { spawn } from "node:child_process";
import { once } from "node:events";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fixtureForPath, normalizeStandPath } from "./routes";

const here = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(here, "server.mjs");

function httpGet(port: number, urlPath: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: urlPath }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c: string) => { body += c; });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("error", reject);
  });
}

async function startStand(port: number) {
  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, UI_TEST_STAND_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr.setEncoding("utf8");
  let stderr = "";
  child.stderr.on("data", (chunk: string) => { stderr += chunk; });
  const deadline = Date.now() + 15000;
  for (;;) {
    try {
      const res = await httpGet(port, "/health");
      if (res.status === 200) break;
    } catch { /* retry */ }
    if (Date.now() > deadline) {
      child.kill();
      throw new Error(`Стенд не поднялся: ${stderr}`);
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return child;
}

describe("маршруты стенда", () => {
  it("normalizeStandPath_корень_и_query", () => {
    expect(normalizeStandPath("/")).toBe("/");
    expect(normalizeStandPath("")).toBe("/");
    expect(normalizeStandPath("/?color=dark")).toBe("/");
    expect(normalizeStandPath("/animes?x=1#y")).toBe("/animes");
  });

  it("normalizeStandPath_хвостовой_слэш", () => {
    expect(normalizeStandPath("/animes/")).toBe("/animes");
    expect(normalizeStandPath("//animes//")).toBe("/animes");
  });

  it("fixtureForPath_известные_страницы", () => {
    expect(fixtureForPath("/")?.file).toBe("home.html");
    expect(fixtureForPath("/animes")?.file).toBe("animes.html");
    expect(fixtureForPath("/forum")?.file).toBe("other.html");
    expect(fixtureForPath("/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season")?.file).toBe("anime.html");
    expect(fixtureForPath("/turbolinks")?.file).toBe("turbolinks.html");
  });

  it("fixtureForPath_неизвестный_null", () => {
    expect(fixtureForPath("/nope")).toBeNull();
  });

  it("fixtureForPath_site_css", () => {
    const route = fixtureForPath("/site.css");
    expect(route?.file).toBe("site.css");
    expect(route?.contentType).toContain("text/css");
  });

  it("server_health_ok", { timeout: 30000 }, async () => {
    const child = await startStand(18743);
    try {
      const res = await httpGet(18743, "/health");
      expect(res.status).toBe(200);
      expect(res.body).toBe("ok");
    } finally {
      child.kill();
      await once(child, "exit").catch(() => {});
    }
  });

  it("server_html_color_dark_меняет_атрибут", { timeout: 30000 }, async () => {
    const child = await startStand(18744);
    try {
      const res = await httpGet(18744, "/?color=dark");
      expect(res.status).toBe(200);
      expect(res.body).toContain('data-color-mode="dark"');
      expect(res.body).not.toContain('data-color-mode="light"');
    } finally {
      child.kill();
      await once(child, "exit").catch(() => {});
    }
  });

  it("server_unknown_404", { timeout: 30000 }, async () => {
    const child = await startStand(18745);
    try {
      const res = await httpGet(18745, "/unknown-page");
      expect(res.status).toBe(404);
    } finally {
      child.kill();
      await once(child, "exit").catch(() => {});
    }
  });

  it("server_dotdot_400", { timeout: 30000 }, async () => {
    const child = await startStand(18746);
    try {
      const res = await httpGet(18746, "/../secret");
      expect(res.status).toBe(400);
    } finally {
      child.kill();
      await once(child, "exit").catch(() => {});
    }
  });

  it("server_занятый_порт_exit_1", { timeout: 30000 }, async () => {
    const first = await startStand(18747);
    try {
      const second = spawn(process.execPath, [serverPath], {
        env: { ...process.env, UI_TEST_STAND_PORT: "18747" },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stderr = "";
      second.stderr.setEncoding("utf8");
      second.stderr.on("data", (c: string) => { stderr += c; });
      const [code] = await once(second, "exit");
      expect(code).toBe(1);
      expect(stderr).toContain("уже занят");
    } finally {
      first.kill();
      await once(first, "exit").catch(() => {});
    }
  });
});
