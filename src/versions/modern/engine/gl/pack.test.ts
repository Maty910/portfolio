import { describe, expect, it } from "vite-plus/test";
import { MAX_LANES, POINTS, buildLane, type Skeleton } from "../threads/skeleton";
import {
  LAYOUT_TEX_HEIGHT,
  LAYOUT_TEX_WIDTH,
  blendHighlight,
  createLayoutBuffer,
  packSkeleton,
} from "./pack";

const sk = (lanes: number): Skeleton => ({
  lanes: Array.from({ length: lanes }, (_, k) =>
    buildLane(k / lanes, (k + 1) / lanes, (u) => ({ x: u * 10, y: k, hw: 2, glow: 1.5 }))
  ),
  fx: { intensity: 1, front: 1, pulses: 0, braid: 0, pluck: 0 },
  highlights: [
    { x: 0, hw: 1, strength: 0, hue: 0 },
    { x: 0, hw: 1, strength: 0, hue: 0 },
  ],
});

describe("packSkeleton", () => {
  it("texture dimensions match the shader contract (32 x 16)", () => {
    expect(LAYOUT_TEX_WIDTH).toBe(POINTS);
    expect(LAYOUT_TEX_HEIGHT).toBe(MAX_LANES * 2);
    expect(createLayoutBuffer()).toHaveLength(32 * 16 * 4);
  });

  it("writes knots of layout A in rows 0-7 and B in rows 8-15", () => {
    const tex = createLayoutBuffer();
    const meta = new Float32Array(16 * 4);
    packSkeleton(sk(3), 0, tex, meta);
    packSkeleton(sk(2), 1, tex, meta);
    // A, lane 1, knot 31: x = 10, y = 1, hw = 2, glow = 1.5
    const a = (1 * POINTS + 31) * 4;
    expect(Array.from(tex.slice(a, a + 4))).toEqual([10, 1, 2, 1.5]);
    // B, lane 0 starts at row 8
    const b = (8 * POINTS + 31) * 4;
    expect(tex[b]).toBe(10);
    // slot ranges
    expect(meta[1 * 4]).toBeCloseTo(1 / 3);
    expect(meta[(8 + 1) * 4 + 1]).toBe(1);
  });

  it("unused lanes can never be selected and are zeroed", () => {
    const tex = createLayoutBuffer().fill(7);
    const meta = new Float32Array(16 * 4);
    packSkeleton(sk(1), 0, tex, meta);
    expect(meta[3 * 4]).toBe(2); // slotStart > any slot
    const row = 3 * POINTS * 4;
    expect(tex.slice(row, row + POINTS * 4).every((v) => v === 0)).toBe(true);
  });
});

describe("blendHighlight", () => {
  const off = { x: 0, hw: 1, strength: 0, hue: 0 };
  const on = { x: 500, hw: 20, strength: 1, hue: 1 };
  it("a fading band does not slide: position follows the side that has strength", () => {
    const h = blendHighlight(off, on, 0.1);
    expect(h.x).toBe(500);
    expect(h.strength).toBeCloseTo(0.1);
  });
  it("keeps the axis of the side that has strength", () => {
    const across = { ...on, axis: "y" as const };
    expect(blendHighlight(off, across, 0.1).axis).toBe("y");
    expect(blendHighlight(across, off, 0.9).axis).toBe("y");
  });
  it("interpolates strength", () => {
    expect(blendHighlight(on, off, 0.5).strength).toBeCloseTo(0.5);
  });
});
