import { describe, expect, it, vi } from "vitest";
import { documentRoot, injectStyle, waitForElement } from "./dom";
import { useCleanDom } from "@/test/helpers";

useCleanDom();

describe("documentRoot", () => {
  it("возвращает <head>, если он есть", () => {
    expect(documentRoot()).toBe(document.head);
  });

  it("без <head> возвращает <html> и не создаёт head/body", () => {
    document.head.remove();
    document.body.remove();

    expect(documentRoot()).toBe(document.documentElement);
    injectStyle(".a{}", "shiki-test-no-head");

    expect(document.getElementById("shiki-test-no-head")?.parentElement).toBe(
      document.documentElement,
    );
    expect(document.querySelector("head")).toBeNull();
    expect(document.querySelector("body")).toBeNull();
  });
});

describe("injectStyle", () => {
  it("вставляет style и обновляет по id", () => {
    const first = injectStyle(".a{}", "shiki-test-style");
    expect(document.getElementById("shiki-test-style")).toBe(first);
    expect(first.textContent).toBe(".a{}");

    const second = injectStyle(".b{}", "shiki-test-style");
    expect(second).toBe(first);
    expect(first.textContent).toBe(".b{}");
    expect(document.querySelectorAll("#shiki-test-style")).toHaveLength(1);
  });
});

describe("waitForElement", () => {
  it("сразу резолвит существующий элемент", async () => {
    document.body.innerHTML = '<div id="ready"></div>';
    const el = await waitForElement("#ready", document, 100);
    expect(el?.id).toBe("ready");
  });

  it("возвращает null по таймауту", async () => {
    vi.useFakeTimers();
    const promise = waitForElement("#missing", document, 50);
    await vi.advanceTimersByTimeAsync(60);
    expect(await promise).toBeNull();
    vi.useRealTimers();
  });
});
