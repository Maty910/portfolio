import { describe, expect, it } from "vite-plus/test";
import {
  evalThread,
  MAX_LANES,
  POINTS,
  type Skeleton,
  type ThreadLayout,
} from "../threads/skeleton";
import {
  contactLayout,
  contactStaticLayout,
  educationSkillsLayout,
  experienceLayout,
  finaleLayout,
  heroLayout,
  howAnchors,
  howFront,
  howGeometry,
  howIWorkLayout,
  howTAt,
  howU,
  LANE_COUNT,
  projectsLayout,
} from "./index";

const DESKTOP = { w: 1440, h: 900 };
const PHONE = { w: 390, h: 844 };
const all: Record<string, ThreadLayout> = {
  hero: heroLayout,
  how: howIWorkLayout,
  projects: projectsLayout,
  experience: experienceLayout,
  skills: educationSkillsLayout,
  contact: contactLayout,
  contactStatic: contactStaticLayout,
  finale: finaleLayout,
};

function checkContract(sk: Skeleton): void {
  expect(sk.lanes.length).toBeGreaterThan(0);
  expect(sk.lanes.length).toBeLessThanOrEqual(MAX_LANES);
  expect(sk.lanes[0].slotStart).toBe(0);
  expect(sk.lanes[sk.lanes.length - 1].slotEnd).toBe(1);
  for (let i = 1; i < sk.lanes.length; i += 1) {
    expect(sk.lanes[i].slotStart).toBeCloseTo(sk.lanes[i - 1].slotEnd, 10);
  }
  for (const lane of sk.lanes) {
    expect(lane.knots).toHaveLength(POINTS);
    for (const k of lane.knots) {
      for (const v of [k.x, k.y, k.hw, k.glow]) expect(Number.isFinite(v)).toBe(true);
      expect(k.hw).toBeGreaterThanOrEqual(0);
    }
  }
  const { fx } = sk;
  for (const v of [fx.intensity, fx.front, fx.pulses, fx.braid, fx.pluck]) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
}

describe("layout contract (every section layout, both form factors, whole t range)", () => {
  for (const [name, layout] of Object.entries(all)) {
    it(`${name} satisfies the skeleton contract`, () => {
      for (const vp of [DESKTOP, PHONE]) {
        for (let t = 0; t <= 1.0001; t += 0.125) checkContract(layout(Math.min(t, 1), vp));
      }
    });
  }
});

describe("hero", () => {
  it("is one lane that owns every thread and covers the viewport", () => {
    const sk = heroLayout(0, DESKTOP);
    expect(sk.lanes).toHaveLength(1);
    const top = evalThread(sk, 0.001, 0.5);
    const bottom = evalThread(sk, 0.999, 0.5);
    expect(top.y).toBeLessThan(0);
    expect(bottom.y).toBeGreaterThan(DESKTOP.h);
    expect(sk.fx.pluck).toBe(1);
  });
});

describe("howIWork", () => {
  it("starts as one trunk: all lanes coincide at t = 0", () => {
    const sk = howIWorkLayout(0, DESKTOP);
    expect(sk.lanes).toHaveLength(LANE_COUNT);
    const g = howGeometry(DESKTOP);
    const mid = 20; // a knot well inside the fork zone
    const ys = sk.lanes.map((l) => l.knots[mid].y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(0, 5);
    expect(ys[0]).toBeCloseTo(g.cy);
  });

  it("forks into 5 lanes spaced by `gap` once the fork beat is over", () => {
    const sk = howIWorkLayout(0.5, DESKTOP);
    const g = howGeometry(DESKTOP);
    const mid = 14; // x ~ 0.47w: after the fork, before the merge
    const ys = sk.lanes.map((l) => l.knots[mid].y);
    for (let k = 1; k < LANE_COUNT; k += 1) expect(ys[k] - ys[k - 1]).toBeCloseTo(g.gap, 3);
  });

  it("converges through the gate: every lane meets at the gate x and merges to one line", () => {
    const sk = howIWorkLayout(1, DESKTOP);
    const g = howGeometry(DESKTOP);
    const gateKnot = Math.ceil(howU(g, g.gateX) * (POINTS - 1));
    const ys = sk.lanes.map((l) => l.knots[gateKnot].y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1.5);
    const last = sk.lanes.map((l) => l.knots[POINTS - 1].y);
    expect(Math.max(...last) - Math.min(...last)).toBeLessThan(0.001);
  });

  it("pinches the ribbon at the gate and lights the review highlight", () => {
    const sk = howIWorkLayout(1, DESKTOP);
    const g = howGeometry(DESKTOP);
    const gateKnot = Math.ceil(howU(g, g.gateX) * (POINTS - 1));
    expect(sk.lanes[0].knots[gateKnot].hw).toBeLessThan(sk.lanes[0].knots[6].hw);
    expect(sk.highlights[1].strength).toBe(1);
    expect(sk.highlights[1].hue).toBe(1); // ember
  });

  it("claims band and gate appear only when scrubbed to them", () => {
    expect(howIWorkLayout(0.1, DESKTOP).highlights[0].strength).toBe(0);
    expect(howIWorkLayout(0.6, DESKTOP).highlights[0].strength).toBe(1);
    expect(howIWorkLayout(0.3, DESKTOP).highlights[1].strength).toBe(0);
  });

  it("front scrubs monotonically 0 -> 1 and labels reveal exactly when the front reaches them", () => {
    let prev = -1;
    for (let t = 0; t <= 1; t += 0.05) {
      const f = howIWorkLayout(t, DESKTOP).fx.front;
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
    expect(howFront(1)).toBe(1);
    for (const u of [0, 0.3, 0.77, 1]) expect(howFront(howTAt(u))).toBeCloseTo(u, 5);
  });

  it("anchors live inside the viewport and lane labels sit above their lane", () => {
    for (const vp of [DESKTOP, PHONE]) {
      const a = howAnchors(vp);
      expect(a.lanes).toHaveLength(LANE_COUNT);
      for (const lane of a.lanes) {
        expect(lane.x).toBeGreaterThan(0);
        expect(lane.x).toBeLessThan(vp.w);
        expect(lane.y).toBeGreaterThan(0);
        expect(lane.y).toBeLessThan(vp.h);
      }
      expect(a.lanes[0].y).toBeLessThan(a.lanes[4].y);
      expect(a.gate.x).toBeGreaterThan(a.claims.x);
    }
  });

  it("anchor lane y matches the real lane position at the end of the scrub", () => {
    const a = howAnchors(DESKTOP);
    const sk = howIWorkLayout(0.5, DESKTOP);
    const knot = 12;
    for (let k = 0; k < LANE_COUNT; k += 1)
      expect(sk.lanes[k].knots[knot].y).toBeCloseTo(a.lanes[k].y, 3);
  });

  it("uses a compact composition on phones", () => {
    expect(howGeometry(PHONE).compact).toBe(true);
    expect(howGeometry(DESKTOP).compact).toBe(false);
  });
});

describe("morphing between layouts", () => {
  it("hero and how-i-work describe the same thread slots, so every thread has a target", () => {
    for (const slot of [0.01, 0.25, 0.5, 0.75, 0.99]) {
      const a = evalThread(heroLayout(1, DESKTOP), slot, 0.5);
      const b = evalThread(howIWorkLayout(0, DESKTOP), slot, 0.5);
      expect(Number.isFinite(a.y + b.y)).toBe(true);
    }
  });
});
