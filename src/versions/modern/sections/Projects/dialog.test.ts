import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { dimPage, flushFadeBack, wrapIndex } from "./dialog";

describe("wrapIndex", () => {
  it("moves forward and wraps at the end", () => {
    expect(wrapIndex(3, 0, false)).toBe(1);
    expect(wrapIndex(3, 2, false)).toBe(0);
  });

  it("moves backwards and wraps at the start", () => {
    expect(wrapIndex(3, 2, true)).toBe(1);
    expect(wrapIndex(3, 0, true)).toBe(2);
  });

  it("enters the trap from outside at the right end", () => {
    expect(wrapIndex(4, -1, false)).toBe(0);
    expect(wrapIndex(4, -1, true)).toBe(3);
  });

  it("reports an empty trap", () => {
    expect(wrapIndex(0, -1, false)).toBe(-1);
  });
});

describe("dimPage", () => {
  const setup = () => {
    const root = document.createElement("div");
    const page = document.createElement("main");
    page.style.transition = "transform 1s";
    const stage = document.createElement("canvas");
    const layer = document.createElement("div");
    root.append(page, stage, layer);
    return { root, page, stage, layer };
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("dims the page, keeps the stage and the layer, and puts everything back", () => {
    const { root, page, stage, layer } = setup();
    const restore = dimPage(root, layer, [stage], 200);
    expect(page.style.opacity).toBe("0");
    expect(page.hasAttribute("inert")).toBe(true);
    expect(stage.style.opacity).toBe("");
    expect(layer.hasAttribute("inert")).toBe(false);
    restore();
    expect(page.style.opacity).toBe("");
    expect(page.hasAttribute("inert")).toBe(false);
    expect(page.style.transition).toContain("opacity");
    vi.advanceTimersByTime(240);
    expect(page.style.transition).toBe("transform 1s");
  });

  it("cancels a pending fade-back when the page is dimmed again", () => {
    const { root, page, stage, layer } = setup();
    dimPage(root, layer, [stage], 200)();
    const restore = dimPage(root, layer, [stage], 200);
    vi.advanceTimersByTime(1000);
    expect(page.style.transition).toContain("opacity");
    expect(page.style.opacity).toBe("0");
    restore();
    vi.advanceTimersByTime(240);
    expect(page.style.transition).toBe("transform 1s");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("flushes pending fade-backs at once", () => {
    const { root, page, stage, layer } = setup();
    dimPage(root, layer, [stage], 200)();
    flushFadeBack(root);
    expect(page.style.transition).toBe("transform 1s");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("flushes an element that left the root while it was dimmed", () => {
    const { root, page, stage, layer } = setup();
    const restore = dimPage(root, layer, [stage], 200);
    page.replaceWith(document.createElement("footer"));
    restore();
    flushFadeBack(root);
    expect(page.style.transition).toBe("transform 1s");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("dims an element appended while the page is dimmed, and restores it", async () => {
    const { root, page, stage, layer } = setup();
    const restore = dimPage(root, layer, [stage], 200);
    const footer = document.createElement("footer");
    footer.style.transition = "color 1s";
    page.replaceWith(footer);
    await Promise.resolve();
    expect(footer.style.opacity).toBe("0");
    expect(footer.style.pointerEvents).toBe("none");
    expect(footer.hasAttribute("inert")).toBe(true);
    restore();
    expect(footer.style.opacity).toBe("");
    expect(footer.style.pointerEvents).toBe("");
    expect(footer.hasAttribute("inert")).toBe(false);
    vi.advanceTimersByTime(240);
    expect(footer.style.transition).toBe("color 1s");
  });

  it("leaves a modal layer that replaces the current one alone", async () => {
    const { root, stage, layer } = setup();
    const restore = dimPage(root, layer, [stage], 200);
    const next = document.createElement("div");
    next.setAttribute("aria-modal", "true");
    root.append(next);
    await Promise.resolve();
    expect(next.hasAttribute("inert")).toBe(false);
    restore();
  });

  it("stops watching the root once restored", async () => {
    const { root, stage, layer } = setup();
    dimPage(root, layer, [stage], 200)();
    const footer = document.createElement("footer");
    root.append(footer);
    await Promise.resolve();
    expect(footer.hasAttribute("inert")).toBe(false);
    expect(footer.style.opacity).toBe("");
  });
});
