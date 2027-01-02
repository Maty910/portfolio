import { describe, expect, it } from "vite-plus/test";
import { MAX_LANES, TONES, buildLane, toneRgb, type Skeleton } from "./threads/skeleton";
import { createLayoutBuffer, packSkeleton } from "./gl/pack";
import { FRAGMENT, VERTEX } from "./gl/shaders";

const flat = (a: number, b: number, look?: { tone?: number; opacity?: number }) =>
  buildLane(a, b, (u) => ({ x: u * 100, y: 0, hw: 2 }), look);

const sk = (lanes: ReturnType<typeof flat>[]): Skeleton => ({
  lanes,
  fx: { intensity: 1, front: 1, pulses: 0, braid: 0, pluck: 0 },
  highlights: [
    { x: 0, hw: 1, strength: 0, hue: 0 },
    { x: 0, hw: 1, strength: 0, hue: 0 },
  ],
});

describe("lane look (tone and opacity)", () => {
  it("is optional: a plain lane has neither and packs as default tone, full opacity", () => {
    const lane = flat(0, 1);
    expect(lane.tone).toBeUndefined();
    expect(lane.opacity).toBeUndefined();
    const meta = new Float32Array(MAX_LANES * 2 * 4);
    packSkeleton(sk([lane]), 0, createLayoutBuffer(), meta);
    expect(meta[2]).toBe(-1);
    expect(meta[3]).toBe(1);
  });

  it("packs a lane's tone and opacity into the unused meta z / w", () => {
    const meta = new Float32Array(MAX_LANES * 2 * 4);
    packSkeleton(
      sk([flat(0, 0.5, { tone: TONES.ember, opacity: 0.25 }), flat(0.5, 1, { opacity: 0 })]),
      1,
      createLayoutBuffer(),
      meta
    );
    const row = (r: number): number[] =>
      Array.from(meta.slice((MAX_LANES + r) * 4, (MAX_LANES + r) * 4 + 4));
    expect(row(0)).toEqual([0, 0.5, 1, 0.25]);
    expect(row(1)[3]).toBe(0);
    expect(row(1)[2]).toBe(-1);
  });

  it("clamps out-of-range values and never lets unused lanes show", () => {
    const meta = new Float32Array(MAX_LANES * 2 * 4);
    packSkeleton(sk([flat(0, 1, { tone: 4, opacity: -2 })]), 0, createLayoutBuffer(), meta);
    expect(meta[2]).toBe(1);
    expect(meta[3]).toBe(0);
    expect(meta[2 * 4 + 3]).toBe(0); // unused lane: invisible
  });

  it("toneRgb walks violet -> indigo -> cream -> ember", () => {
    expect(toneRgb(TONES.violet)).toEqual([124, 58, 237]);
    expect(toneRgb(TONES.indigo)).toEqual([99, 83, 242]);
    expect(toneRgb(TONES.cream)).toEqual([252, 249, 232]);
    expect(toneRgb(TONES.ember)).toEqual([255, 167, 70]);
    expect(toneRgb(-3)).toEqual(toneRgb(0));
    expect(toneRgb(9)).toEqual(toneRgb(1));
    const mid = toneRgb(1 / 6);
    expect(mid[0]).toBeCloseTo((124 + 99) / 2);
  });

  it("the shaders read the same meta layout (tone in z, opacity in w) and hide at 0", () => {
    expect(VERTEX).toContain("look = meta.zw");
    expect(VERTEX).toMatch(/look\.y < 0\.003/);
    expect(FRAGMENT).toContain("palette(vD.x)");
    expect(FRAGMENT).toContain("* vD.y");
  });
});
