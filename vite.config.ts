import { defineConfig } from "vite";
import monkey from "vite-plugin-monkey";
import basicSsl from "@vitejs/plugin-basic-ssl";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "./package.json" with { type: "json" };

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
    },
  },
  server: {
    // HTTPS обязателен: shikimori.io — https, иначе mixed content блокирует entry.js.
    // Только localhost: открытый dev-сервер отдаёт исходники.
    // Для теста с телефона: npm run dev -- --host
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  plugins: [
    basicSsl(),
    // На document-start document.head === null: monkey ≥ 8 сам вешает entry и CSS
    // в head || documentElement (их issue #262)
    monkey({
      entry: "src/main.ts",
      userscript: {
        name: "Shikimori Tweaks",
        // Не менять после релиза: name + namespace — идентификатор скрипта в менеджере
        namespace: "shikimori-tweaks",
        version: pkg.version,
        description: "Улучшения интерфейса и UX Шикимори",
        match: ["https://shikimori.io/*"],
        icon: "https://shikimori.io/static/favicon.ico",
        grant: "none",
        noframes: true,
        "run-at": "document-start",
      },
      build: {
        fileName: "shikimori-tweaks.user.js",
      },
    }),
  ],
});
