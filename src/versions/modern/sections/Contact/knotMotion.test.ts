import { describe, expect, it } from "vite-plus/test";
import {
  ATTACK_MS,
  combineTension,
  COPY_TOTAL_MS,
  RELEASE_MS,
  stepHover,
  tensionAt,
} from "./knotMotion";

describe("tensionAt (copy: tighten 260 ms power4.out, release ~700 ms soft elastic)", () => {
  it("documents the grammar: 260 ms attack, 700 ms release", () => {
    expect(ATTACK_MS).toBe(260);
    expect(RELEASE_MS).toBe(700);
    expect(COPY_TOTAL_MS).toBe(960);
  });

  it("is at rest before the press and after the whole motion", () => {
    expect(tensionAt(-50)).toBe(0);
    expect(tensionAt(0)).toBe(0);
    expect(tensionAt(COPY_TOTAL_MS)).toBe(0);
    expect(tensionAt(5000)).toBe(0);
  });

  it("tightens monotonically to exactly 1 at 260 ms, front-loaded like power4.out", () => {
    let prev = 0;
    for (let ms = 0; ms <= ATTACK_MS; ms += 10) {
      const v = tensionAt(ms);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
    expect(tensionAt(ATTACK_MS)).toBeCloseTo(1, 6);
    // power4.out: a quarter of the time already covers ~68 % of the distance.
    expect(tensionAt(ATTACK_MS * 0.25)).toBeCloseTo(1 - 0.75 ** 4, 6);
  });

  it("releases from 1, overshoots a little past rest (softly), then settles", () => {
    const samples: number[] = [];
    for (let ms = ATTACK_MS; ms <= COPY_TOTAL_MS; ms += 5) samples.push(tensionAt(ms));
    expect(samples[0]).toBeCloseTo(1, 6);
    const min = Math.min(...samples);
    expect(min).toBeLessThan(-0.03);
    expect(min).toBeGreaterThan(-0.2);
    // Crosses rest once on the way down and ends within a hair of 0.
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.01);
    expect(Math.max(...samples.slice(Math.floor(samples.length * 0.8)))).toBeLessThan(0.05);
  });

  it("is continuous at the attack/release seam", () => {
    expect(Math.abs(tensionAt(ATTACK_MS + 0.01) - tensionAt(ATTACK_MS - 0.01))).toBeLessThan(0.01);
  });
});

describe("hover tug", () => {
  it("eases toward its target without overshoot, frame-rate independent", () => {
    let a = 0;
    for (let i = 0; i < 30; i += 1) a = stepHover(a, 1, 1 / 60);
    let b = 0;
    for (let i = 0; i < 15; i += 1) b = stepHover(b, 1, 1 / 30);
    expect(a).toBeCloseTo(b, 6);
    expect(a).toBeGreaterThan(0.9);
    expect(a).toBeLessThanOrEqual(1);
  });
});

describe("combineTension", () => {
  it("adds a small hover tug on top of the copy motion, never beyond full tension", () => {
    expect(combineTension(0, 1)).toBeCloseTo(0.22, 6);
    expect(combineTension(1, 1)).toBeCloseTo(1, 6);
    expect(combineTension(-0.1, 0)).toBeCloseTo(-0.1, 6);
    expect(combineTension(0.5, 1)).toBeLessThanOrEqual(1);
  });
});
