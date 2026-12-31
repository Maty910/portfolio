import { describe, expect, it } from "vite-plus/test";
import { MAX_DISPLACEMENT, StringField, type Finger, type FingerGeometry } from "./spring";

const geometry = (radius = 60): FingerGeometry => ({
  restX: (_i, j) => j * 40,
  restY: (i) => 100 + i * 10,
  radius,
});

const finger = (patch: Partial<Finger> = {}): Finger => ({
  x: 400,
  y: 105,
  vx: 0,
  vy: 0,
  active: true,
  ...patch,
});

describe("StringField", () => {
  it("rejects wave speeds that break the CFL bound", () => {
    expect(() => new StringField({ strings: 1, nodes: 8, waveSpeed: 1000 })).toThrow(RangeError);
  });

  it("a plucked string rings and then decays to rest", () => {
    const field = new StringField({ strings: 1, nodes: 32 });
    field.pluck(0, 16, 800);
    const e0 = field.step(1 / 60, null, null);
    expect(e0).toBeGreaterThan(0);
    let e = e0;
    for (let i = 0; i < 60 * 6; i += 1) e = field.step(1 / 60, null, null);
    expect(e).toBeLessThan(e0 * 0.01);
  });

  it("keeps fixed ends at zero", () => {
    const field = new StringField({ strings: 1, nodes: 16 });
    field.pluck(0, 8, 2000);
    for (let i = 0; i < 120; i += 1) field.step(1 / 60, null, null);
    expect(field.y[0]).toBe(0);
    expect(field.y[15]).toBe(0);
  });

  it("stays finite and bounded under a violent finger and a huge dt", () => {
    const field = new StringField({ strings: 8, nodes: 32 });
    for (let i = 0; i < 200; i += 1) {
      field.step(
        i % 17 === 0 ? 5 : 1 / 60,
        finger({ vy: 5000, y: 100 + (i % 7) * 12 }),
        geometry()
      );
    }
    for (const value of field.y) {
      expect(Number.isFinite(value)).toBe(true);
      expect(Math.abs(value)).toBeLessThanOrEqual(MAX_DISPLACEMENT);
    }
  });

  it("a finger pulls nearby nodes toward it; far strings stay put", () => {
    const field = new StringField({ strings: 20, nodes: 32 });
    for (let i = 0; i < 30; i += 1) field.step(1 / 60, finger({ y: 141 }), geometry());
    const near = field.y[3 * 32 + 10]; // string 3 (y=130), node x=400
    const far = field.y[19 * 32 + 10]; // string 19 (y=290)
    expect(Math.abs(near)).toBeGreaterThan(Math.abs(far));
    expect(Math.abs(far)).toBeLessThan(1);
  });

  it("faster fingers inject more energy (pointer velocity matters)", () => {
    const slow = new StringField({ strings: 4, nodes: 32 });
    const fast = new StringField({ strings: 4, nodes: 32 });
    let es = 0;
    let ef = 0;
    for (let i = 0; i < 12; i += 1) {
      es = slow.step(1 / 60, finger({ vy: 50 }), geometry());
      ef = fast.step(1 / 60, finger({ vy: 2500 }), geometry());
    }
    expect(ef).toBeGreaterThan(es);
  });

  it("reset clears everything", () => {
    const field = new StringField({ strings: 2, nodes: 8 });
    field.pluck(0, 4, 100);
    field.step(1 / 60, null, null);
    field.reset();
    expect(field.energy()).toBe(0);
    expect(field.peak()).toBe(0);
  });
});
