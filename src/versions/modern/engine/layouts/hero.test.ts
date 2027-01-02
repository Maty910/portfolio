import { describe, expect, it } from "vite-plus/test";
import { evalLane, makeLanePoint, POINTS } from "../threads/skeleton";
import { HERO_ARMS, heroGeometry, heroLayout, heroShade, heroStore } from "./hero";
import { howVertical } from "./howIWork";

const VIEWPORTS = [
  { w: 1440, h: 900 },
  { w: 1280, h: 640 },
  { w: 1192, h: 1218 },
  { w: 1920, h: 1080 },
  { w: 768, h: 1024 },
  { w: 430, h: 932 },
  { w: 390, h: 844 },
  { w: 360, h: 740 },
];

describe("hero vortex", () => {
  it("winds every arm into the eye, from beyond the screen", () => {
    for (const vp of VIEWPORTS) {
      const g = heroGeometry(vp);
      const { lanes } = heroLayout(0, vp);
      expect(lanes).toHaveLength(HERO_ARMS);
      for (const lane of lanes) {
        const outer = lane.knots[0];
        const inner = lane.knots[POINTS - 1];
        expect(Math.hypot(inner.x - g.cx, inner.y - g.cy)).toBeLessThanOrEqual(g.eye + 1e-6);
        expect(Math.hypot(outer.x - g.cx, outer.y - g.cy)).toBeGreaterThan(
          Math.min(vp.w, vp.h) * 0.8
        );
      }
    }
  });

  it("keeps the eye on screen, in the area the text leaves free", () => {
    for (const vp of VIEWPORTS) {
      const g = heroGeometry(vp);
      expect(g.cx).toBeGreaterThan(vp.w * 0.5);
      expect(g.cx).toBeLessThan(vp.w);
      expect(g.cy).toBeGreaterThan(72);
      expect(g.cy).toBeLessThan(vp.h * 0.4);
    }
  });

  it("dims the threads behind the name and the actions", () => {
    for (const vp of VIEWPORTS) {
      for (const [fx, fy] of [
        [0.1, 0.45],
        [0.4, 0.6],
        [0.2, 0.85],
      ]) {
        expect(heroShade(vp.w * fx, vp.h * fy, vp), `@${vp.w}x${vp.h}`).toBeLessThan(0.35);
      }
      const g = heroGeometry(vp);
      expect(heroShade(g.cx, vp.h * 0.1, vp)).toBeGreaterThan(0.9);
    }
  });

  it("never folds a ribbon: every bend is wider than the ribbon", () => {
    const point = makeLanePoint();
    for (const vp of VIEWPORTS) {
      for (const t of [0, 0.5, 1]) {
        for (const lane of heroLayout(t, vp).lanes) {
          for (let i = 1; i < POINTS - 1; i += 1) {
            const u = i / (POINTS - 1);
            const a = evalLane(lane, u - 0.01, point);
            const [ax, ay] = [a.tx, a.ty];
            const ds = Math.hypot(ax, ay);
            const b = evalLane(lane, u + 0.01, point);
            const turn = Math.abs(Math.atan2(ax * b.ty - ay * b.tx, ax * b.tx + ay * b.ty));
            const length = (ds * 0.02) / (1 / (POINTS - 1));
            const radius = turn < 1e-6 ? Infinity : length / turn;
            // The last turns around the eye are thread-thin cables; a few px may overlap there.
            expect(radius + 4, `@${vp.w}x${vp.h} t=${t} knot ${i}`).toBeGreaterThan(
              lane.knots[i].hw
            );
          }
        }
      }
    }
  });

  it("moves the eye right on squarer screens so it clears the name", () => {
    expect(heroGeometry({ w: 1024, h: 768 }).cx).toBeGreaterThan(1024 * 0.9);
    for (const vp of [
      { w: 1440, h: 900 },
      { w: 1280, h: 640 },
      { w: 1920, h: 1080 },
    ]) {
      expect(heroGeometry(vp).cx).toBeCloseTo(vp.w * 0.8, 6);
    }
  });

  it("dims behind the measured name on short phones only", () => {
    const vp = { w: 360, h: 640 };
    const name = { left: 20, top: 114, right: 306, bottom: 229 };
    expect(heroShade(200, 150, vp)).toBeGreaterThan(0.9);
    expect(heroShade(200, 150, vp, name)).toBeLessThan(0.3);
    expect(heroShade(200, 70, vp, name)).toBeGreaterThan(0.9);
    const tall = { w: 390, h: 844 };
    expect(heroShade(200, 150, tall, name)).toBe(heroShade(200, 150, tall));
    heroStore.name = name;
    const dimmed = heroLayout(0, vp);
    heroStore.name = null;
    expect(dimmed).not.toEqual(heroLayout(0, vp));
  });

  it("unwinds into ordered, uncrossed strands over the trunk on portrait phones", () => {
    const vp = { w: 390, h: 844 };
    const { cx } = howVertical(vp);
    const arms = heroLayout(1, vp).lanes;
    const order = arms
      .map((lane, arm) => ({ arm, x: lane.knots[0].x }))
      .sort((a, b) => a.x - b.x)
      .map((s) => s.arm);
    for (let i = 0; i < POINTS; i += 1) {
      for (let r = 0; r < HERO_ARMS; r += 1) {
        const knot = arms[order[r]].knots[i];
        expect(Math.abs(knot.x - cx)).toBeLessThan(20);
        if (r > 0) expect(knot.x).toBeGreaterThan(arms[order[r - 1]].knots[i].x);
        if (i > 0) expect(knot.y).toBeGreaterThan(arms[order[r]].knots[i - 1].y);
      }
    }
  });

  it("is a little calmer on phones so the name stays dominant", () => {
    expect(heroLayout(0, { w: 390, h: 844 }).fx.intensity).toBeLessThan(
      heroLayout(0, { w: 1440, h: 900 }).fx.intensity
    );
  });
});
