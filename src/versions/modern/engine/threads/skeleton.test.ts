import { describe, expect, it } from "vite-plus/test";
import {
  buildLane,
  evalLane,
  evalThread,
  laneForSlot,
  layoutRevision,
  makeLanePoint,
  morphAmount,
  POINTS,
  slotRanges,
  type Skeleton,
} from "./skeleton";

const flat = (hw = 10): Skeleton => ({
  lanes: [buildLane(0, 1, (u) => ({ x: u * 100, y: 50, hw }))],
  fx: { intensity: 1, front: 1, pulses: 0, braid: 0, pluck: 0 },
  highlights: [
    { x: 0, hw: 1, strength: 0, hue: 0 },
    { x: 0, hw: 1, strength: 0, hue: 0 },
  ],
});

describe("skeleton", () => {
  it("buildLane samples exactly POINTS knots", () => {
    const lane = buildLane(0, 1, (u) => ({ x: u, y: 0 }));
    expect(lane.knots).toHaveLength(POINTS);
    expect(lane.knots[0].x).toBe(0);
    expect(lane.knots[POINTS - 1].x).toBe(1);
    expect(lane.knots[0].glow).toBe(1);
  });

  it("Catmull-Rom passes through every knot", () => {
    const lane = buildLane(0, 1, (u) => ({ x: u * 300, y: Math.sin(u * 9) * 40, hw: 5 + u }));
    const out = makeLanePoint();
    for (let i = 0; i < POINTS; i += 1) {
      evalLane(lane, i / (POINTS - 1), out);
      expect(out.x).toBeCloseTo(lane.knots[i].x, 4);
      expect(out.y).toBeCloseTo(lane.knots[i].y, 4);
    }
  });

  it("clamps u outside [0, 1]", () => {
    const lane = buildLane(0, 1, (u) => ({ x: u * 100, y: 0 }));
    const out = makeLanePoint();
    expect(evalLane(lane, -3, out).x).toBeCloseTo(0);
    expect(evalLane(lane, 9, out).x).toBeCloseTo(100);
  });

  it("spreads threads across the ribbon, symmetric around the centerline", () => {
    const sk = flat(20);
    const top = evalThread(sk, 0.001, 0.5);
    const bottom = evalThread(sk, 0.999, 0.5);
    expect(top.y).toBeLessThan(50);
    expect(bottom.y).toBeGreaterThan(50);
    expect(top.y + bottom.y).toBeCloseTo(100, 0);
  });

  it("slot ranges partition [0, 1) and lane lookup follows them", () => {
    const ranges = slotRanges(5);
    expect(ranges[0][0]).toBe(0);
    expect(ranges[4][1]).toBe(1);
    for (let i = 1; i < 5; i += 1) expect(ranges[i][0]).toBe(ranges[i - 1][1]);
    const sk: Skeleton = {
      ...flat(),
      lanes: ranges.map(([a, b]) => buildLane(a, b, (u) => ({ x: u, y: 0 }))),
    };
    expect(laneForSlot(sk, 0.05).slotStart).toBe(0);
    expect(laneForSlot(sk, 0.45).slotStart).toBeCloseTo(0.4);
    expect(laneForSlot(sk, 1).slotEnd).toBe(1);
  });

  it("morph is 0 at blend 0, 1 at blend 1, monotonic in blend, and travels along u", () => {
    for (const u of [0, 0.5, 1]) {
      expect(morphAmount(0, u, 0.9)).toBe(0);
      expect(morphAmount(1, u, 0.9)).toBe(1);
    }
    let prev = 0;
    for (let b = 0; b <= 1; b += 0.05) {
      const m = morphAmount(b, 0.4, 0.3);
      expect(m).toBeGreaterThanOrEqual(prev);
      prev = m;
    }
    expect(morphAmount(0.5, 0, 0)).toBeGreaterThan(morphAmount(0.5, 1, 0));
  });
});

describe("layoutRevision", () => {
  it("is 0 for plain layouts and follows an optional revision() so renderers can invalidate their cache", () => {
    const plain = (): Skeleton => flat();
    expect(layoutRevision(plain)).toBe(0);
    let rev = 3;
    const live = Object.assign((): Skeleton => flat(), { revision: () => rev });
    expect(layoutRevision(live)).toBe(3);
    rev = 4;
    expect(layoutRevision(live)).toBe(4);
  });
});
