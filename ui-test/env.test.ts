import { describe, expect, it } from "vitest";
import {
  isForbiddenPort,
  loadUiTestEnv,
  readStackDefaults,
  resolveStandPort,
  resolveWorkers,
} from "./env";

describe("env стенда", () => {
  it("readStackDefaults_читает_порт_и_хост", () => {
    const d = readStackDefaults();
    expect(d.standHost).toBe("127.0.0.1");
    expect(Number(d.standPort)).toBeGreaterThan(0);
    expect(readStackDefaults({ standPort: "19000", standHost: "127.0.0.1" })).toEqual({
      standPort: "19000",
      standHost: "127.0.0.1",
    });
  });

  it("readStackDefaults_битый_json", () => {
    expect(() => readStackDefaults("мусор")).toThrow("В stack-defaults.json нужны");
    expect(() => readStackDefaults({})).toThrow("В stack-defaults.json нужны");
    expect(() => readStackDefaults(null)).toThrow("В stack-defaults.json нужны");
  });

  it("resolveStandPort_из_env", () => {
    expect(resolveStandPort({ UI_TEST_STAND_PORT: "19001" }, { standPort: "18733" })).toBe(19001);
  });

  it("resolveStandPort_из_defaults", () => {
    expect(resolveStandPort({}, { standPort: "18733" })).toBe(18733);
  });

  it("resolveStandPort_отклоняет_5173", () => {
    expect(() => resolveStandPort({ UI_TEST_STAND_PORT: "5173" })).toThrow("занят разработкой");
  });

  it("resolveStandPort_отклоняет_ноль_и_мусор", () => {
    expect(() => resolveStandPort({ UI_TEST_STAND_PORT: "0" })).toThrow("Некорректный порт");
    expect(() => resolveStandPort({ UI_TEST_STAND_PORT: "abc" })).toThrow("Некорректный порт");
    expect(() => resolveStandPort({ UI_TEST_STAND_PORT: "70000" })).toThrow("Некорректный порт");
  });

  it("isForbiddenPort_5173_и_4173", () => {
    expect(isForbiddenPort(5173)).toBe(true);
    expect(isForbiddenPort(4173)).toBe(true);
    expect(isForbiddenPort(18733)).toBe(false);
  });

  it("resolveWorkers_ci_равно_2", () => {
    expect(resolveWorkers({ CI: "true" }, 16)).toBe(2);
  });

  it("resolveWorkers_из_UI_TEST_WORKERS", () => {
    expect(resolveWorkers({ UI_TEST_WORKERS: "5" }, 16)).toBe(5);
  });

  it("resolveWorkers_отклоняет_0_и_9", () => {
    expect(() => resolveWorkers({ UI_TEST_WORKERS: "0" })).toThrow("целым от 1 до 8");
    expect(() => resolveWorkers({ UI_TEST_WORKERS: "9" })).toThrow("целым от 1 до 8");
    expect(() => resolveWorkers({ UI_TEST_WORKERS: "x" })).toThrow("целым от 1 до 8");
  });

  it("resolveWorkers_локально_не_больше_8", () => {
    expect(resolveWorkers({}, 64)).toBe(8);
    expect(resolveWorkers({}, 1)).toBe(2);
    expect(resolveWorkers({}, 3)).toBe(3);
  });

  it("loadUiTestEnv_пути_внутри_ui_test", () => {
    const env = loadUiTestEnv({});
    expect(env.origin).toBe("https://shikimori.io");
    expect(env.outputDir).toContain("ui-test");
    expect(env.screenshotsDir).toContain("screenshots");
    expect(env.reportDir).toContain("report");
    expect(env.runtimeDir).toContain(".runtime");
    expect(env.fixturesDir).toContain("fixtures");
    expect(env.userscriptPath).toContain("dist");
    expect(env.galleryPath).toContain("index.html");
    expect(env.standUrl).toBe(`http://127.0.0.1:${env.standPort}`);
    expect(env.headed).toBe(false);
    expect(loadUiTestEnv({ UI_TEST_HEADED: "1" }).headed).toBe(true);
  });

  it("loadUiTestEnv_отклоняет_чужой_standHost", () => {
    expect(() => loadUiTestEnv({ UI_TEST_STAND_HOST: "0.0.0.0" })).toThrow("только 127.0.0.1");
    expect(() => readStackDefaults({ standPort: "18733", standHost: "0.0.0.0" })).toThrow("только 127.0.0.1");
  });
});
