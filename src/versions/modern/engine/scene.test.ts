import { describe, expect, it } from "vite-plus/test";
import { computeScene, progressOf, sectionProgress, snapScene, type SectionMetrics } from "./scene";

const VH = 1000;
const sections: SectionMetrics[] = [
  { id: "hero", top: 0, height: 1000, progress: "exit" },
  { id: "how", top: 1000, height: 4600, progress: "pinned" },
  { id: "projects", top: 5600, height: 1000, progress: "enter" },
];

describe("sectionProgress", () => {
  it("pinned runs over (height - viewport)", () => {
    expect(sectionProgress(sections[1], 1000, VH)).toBe(0);
    expect(sectionProgress(sections[1], 1000 + 3600 / 2, VH)).toBeCloseTo(0.5);
    expect(sectionProgress(sections[1], 9999, VH)).toBe(1);
  });

  it("a short pinned section stays at 0", () => {
    expect(sectionProgress({ id: "x", top: 0, height: 800, progress: "pinned" }, 500, VH)).toBe(0);
  });

  it("enter goes 0 -> 1 as the top travels one viewport", () => {
    expect(sectionProgress(sections[2], 5600 - VH, VH)).toBe(0);
    expect(sectionProgress(sections[2], 5600, VH)).toBe(1);
  });
});

describe("track progress (enter-aware)", () => {
  const tall: SectionMetrics = { id: "exp", top: 5000, height: 2800, progress: "track" };
  const short: SectionMetrics = { id: "edu", top: 8000, height: 600, progress: "track" };

  it("is negative while the section enters, -1 one viewport below and 0 at the top", () => {
    expect(sectionProgress(tall, 5000 - VH, VH)).toBe(-1);
    expect(sectionProgress(tall, 5000 - VH * 2, VH)).toBe(-1);
    expect(sectionProgress(tall, 5000 - VH / 2, VH)).toBeCloseTo(-0.5);
    expect(sectionProgress(tall, 5000, VH)).toBe(0);
  });

  it("then runs 0 -> 1 over height - viewport (tall) or height (short) and clamps", () => {
    expect(sectionProgress(tall, 5000 + 900, VH)).toBeCloseTo(0.5);
    expect(sectionProgress(tall, 9999, VH)).toBe(1);
    expect(sectionProgress(short, 8300, VH)).toBeCloseTo(0.5);
  });

  it("is continuous at the top and monotonic", () => {
    let prev = -Infinity;
    for (let y = 5000 - VH; y <= 5000 + 2000; y += 25) {
      const p = sectionProgress(tall, y, VH);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    expect(Math.abs(sectionProgress(tall, 4999, VH))).toBeLessThan(0.01);
    expect(Math.abs(sectionProgress(tall, 5001, VH))).toBeLessThan(0.01);
  });

  it("flows through the scene: the entering layout sees t < 0 while it morphs in", () => {
    const list: SectionMetrics[] = [{ id: "hero", top: 0, height: 1000, progress: "exit" }, tall];
    const scene = computeScene(list, 5000 - VH / 2, VH);
    expect(scene.to).toBe(1);
    expect(scene.tTo).toBeCloseTo(-0.5);
  });
});

describe("computeScene", () => {
  it("is empty-safe", () => {
    expect(computeScene([], 100, VH).blend).toBe(0);
  });

  it("at the top: hero settled", () => {
    const s = computeScene(sections, 0, VH);
    expect(s).toMatchObject({ from: 0, to: 1, tFrom: 0 });
    expect(s.blend).toBe(0);
  });

  it("blends hero -> how while 'how' enters, finishing exactly when it reaches the top", () => {
    const mid = computeScene(sections, 500, VH);
    expect(mid.from).toBe(0);
    expect(mid.to).toBe(1);
    expect(mid.blend).toBeCloseTo(0.5, 1);
    const end = computeScene(sections, 990, VH);
    expect(end.blend).toBeGreaterThan(0.99);
  });

  it("while pinned there is no blend and t scrubs", () => {
    const s = computeScene(sections, 1000 + 1800, VH);
    expect(s.from).toBe(1);
    expect(s.blend).toBe(0);
    expect(s.tFrom).toBeCloseTo(0.5);
  });

  it("blends how -> projects only after the pin ends", () => {
    const before = computeScene(sections, 4600, VH); // pin ends at 1000 + 3600
    expect(before.blend).toBe(0);
    const during = computeScene(sections, 5100, VH);
    expect(during.from).toBe(1);
    expect(during.to).toBe(2);
    expect(during.blend).toBeGreaterThan(0);
    expect(during.tFrom).toBe(1);
  });

  it("continuity: the layout we arrive at is the one that becomes current", () => {
    const arriving = computeScene(sections, 990, VH);
    const arrived = computeScene(sections, 1001, VH);
    expect(arriving.to).toBe(arrived.from);
    expect(arriving.tTo).toBeCloseTo(arrived.tFrom, 3);
  });

  it("last section never blends", () => {
    const s = computeScene(sections, 9000, VH);
    expect(s.from).toBe(2);
    expect(s.to).toBe(2);
    expect(s.blend).toBe(0);
  });
});

describe("progressOf / snapScene", () => {
  it("returns progress of the section in the scene, 1 for past, 0 for future", () => {
    const s = computeScene(sections, 1000 + 1800, VH);
    expect(progressOf(s, 1)).toBeCloseTo(0.5);
    expect(progressOf(s, 0)).toBe(1);
    expect(progressOf(s, 2)).toBe(0);
    expect(progressOf(s, -1)).toBe(0);
  });

  it("snap removes in-between frames", () => {
    const early = snapScene(computeScene(sections, 200, VH));
    expect(early.blend).toBe(0);
    expect(early.from).toBe(early.to);
    expect(early.from).toBe(0);
    const late = snapScene(computeScene(sections, 800, VH));
    expect(late.from).toBe(1);
    expect(late.blend).toBe(0);
  });
});
