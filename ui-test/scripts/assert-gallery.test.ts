import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error mjs без типов
import { assertGallery } from "./assert-gallery.mjs";
import { UI_SHOT_NAMES } from "../catalog";

function makeShot(root: string, project: string, name: string, size: number) {
  const dir = path.join(root, project);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${name}.png`), Buffer.alloc(size, 1));
}

describe("assert-gallery", () => {
  it("assertGallery_находит_дыру", () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "uitest-gallery-"));
    try {
      makeShot(tmp, "desktop", "10-home-settings-closed", 2000);
      const result = assertGallery({ screenshotsDir: tmp, names: ["10-home-settings-closed", "11-home-settings-open"] });
      expect(result.missing).toContain("mobile/10-home-settings-closed.png");
      expect(result.missing).toContain("desktop/11-home-settings-open.png");
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("assertGallery_маленький_файл", () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "uitest-gallery-"));
    try {
      makeShot(tmp, "desktop", "10-home-settings-closed", 10);
      makeShot(tmp, "mobile", "10-home-settings-closed", 2000);
      const result = assertGallery({ screenshotsDir: tmp, names: ["10-home-settings-closed"] });
      expect(result.tooSmall).toContain("desktop/10-home-settings-closed.png");
      expect(result.missing).toEqual([]);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("assertGallery_полный_набор_ok", () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "uitest-gallery-"));
    try {
      for (const name of UI_SHOT_NAMES) {
        makeShot(tmp, "desktop", name, 2000);
        makeShot(tmp, "mobile", name, 2000);
      }
      const result = assertGallery({ screenshotsDir: tmp, names: [...UI_SHOT_NAMES] });
      expect(result.missing).toEqual([]);
      expect(result.tooSmall).toEqual([]);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("catalog-names.json_совпадает_с_UI_SHOT_NAMES", () => {
    const filePath = path.resolve(__dirname, "..", "catalog-names.json");
    const parsed = JSON.parse(readFileSync(filePath, "utf8")) as string[];
    expect(parsed).toEqual([...UI_SHOT_NAMES]);
  });
});
