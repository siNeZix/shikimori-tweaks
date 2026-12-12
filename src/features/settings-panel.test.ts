import { describe, expect, it, vi } from "vitest";
import { settingsPanel } from "./settings-panel";
import { LIGHT_FALLBACK_TOKENS_FOR_TEST } from "@/theme/tokens";
import { useCleanDom } from "@/test/helpers";

useCleanDom();

function mountSiteChrome(): void {
  document.body.innerHTML = `
    <section class="l-page">
      <footer class="l-footer">
        <div class="copyright">&copy; shikimori.io</div>
        <div class="links">
          <a class="terms" href="/terms">Соглашение</a>
          <a class="sitemap" href="/sitemap">Карта сайта</a>
        </div>
      </footer>
    </section>
  `;
}

describe("settings-panel", () => {
  it("ставит кнопку в l-footer рядом со ссылками", async () => {
    mountSiteChrome();
    await settingsPanel.run();

    const root = document.getElementById("shikimori-tweaks-settings");
    const footer = document.querySelector("footer.l-footer");
    const links = footer?.querySelector(".links");

    expect(root).toBeTruthy();
    expect(footer?.contains(root)).toBe(true);
    expect(links?.contains(root)).toBe(true);
    expect(links?.lastElementChild).toBe(root);
    expect(root?.querySelector(".shiki-tw-trigger")?.textContent).toBe(
      "Настройки",
    );
  });

  it("не дублирует кнопку при повторном запуске", async () => {
    mountSiteChrome();
    await settingsPanel.run();
    await settingsPanel.run();

    expect(document.querySelectorAll("#shikimori-tweaks-settings")).toHaveLength(
      1,
    );
  });

  it("открывает и закрывает панель", async () => {
    mountSiteChrome();
    await settingsPanel.run();

    const root = document.getElementById("shikimori-tweaks-settings");
    const trigger = root?.querySelector<HTMLButtonElement>(".shiki-tw-trigger");
    expect(trigger).toBeTruthy();

    trigger?.click();
    expect(root?.classList.contains("is-open")).toBe(true);
    expect(trigger?.getAttribute("aria-expanded")).toBe("true");

    root?.querySelector<HTMLButtonElement>(".shiki-tw-close")?.click();
    expect(root?.classList.contains("is-open")).toBe(false);
    expect(trigger?.getAttribute("aria-expanded")).toBe("false");
  });

  it("после turbolinks:load монтирует кнопку заново", async () => {
    mountSiteChrome();
    await settingsPanel.run();
    expect(document.getElementById("shikimori-tweaks-settings")).toBeTruthy();

    mountSiteChrome();
    expect(document.getElementById("shikimori-tweaks-settings")).toBeNull();

    document.dispatchEvent(new Event("turbolinks:load"));
    await vi.waitFor(() => {
      expect(document.getElementById("shikimori-tweaks-settings")).toBeTruthy();
    });

    const root = document.getElementById("shikimori-tweaks-settings");
    expect(document.querySelector("footer.l-footer .links")?.contains(root)).toBe(
      true,
    );
  });

  it("корень панели получает класс shiki-tw-root", async () => {
    mountSiteChrome();
    await settingsPanel.run();
    const root = document.getElementById("shikimori-tweaks-settings");
    expect(root?.classList.contains("shiki-tw-root")).toBe(true);
  });

  it("стиль панели использует токены shiki-tw и не содержит data-color-mode", async () => {
    mountSiteChrome();
    await settingsPanel.run();
    const css =
      document.getElementById("shikimori-tweaks-settings-style")?.textContent ??
      "";
    expect(css).toContain("--shiki-tw-bg");
    expect(css).toContain("--shiki-tw-text");
    expect(css).not.toContain("data-color-mode");
  });

  it("каждый var(--shiki-tw-*) в панели несёт светлый fallback", async () => {
    mountSiteChrome();
    await settingsPanel.run();
    const css =
      document.getElementById("shikimori-tweaks-settings-style")?.textContent ??
      "";
    const usages = css.matchAll(
      /var\((--shiki-tw-[a-z0-9-]+)(?:,\s*((?:[^()]|\([^()]*\)) *))?\)/g,
    );
    const localFallbacks: Record<string, string> = {
      "--shiki-tw-row-h": "2.15rem",
    };
    const bad: string[] = [];
    for (const [, name, fallback] of usages) {
      const expected =
        localFallbacks[name] ??
        LIGHT_FALLBACK_TOKENS_FOR_TEST[
          name as keyof typeof LIGHT_FALLBACK_TOKENS_FOR_TEST
        ];
      if (!fallback || fallback.trim() !== expected) {
        bad.push(`${name} => ${fallback ?? "(none)"} != ${expected}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("стиль панели содержит isolation и html.shiki-tw-force", async () => {
    mountSiteChrome();
    await settingsPanel.run();
    const css =
      document.getElementById("shikimori-tweaks-settings-style")?.textContent ??
      "";
    expect(css).toContain("html.shiki-tw-force");
    expect(css).toContain("letter-spacing: normal");
  });

  it("повторный run не плодит второй style панели", async () => {
    mountSiteChrome();
    await settingsPanel.run();
    await settingsPanel.run();
    expect(
      document.querySelectorAll("#shikimori-tweaks-settings-style"),
    ).toHaveLength(1);
  });
});
