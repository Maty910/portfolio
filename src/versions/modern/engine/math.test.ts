import { describe, expect, it } from "vite-plus/test";
import { clamp, hash01, range, smoothAsymmetric, smoothingFactor, smoothstep } from "./math";

describe("math", () => {
  it("clamps", () => {
    expect(clamp(5)).toBe(1);
    expect(clamp(-1)).toBe(0);
    expect(clamp(0.3)).toBe(0.3);
  });

  it("smoothstep is monotonic and safe when edges are equal", () => {
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
    expect(smoothstep(0.2, 0.8, 0.1)).toBe(0);
    expect(smoothstep(0.2, 0.8, 0.9)).toBe(1);
    expect(smoothstep(1, 1, 0.5)).toBe(0);
    expect(smoothstep(1, 1, 1.5)).toBe(1);
  });

  it("range remaps and clamps", () => {
    expect(range(10, 20, 15)).toBe(0.5);
    expect(range(10, 20, 30)).toBe(1);
  });

  it("hash01 is deterministic and in [0, 1)", () => {
    expect(hash01(3)).toBe(hash01(3));
    for (let i = 0; i < 200; i += 1) {
      const h = hash01(i);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });

  it("smoothing factor is frame-rate independent", () => {
    // Two 8 ms steps must equal one 16 ms step.
    const a = 1 - (1 - smoothingFactor(0.008, 0.1)) ** 2;
    expect(a).toBeCloseTo(smoothingFactor(0.016, 0.1), 10);
    expect(smoothingFactor(0.016, 0)).toBe(1);
  });

  it("asymmetric smoothing attacks faster than it releases", () => {
    const up = smoothAsymmetric(0, 1, 0.016, 0.025, 0.175);
    const down = smoothAsymmetric(1, 0, 0.016, 0.025, 0.175);
    expect(up).toBeGreaterThan(1 - down);
  });
});
