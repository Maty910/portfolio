import { describe, expect, it } from "vite-plus/test";
import { evalThread, MAX_LANES, POINTS, type Skeleton } from "../threads/skeleton";
import {
  educationSkillsLayout,
  loomGeometry,
  LOOM_LANES,
  READING_LINE,
  WARP_COUNT,
} from "./educationSkills";

const DESKTOP = { w: 1440, h: 900 };
const LAPTOP = { w: 1024, h: 700 };
const PHONE = { w: 390, h: 844 };
const SHORT = { w: 1280, h: 600 };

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
  for (const v of Object.values(sk.fx)) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
}

describe("loomGeometry", () => {
  it("puts the skills panel beside the rows only on wide, tall viewports", () => {
    expect(loomGeometry(DESKTOP).beside).toBe(true);
    expect(loomGeometry(LAPTOP).beside).toBe(true);
    expect(loomGeometry(PHONE).beside).toBe(false);
    expect(loomGeometry(SHORT).beside).toBe(false);
  });

  it("keeps the panel inside the content box, right-aligned, with the four warp threads in it", () => {
    for (const vp of [DESKTOP, LAPTOP]) {
      const g = loomGeometry(vp);
      expect(g.panelX + g.panelW).toBeCloseTo(g.x0 + g.contentW, 5);
      expect(g.x0 + g.contentW).toBeLessThanOrEqual(vp.w - g.gutter + 0.001);
      expect(g.warpX).toHaveLength(WARP_COUNT);
      for (let i = 0; i < WARP_COUNT; i += 1) {
        expect(g.warpX[i]).toBeGreaterThan(g.panelX);
        expect(g.warpX[i]).toBeLessThan(g.panelX + g.panelW);
      }
      // Columns are evenly spaced by the column width: the DOM grid uses the same number.
      expect(g.warpX[1] - g.warpX[0]).toBeCloseTo(g.colW, 5);
      expect(g.colW * WARP_COUNT).toBeCloseTo(g.panelW, 5);
    }
  });

  it("leaves room for the rows next to the panel", () => {
    for (const vp of [DESKTOP, LAPTOP]) {
      const g = loomGeometry(vp);
      expect(g.contentW - g.panelW - g.gap).toBeGreaterThan(380);
    }
  });

  it("caps the content width like the other sections (120rem)", () => {
    const g = loomGeometry({ w: 2560, h: 1300 });
    expect(g.contentW).toBe(1920);
    expect(g.x0).toBeCloseTo((2560 - 1920) / 2, 5);
  });

  it("matches the css gutter clamp(1.25rem, .6rem + 3vw, 4.5rem)", () => {
    expect(loomGeometry({ w: 390, h: 844 }).gutter).toBeCloseTo(21.3, 1);
    expect(loomGeometry({ w: 1440, h: 900 }).gutter).toBeCloseTo(52.8, 1);
    expect(loomGeometry({ w: 2560, h: 1300 }).gutter).toBe(72);
  });

  it("puts the reading line where the active row is chosen (47% of the viewport)", () => {
    expect(loomGeometry(DESKTOP).weftY).toBeCloseTo(DESKTOP.h * READING_LINE, 5);
  });
});

describe("educationSkillsLayout", () => {
  it("satisfies the skeleton contract in every form factor over the whole t range", () => {
    for (const vp of [DESKTOP, LAPTOP, PHONE, SHORT]) {
      for (let t = 0; t <= 1.0001; t += 0.125)
        checkContract(educationSkillsLayout(Math.min(t, 1), vp));
    }
  });

  it("uses exactly 4 warp lanes then 4 weft lanes (8, the engine maximum)", () => {
    const sk = educationSkillsLayout(1, DESKTOP);
    expect(sk.lanes).toHaveLength(LOOM_LANES);
    expect(LOOM_LANES).toBe(MAX_LANES);
    expect(WARP_COUNT * 2).toBe(LOOM_LANES);
  });

  it("settles each warp thread exactly behind its DOM thread", () => {
    const g = loomGeometry(DESKTOP);
    const sk = educationSkillsLayout(1, DESKTOP);
    for (let k = 0; k < WARP_COUNT; k += 1) {
      for (const i of [0, 8, 16, 31]) expect(sk.lanes[k].knots[i].x).toBeCloseTo(g.warpX[k], 3);
      // Vertical: the lane spans the whole viewport height.
      expect(sk.lanes[k].knots[0].y).toBeLessThan(0);
      expect(sk.lanes[k].knots[POINTS - 1].y).toBeGreaterThan(DESKTOP.h);
    }
  });

  it("settles the weft cable on the reading line, crossing the whole viewport", () => {
    const g = loomGeometry(DESKTOP);
    const sk = educationSkillsLayout(1, DESKTOP);
    for (let j = WARP_COUNT; j < LOOM_LANES; j += 1) {
      const lane = sk.lanes[j];
      expect(lane.knots[0].x).toBeLessThan(0);
      expect(lane.knots[POINTS - 1].x).toBeGreaterThan(DESKTOP.w);
      const ys = lane.knots.map((k) => k.y);
      for (const y of ys) expect(Math.abs(y - g.weftY)).toBeLessThan(40);
    }
  });

  it("crosses: a weft thread passes every warp x at the reading line", () => {
    const g = loomGeometry(DESKTOP);
    const sk = educationSkillsLayout(1, DESKTOP);
    const p = evalThread(sk, 0.9, 0.5);
    expect(Math.abs(p.y - g.weftY)).toBeLessThan(40);
    const w = evalThread(sk, 0.1, 0.5);
    expect(Math.abs(w.x - g.warpX[0])).toBeLessThan(15);
  });

  it("arrives as one bundle at the centre and fans out onto the panel columns", () => {
    const spread = (t: number): number => {
      const xs = educationSkillsLayout(t, DESKTOP)
        .lanes.slice(0, WARP_COUNT)
        .map((l) => l.knots[16].x);
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(spread(0)).toBeLessThan(60);
    expect(spread(0.5)).toBeGreaterThan(spread(0));
    expect(spread(1)).toBeGreaterThan(spread(0.5));
    expect(spread(1)).toBeCloseTo(loomGeometry(DESKTOP).colW * (WARP_COUNT - 1), 3);
  });

  it("is built by the scroll: the lit front only grows, and is complete at the end", () => {
    let prev = -1;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const f = educationSkillsLayout(Math.min(t, 1), DESKTOP).fx.front;
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
    expect(educationSkillsLayout(1, DESKTOP).fx.front).toBe(1);
    expect(educationSkillsLayout(0, DESKTOP).fx.front).toBeLessThan(1);
  });

  it("is dim under dense text and still pluckable", () => {
    const fx = educationSkillsLayout(1, DESKTOP).fx;
    expect(fx.intensity).toBeLessThanOrEqual(0.7);
    expect(fx.pluck).toBeGreaterThan(0.5);
  });

  it("reflows on phones: warp threads spread across the width, not tied to a panel", () => {
    const sk = educationSkillsLayout(1, PHONE);
    const xs = sk.lanes.slice(0, WARP_COUNT).map((l) => l.knots[16].x);
    for (const x of xs) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(PHONE.w);
    }
    for (let i = 1; i < xs.length; i += 1) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
    expect(sk.fx.intensity).toBeLessThan(educationSkillsLayout(1, DESKTOP).fx.intensity);
  });
});
