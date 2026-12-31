import { describe, expect, it } from "vite-plus/test";
import { createTween, cubicBezier, WIND_EASE, WIND_SECONDS, windTarget } from "./tween";

describe("cubicBezier", () => {
  it("is anchored at 0 and 1 and monotonic for the wind curve", () => {
    expect(WIND_EASE(0)).toBe(0);
    expect(WIND_EASE(1)).toBe(1);
    let prev = 0;
    for (let x = 0.01; x <= 1; x += 0.01) {
      const y = WIND_EASE(x);
      expect(y).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = y;
    }
  });

  it("starts fast (ease-out): a quarter of the time covers more than half the distance", () => {
    expect(WIND_EASE(0.25)).toBeGreaterThan(0.5);
  });

  it("matches the identity curve when control points are on the diagonal", () => {
    const linear = cubicBezier(0.25, 0.25, 0.75, 0.75);
    for (const x of [0.1, 0.4, 0.8]) expect(linear(x)).toBeCloseTo(x, 4);
  });
});

describe("createTween", () => {
  it("takes ~540 ms for a full wind and lands exactly on the target", () => {
    const tw = createTween(0);
    tw.setTarget(10, 1);
    expect(tw.valueAt(10)).toBe(0);
    expect(tw.isSettled(10.2)).toBe(false);
    expect(tw.valueAt(10 + WIND_SECONDS)).toBe(1);
    expect(tw.isSettled(10 + WIND_SECONDS)).toBe(true);
  });

  it("is interruptible: retargeting mid-flight continues from the current value without a jump", () => {
    const tw = createTween(0);
    tw.setTarget(0, 1);
    const mid = tw.valueAt(0.2);
    tw.setTarget(0.2, 0);
    expect(tw.valueAt(0.2)).toBeCloseTo(mid, 9);
    expect(tw.valueAt(0.2 + 0.001)).toBeLessThanOrEqual(mid + 1e-6);
    expect(tw.valueAt(5)).toBe(0);
  });

  it("a short hop takes proportionally less time but never less than the minimum", () => {
    const tw = createTween(0);
    tw.setTarget(0, 1);
    expect(tw.valueAt(5)).toBe(1);
    tw.setTarget(5, 0.98);
    expect(tw.isSettled(5 + 0.17)).toBe(false);
    expect(tw.isSettled(5 + 0.19)).toBe(true);
  });

  it("ignores a repeated target", () => {
    const tw = createTween(0);
    tw.setTarget(0, 1);
    const v = tw.valueAt(0.1);
    tw.setTarget(0.1, 1);
    expect(tw.valueAt(0.1)).toBe(v);
  });
});

describe("windTarget", () => {
  it("winds once the thumbnail centre crosses the focus line", () => {
    expect(windTarget(500, 900, 0.66, false)).toBe(1);
    expect(windTarget(700, 900, 0.66, false)).toBe(0);
  });

  it("has hysteresis: a wound item stays wound slightly below the line", () => {
    const line = 900 * 0.66;
    expect(windTarget(line + 10, 900, 0.66, true)).toBe(1);
    expect(windTarget(line + 10, 900, 0.66, false)).toBe(0);
    expect(windTarget(line + 60, 900, 0.66, true)).toBe(0);
  });
});
