import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createEngineCore, type FrameInfo } from "./core";
import type { Skeleton, ThreadLayout } from "./threads/skeleton";

const empty: Skeleton = {
  lanes: [],
  fx: { intensity: 1, front: 1, pulses: 0, braid: 0, pluck: 0 },
  highlights: [
    { x: 0, hw: 1, strength: 0, hue: 0 },
    { x: 0, hw: 1, strength: 0, hue: 0 },
  ],
};
const layout: ThreadLayout = () => empty;

/** A section element whose geometry we control and whose measurements we count. */
function fakeSection(top: number, height: number) {
  const el = document.createElement("section");
  // getBoundingClientRect is viewport-relative; the core adds scrollY back to get document space.
  const rect = vi.fn(() => ({
    top: top - window.scrollY,
    height,
    bottom: top - window.scrollY + height,
    left: 0,
    right: 0,
    width: 0,
  }));
  el.getBoundingClientRect = rect as unknown as () => DOMRect;
  return { el, rect };
}

const frames = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 80));

describe("engine core: sections registering after mount (lazy chunks)", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
    );
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true, writable: true });
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("measures once per frame however many sections mount in the same commit", async () => {
    const core = createEngineCore({ reducedMotion: false });
    const a = fakeSection(0, 800);
    const b = fakeSection(800, 800);
    const c = fakeSection(1600, 800);
    core.register({ id: "a", layout }, a.el);
    core.register({ id: "b", layout }, b.el);
    core.register({ id: "c", layout }, c.el);
    core.subscribe(() => undefined);
    await frames();
    // Batched: each element is measured once (not 1 + 2 + 3 times).
    expect(a.rect.mock.calls.length).toBe(1);
    expect(c.rect.mock.calls.length).toBe(1);
    expect(core.getSections().map((s) => s.id)).toEqual(["a", "b", "c"]);
    core.destroy();
  });

  it("slots a late section into document order and eases the blend instead of popping", async () => {
    const core = createEngineCore({ reducedMotion: false });
    const a = fakeSection(0, 800);
    const z = fakeSection(2400, 800);
    core.register({ id: "a", layout }, a.el);
    core.register({ id: "z", layout }, z.el);
    const seen: FrameInfo[] = [];
    core.subscribe((f) => {
      seen.push(f);
      return true;
    });
    await frames();
    expect(seen.at(-1)?.scene.blend).toBe(0);

    // The reader is at 700; a lazy section mounts 200px below the viewport top... inside the
    // entrance zone, so its raw blend target jumps well above 0.
    (window as { scrollY: number }).scrollY = 700;
    await new Promise((resolve) => setTimeout(resolve, 700)); // let the smoothed scroll settle
    const late = fakeSection(1100, 800);
    seen.length = 0;
    core.register({ id: "m", layout }, late.el);
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(core.getSections().map((s) => s.id)).toEqual(["a", "m", "z"]);
    const target = seen.at(-1)?.scene.blend ?? 0;
    expect(target).toBeGreaterThan(0.2);
    // The first frame after the registry change is NOT already at the target.
    const first = seen.find((f) => f.sections.length === 3);
    expect(first?.scene.blend ?? 1).toBeLessThan(target);
    // Blend never moves backwards while easing in.
    const blends = seen.filter((f) => f.sections.length === 3).map((f) => f.scene.blend);
    for (let i = 1; i < blends.length; i += 1)
      expect(blends[i]).toBeGreaterThanOrEqual(blends[i - 1] - 1e-9);
    core.destroy();
  });

  it("unregistering (a section unmounting) also re-measures lazily and keeps the rest ordered", async () => {
    const core = createEngineCore({ reducedMotion: false });
    const a = fakeSection(0, 800);
    const b = fakeSection(800, 800);
    const offA = core.register({ id: "a", layout }, a.el);
    core.register({ id: "b", layout }, b.el);
    core.subscribe(() => undefined);
    await frames();
    offA();
    await frames();
    expect(core.getSections().map((s) => s.id)).toEqual(["b"]);
    core.destroy();
  });
});

describe("engine core: invalidate() for time-based animations", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
    );
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true, writable: true });
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("a bare invalidate() requests one rebuilt frame without keeping the loop alive", async () => {
    const core = createEngineCore({ reducedMotion: false });
    const a = fakeSection(0, 800);
    core.register({ id: "a", layout }, a.el);
    const epochs: number[] = [];
    core.subscribe((f) => {
      epochs.push(f.epoch);
    });
    await new Promise((resolve) => setTimeout(resolve, 700)); // registry ease has finished
    const settled = epochs.at(-1) ?? 0;
    core.invalidate();
    await frames();
    expect(epochs.at(-1)).toBe(settled + 1);
    const count = epochs.length;
    await frames();
    expect(epochs.length).toBe(count); // loop went back to sleep
    core.destroy();
  });

  it("invalidate({ forMs }) re-evaluates every frame in the window, then stops", async () => {
    const core = createEngineCore({ reducedMotion: false });
    const a = fakeSection(0, 800);
    core.register({ id: "a", layout }, a.el);
    const epochs: number[] = [];
    core.subscribe((f) => {
      epochs.push(f.epoch);
    });
    await new Promise((resolve) => setTimeout(resolve, 700)); // registry ease has finished
    epochs.length = 0;
    core.invalidate({ forMs: 200 });
    await new Promise((resolve) => setTimeout(resolve, 600));
    const distinct = new Set(epochs).size;
    expect(distinct).toBeGreaterThan(3); // several rebuilt frames inside the window
    const count = epochs.length;
    await frames();
    expect(epochs.length).toBe(count); // and it sleeps again afterwards
    core.destroy();
  });
});
