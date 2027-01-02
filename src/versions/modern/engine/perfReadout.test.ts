import { describe, expect, it } from "vite-plus/test";
import { computeStats } from "./perfReadout";

describe("computeStats", () => {
  it("computes percentiles and counts slow frames", () => {
    const frames = [
      ...Array.from({ length: 90 }, () => 16.7),
      ...Array.from({ length: 10 }, () => 50),
    ];
    const s = computeStats(frames);
    expect(s.n).toBe(100);
    expect(s.p50).toBe(16.7);
    expect(s.p99).toBe(50);
    expect(s.over20).toBe(10);
  });
  it("is empty-safe", () => {
    expect(computeStats([])).toEqual({ n: 0, p50: 0, p90: 0, p99: 0, over20: 0 });
  });
});
