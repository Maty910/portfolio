import { describe, expect, it } from "vite-plus/test";
import {
  advance,
  DECAY_TAU,
  displacement,
  envelope,
  FED_WEIGHT,
  isAtRest,
  makeString,
  omegaFor,
  pluck,
  pluckAmplitude,
  setFed,
  weightOf,
} from "./tuning";

const HZ = 2 * Math.PI;

describe("a plucked string", () => {
  it("starts pulled to the side it was swept toward, at the pluck amplitude", () => {
    const right = makeString(HZ * 5);
    pluck(right, 0.8, 1);
    expect(displacement(right)).toBeCloseTo(0.8, 6);
    const left = makeString(HZ * 5);
    pluck(left, 0.8, -1);
    expect(displacement(left)).toBeCloseTo(-0.8, 6);
  });

  it("decays as exp(-t / 0.6)", () => {
    expect(DECAY_TAU).toBe(0.6);
    const s = makeString(HZ * 5);
    pluck(s, 1, 1);
    advance(s, 0.6);
    expect(envelope(s)).toBeCloseTo(Math.exp(-1), 6);
    advance(s, 0.6);
    expect(envelope(s)).toBeCloseTo(Math.exp(-2), 6);
  });

  it("oscillates through the rest line at its own frequency", () => {
    const s = makeString(HZ * 5); // 5 Hz: quarter period = 50 ms
    pluck(s, 1, 1);
    advance(s, 0.05);
    expect(Math.abs(displacement(s))).toBeLessThan(1e-6);
    advance(s, 0.05); // half period: the other side, smaller
    expect(displacement(s)).toBeLessThan(-0.5);
  });

  it("comes to rest and reports it, so the frame loop can go idle", () => {
    const s = makeString(HZ * 6);
    expect(isAtRest(s)).toBe(true);
    pluck(s, 1, 1);
    expect(isAtRest(s)).toBe(false);
    let t = 0;
    while (!isAtRest(s) && t < 10) {
      advance(s, 1 / 60);
      t += 1 / 60;
    }
    expect(t).toBeLessThan(4);
    expect(displacement(s)).toBe(0);
    expect(weightOf(s)).toBe(0);
  });

  it("does not depend on the frame rate", () => {
    const a = makeString(HZ * 7);
    const b = makeString(HZ * 7);
    pluck(a, 0.9, 1);
    pluck(b, 0.9, 1);
    for (let i = 0; i < 30; i += 1) advance(a, 1 / 60);
    for (let i = 0; i < 60; i += 1) advance(b, 1 / 120);
    expect(displacement(a)).toBeCloseTo(displacement(b), 6);
  });

  it("waits out its delay (a strum) and then rings from the start", () => {
    const s = makeString(HZ * 5);
    pluck(s, 1, 1, 0.1);
    expect(displacement(s)).toBe(0);
    expect(isAtRest(s)).toBe(false);
    advance(s, 0.06);
    expect(displacement(s)).toBe(0);
    advance(s, 0.04 + 0.0001);
    expect(displacement(s)).toBeGreaterThan(0.9);
  });

  it("adds to a string that is still ringing, capped at 1", () => {
    const s = makeString(HZ * 5);
    pluck(s, 0.7, 1);
    advance(s, 0.3);
    const before = envelope(s);
    pluck(s, 0.7, -1);
    expect(envelope(s)).toBeGreaterThan(before);
    expect(envelope(s)).toBeLessThanOrEqual(1);
    pluck(s, 1, 1);
    expect(envelope(s)).toBe(1);
  });
});

describe("pluckAmplitude", () => {
  it("is a gentle touch at rest and a full pluck when swept fast", () => {
    expect(pluckAmplitude(0)).toBeGreaterThanOrEqual(0.4);
    expect(pluckAmplitude(0)).toBeLessThan(0.6);
    expect(pluckAmplitude(5000)).toBe(1);
    let prev = 0;
    for (let v = 0; v <= 3000; v += 250) {
      const a = pluckAmplitude(v);
      expect(a).toBeGreaterThanOrEqual(prev);
      prev = a;
    }
  });
});

describe("omegaFor (every string has its own pitch)", () => {
  it("rises along a column, stays in a visible range and is detuned per category", () => {
    for (let c = 0; c < 4; c += 1) {
      let prev = 0;
      for (let i = 0; i < 10; i += 1) {
        const w = omegaFor(c, i);
        expect(w).toBeGreaterThan(prev);
        expect(w).toBeGreaterThanOrEqual(HZ * 4);
        expect(w).toBeLessThanOrEqual(HZ * 9);
        prev = w;
      }
    }
    expect(omegaFor(1, 0)).not.toBe(omegaFor(0, 0));
  });
});

describe("weight (the word thickens when its string is plucked or fed)", () => {
  it("follows the rectified displacement while ringing", () => {
    const s = makeString(HZ * 5);
    pluck(s, 1, 1);
    expect(weightOf(s)).toBeCloseTo(1, 6);
    advance(s, 0.2); // 5 Hz: a whole period
    expect(weightOf(s)).toBeCloseTo(Math.exp(-0.2 / 0.6), 5);
  });

  it("eases toward a static fed weight and back, never snapping", () => {
    const s = makeString(HZ * 5);
    setFed(s, true);
    expect(isAtRest(s)).toBe(false);
    advance(s, 1 / 60);
    expect(weightOf(s)).toBeGreaterThan(0);
    expect(weightOf(s)).toBeLessThan(FED_WEIGHT);
    for (let i = 0; i < 90; i += 1) advance(s, 1 / 60);
    expect(weightOf(s)).toBeCloseTo(FED_WEIGHT, 3);
    expect(isAtRest(s)).toBe(true);
    setFed(s, false);
    for (let i = 0; i < 120; i += 1) advance(s, 1 / 60);
    expect(weightOf(s)).toBe(0);
    expect(isAtRest(s)).toBe(true);
  });

  it("a fed string that rings is never lighter than its fed weight", () => {
    const s = makeString(HZ * 5);
    setFed(s, true);
    for (let i = 0; i < 90; i += 1) advance(s, 1 / 60);
    pluck(s, 1, 1);
    for (let i = 0; i < 40; i += 1) {
      advance(s, 1 / 60);
      expect(weightOf(s)).toBeGreaterThanOrEqual(FED_WEIGHT - 1e-9);
    }
  });
});
