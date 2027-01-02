import { describe, expect, it } from "vite-plus/test";
import { nearestBeat } from "./captions";

const STARTS = [0, 0.26, 0.5, 0.66, 0.82];

describe("nearestBeat", () => {
  it("has a caption at every scrub position, including the boundaries", () => {
    for (let t = -0.2; t <= 1.2; t += 0.01) {
      const i = nearestBeat(STARTS, t);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(STARTS.length);
    }
    expect(nearestBeat(STARTS, 0.5)).toBe(2);
    expect(nearestBeat(STARTS, 0.4999)).toBe(1);
    expect(nearestBeat(STARTS, -1)).toBe(0);
    expect(nearestBeat(STARTS, 1)).toBe(4);
  });
});
