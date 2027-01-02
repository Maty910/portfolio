import { describe, expect, it } from "vite-plus/test";
import { INTRO_DONE, INTRO_DURATION, INTRO_HANDOFF_AT, introAt } from "./intro";

describe("intro timeline", () => {
  it("is at most 1.6 s and hands off before it ends", () => {
    expect(INTRO_DURATION).toBeLessThanOrEqual(1.6);
    expect(INTRO_HANDOFF_AT).toBeLessThan(INTRO_DURATION);
  });

  it("starts as a single collapsed line with nothing lit", () => {
    expect(introAt(0)).toEqual({ spread: 0, front: 0, weave: 0, glyph: 0 });
  });

  it("the pulse line completes before the fork finishes, and the weave comes after the fork starts", () => {
    expect(introAt(0.38).front).toBe(1);
    expect(introAt(0.38).spread).toBeLessThan(0.5);
    expect(introAt(0.86).spread).toBeCloseTo(1, 1);
    expect(introAt(0.9).weave).toBeGreaterThan(0);
  });

  it("every channel is monotonic where it should be", () => {
    let spread = 0;
    let front = 0;
    for (let t = 0; t <= INTRO_DURATION; t += 0.02) {
      const u = introAt(t);
      expect(u.spread).toBeGreaterThanOrEqual(spread - 1e-9);
      expect(u.front).toBeGreaterThanOrEqual(front - 1e-9);
      spread = u.spread;
      front = u.front;
    }
  });

  it("ends in the settled state, and glyph glow releases", () => {
    expect(introAt(INTRO_DURATION)).toEqual(INTRO_DONE);
    expect(introAt(INTRO_DURATION + 5)).toEqual(INTRO_DONE);
    expect(introAt(1.0).glyph).toBeGreaterThan(introAt(1.45).glyph);
  });
});
