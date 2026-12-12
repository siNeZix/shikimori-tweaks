// Изоляция стенда: нет живого shikimori.io, нет зависимости от 5173.
import http from "node:http";
import { test, expect } from "../helpers/fixtures";
import { loadUiTestEnv } from "../env";
import { openFixture } from "../helpers/network";
import { waitForSettingsTrigger } from "../helpers/settings";

test.describe.configure({ mode: "parallel" });

function httpGetStand(urlPath: string): Promise<{ status: number; body: string }> {
  const env = loadUiTestEnv();
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: "127.0.0.1", port: env.standPort, path: urlPath, timeout: 5000 },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (c: string) => { body += c; });
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
      },
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("timeout")));
  });
}

test("origin shikimori.io, кнопка настроек видна", async ({ standPage }) => {
  await openFixture(standPage, { path: "/" });
  await waitForSettingsTrigger(standPage);
  const host = await standPage.evaluate(() => location.hostname);
  expect(host).toBe("shikimori.io");
});

test("rutracker.org не загружается живым HTML", async ({ standPage, networkLog }) => {
  await standPage.goto("https://rutracker.org/").catch(() => {});
  const html = await standPage.content().catch(() => "");
  expect(html).not.toContain("tracker.php");
  const okFulfill = networkLog.filter(
    (entry) => entry.url.includes("rutracker.org") && entry.action === "fulfill",
  );
  expect(okFulfill).toEqual([]);
});

test("в HTML фикстуры нет csrf", async ({ standPage }) => {
  await openFixture(standPage, { path: "/" });
  const html = await standPage.content();
  expect(html.toLowerCase()).not.toContain("csrf");
});

test("стенд health отвечает ok по loopback", async () => {
  const res = await httpGetStand("/health");
  expect(res.status).toBe(200);
  expect(res.body).toBe("ok");
});
