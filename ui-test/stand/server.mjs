// Локальный HTTP-стенд фикстур: только 127.0.0.1, без внешней сети.
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, "..", "fixtures");
const repoRoot = path.resolve(here, "..", "..");

function readPort() {
  if (process.env.UI_TEST_STAND_PORT) return Number(process.env.UI_TEST_STAND_PORT);
  try {
    const raw = JSON.parse(readFileSync(path.join(repoRoot, "ui-test", "stack-defaults.json"), "utf8"));
    return Number(raw.standPort);
  } catch {
    return 18733;
  }
}

const ROUTES = new Map([
  ["/", ["home.html", "text/html; charset=utf-8"]],
  ["/animes", ["animes.html", "text/html; charset=utf-8"]],
  ["/animes/61316-re-zero-kara-hajimeru-isekai-seikatsu-4th-season", ["anime.html", "text/html; charset=utf-8"]],
  ["/forum", ["other.html", "text/html; charset=utf-8"]],
  ["/logged-in", ["home-logged-in.html", "text/html; charset=utf-8"]],
  ["/no-footer", ["home-no-footer.html", "text/html; charset=utf-8"]],
  ["/anime-no-header", ["anime-no-header.html", "text/html; charset=utf-8"]],
  ["/turbolinks", ["turbolinks.html", "text/html; charset=utf-8"]],
  ["/site.css", ["site.css", "text/css; charset=utf-8"]],
  ["/favicon.ico", ["favicon.ico", "image/png"]],
]);

function normalizeStandPath(urlPath) {
  let p = urlPath.split("?")[0].split("#")[0];
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p === "" ? "/" : p;
}

const port = readPort();
const host = "127.0.0.1";

const server = createServer((req, res) => {
  const rawUrl = req.url || "/";
  if (rawUrl.includes("..")) {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("bad path");
    console.error(`${req.method} ${rawUrl} 400`);
    return;
  }
  const url = new URL(rawUrl, `http://${host}`);
  const pathname = normalizeStandPath(url.pathname);

  if (pathname === "/health") {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.end("ok");
    console.error(`${req.method} ${pathname} 200`);
    return;
  }

  const route = ROUTES.get(pathname);
  if (!route) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
    console.error(`${req.method} ${pathname} 404`);
    return;
  }

  const [file, contentType] = route;
  if (pathname === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    console.error(`${req.method} ${pathname} 204`);
    return;
  }

  const filePath = path.join(fixturesDir, file);
  if (!filePath.startsWith(fixturesDir) || !existsSync(filePath)) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
    console.error(`${req.method} ${pathname} 404`);
    return;
  }

  let body = readFileSync(filePath, "utf8");
  if (contentType.startsWith("text/html") && url.searchParams.get("color") === "dark") {
    body = body.replaceAll('data-color-mode="light"', 'data-color-mode="dark"').replaceAll("data-color-mode=light", "data-color-mode=dark");
  }
  res.writeHead(200, { "content-type": contentType });
  res.end(body);
  console.error(`${req.method} ${pathname} 200`);
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error(`Порт стенда ${port} уже занят`);
    process.exit(1);
  }
  console.error(err);
  process.exit(1);
});

server.listen(port, host, () => {
  console.error(`stand listening on http://${host}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
