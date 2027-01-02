import { describe, expect, it } from "vite-plus/test";
import { isSettled, SPRING_FOLLOW, SPRING_SNAPPY, stepSpring, type SpringState } from "./motion";

describe("stepSpring", () => {
  it("converges to the target", () => {
    let s: SpringState = { value: 0, velocity: 0 };
    for (let i = 0; i < 240; i += 1) s = stepSpring(s, 1, 1 / 60, SPRING_SNAPPY);
    expect(isSettled(s, 1)).toBe(true);
  });

  it("critically damped follow never overshoots", () => {
    let s: SpringState = { value: 0, velocity: 0 };
    let max = 0;
    for (let i = 0; i < 300; i += 1) {
      s = stepSpring(s, 1, 1 / 60, SPRING_FOLLOW);
      max = Math.max(max, s.value);
    }
    expect(max).toBeLessThan(1.001);
  });

  it("stays finite for absurd frame times (tab restore)", () => {
    let s: SpringState = { value: 0, velocity: 0 };
    s = stepSpring(s, 1, 60, SPRING_SNAPPY);
    expect(Number.isFinite(s.value)).toBe(true);
    expect(Math.abs(s.value)).toBeLessThan(10);
    s = stepSpring(s, 1, -5, SPRING_SNAPPY);
    expect(Number.isFinite(s.value)).toBe(true);
  });
});
