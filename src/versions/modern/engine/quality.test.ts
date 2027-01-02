import { describe, expect, it } from "vite-plus/test";
import {
  decideTier,
  effectiveDpr,
  FAST_MS,
  initialQualityState,
  initialTier,
  median,
  SLOW_MS,
  TIERS,
} from "./quality";

describe("initialTier", () => {
  it("honours save-data", () => {
    expect(initialTier({ mobile: false, cores: 16, saveData: true })).toBe(0);
  });
  it("mobile: low cores or memory -> 0, otherwise 1", () => {
    expect(initialTier({ mobile: true, cores: 4 })).toBe(0);
    expect(initialTier({ mobile: true, cores: 8, memory: 2 })).toBe(0);
    expect(initialTier({ mobile: true, cores: 8, memory: 8 })).toBe(1);
  });
  it("desktop: strong -> 2, modest -> 1", () => {
    expect(initialTier({ mobile: false, cores: 12, memory: 8 })).toBe(2);
    expect(initialTier({ mobile: false, cores: 4 })).toBe(1);
  });
});

describe("effectiveDpr", () => {
  it("caps desktop at 1.75 and mobile at 1.25 before scaling", () => {
    expect(effectiveDpr(3, false, 2)).toBe(1.75);
    expect(effectiveDpr(3, true, 2)).toBe(1.25);
    expect(effectiveDpr(2, false, 0)).toBeCloseTo(1.75 * TIERS[0].dprScale);
  });
  it("never goes below 0.75", () => {
    expect(effectiveDpr(1, true, 0)).toBe(0.75);
  });
});

describe("decideTier", () => {
  it("degrades after two slow windows, not one", () => {
    let s = initialQualityState(2);
    s = decideTier(s, SLOW_MS + 5);
    expect(s.tier).toBe(2);
    s = decideTier(s, SLOW_MS + 5);
    expect(s.tier).toBe(1);
    expect(s.locked).toBe(true);
  });

  it("a fast window in between resets the slow streak", () => {
    let s = initialQualityState(2);
    s = decideTier(s, 30);
    s = decideTier(s, 16);
    s = decideTier(s, 30);
    expect(s.tier).toBe(2);
  });

  it("never goes below tier 0", () => {
    let s = initialQualityState(0);
    for (let i = 0; i < 10; i += 1) s = decideTier(s, 80);
    expect(s.tier).toBe(0);
  });

  it("upgrades only after sustained speed, and never after a downgrade", () => {
    let s = initialQualityState(0);
    for (let i = 0; i < 6; i += 1) s = decideTier(s, FAST_MS - 2);
    expect(s.tier).toBe(1);
    let t = initialQualityState(2);
    t = decideTier(decideTier(t, 40), 40); // downgrade -> locked
    for (let i = 0; i < 20; i += 1) t = decideTier(t, 8);
    expect(t.tier).toBe(1);
  });
});

describe("median", () => {
  it("handles odd, even and empty", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBe(0);
  });
});
