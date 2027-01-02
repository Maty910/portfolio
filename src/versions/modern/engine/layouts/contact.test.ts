import { describe, expect, it } from "vite-plus/test";
import { MAX_LANES, POINTS, type Skeleton } from "../threads/skeleton";
import { heroLayout } from "./hero";
import {
  contactGeometry,
  contactLayout,
  contactStaticLayout,
  createContactLayouts,
  defaultKnotAnchor,
  finaleLayout,
  knotRevision,
  setKnotAnchor,
  setKnotTension,
  type KnotInputs,
} from "./contact";

const DESKTOP = { w: 1440, h: 900 };
const PHONE = { w: 390, h: 844 };

const inputs = (over: Partial<KnotInputs> = {}): KnotInputs => ({
  anchor: { x: 720, y: 450, size: 110 },
  tension: 0,
  ...over,
});

const make = (over: Partial<KnotInputs> = {}) => {
  const state = inputs(over);
  return { state, ...createContactLayouts(() => state) };
};

function checkContract(sk: Skeleton): void {
  expect(sk.lanes.length).toBeGreaterThan(0);
  expect(sk.lanes.length).toBeLessThanOrEqual(MAX_LANES);
  expect(sk.lanes[0].slotStart).toBe(0);
  expect(sk.lanes[sk.lanes.length - 1].slotEnd).toBe(1);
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

const xs = (sk: Skeleton): number[] => sk.lanes[0].knots.map((k) => k.x);
const hasBackwardStep = (values: readonly number[]): boolean =>
  values.some((x, i) => i > 0 && x < values[i - 1] - 0.5);

/** Every lane of `parts` is centred inside the single cable of `cable`, knot by knot. */
function expectStrands(cable: Skeleton, parts: Skeleton): void {
  const whole = cable.lanes[0];
  expect(parts.lanes.reduce((sum, l) => sum + l.slotEnd - l.slotStart, 0)).toBeCloseTo(1, 10);
  for (const lane of parts.lanes) {
    lane.knots.forEach((k, n) => {
      const c = whole.knots[n];
      expect(Math.hypot(k.x - c.x, k.y - c.y)).toBeLessThanOrEqual(c.hw + 1e-6);
    });
  }
}

describe("contact layout contract", () => {
  it("is a valid skeleton for the whole scrub, with and without a measured anchor, any tension", () => {
    for (const anchor of [null, { x: 200, y: 300, size: 60 }, inputs().anchor]) {
      for (const tension of [-0.3, 0, 0.5, 1]) {
        const { contact, finale } = make({ anchor, tension });
        for (const vp of [DESKTOP, PHONE]) {
          for (let t = 0; t <= 1.0001; t += 0.1) {
            checkContract(contact(Math.min(t, 1), vp));
            checkContract(finale(Math.min(t, 1), vp));
          }
        }
      }
    }
  });
});

describe("contact: the field is drawn into a knot", () => {
  it("starts as a wide field at the edges and ends as a thin cable at the knot", () => {
    const { contact } = make();
    const edge = 2; // a tail knot
    const knot = 15;
    expect(contact(0, DESKTOP).lanes[0].knots[edge].hw).toBeGreaterThan(DESKTOP.h * 0.25);
    expect(contact(1, DESKTOP).lanes[0].knots[edge].hw).toBeLessThan(DESKTOP.h * 0.2);
    expect(contact(1, DESKTOP).lanes[0].knots[knot].hw).toBeLessThan(14);
  });

  it("converges monotonically while scrubbing (the neck may only swell while the loop forms)", () => {
    const { contact } = make();
    for (const [index, from] of [
      [2, 0],
      [15, 0.5],
    ] as const) {
      let prev = Infinity;
      for (let t = from; t <= 1.0001; t += 0.05) {
        const hw = contact(Math.min(t, 1), DESKTOP).lanes[0].knots[index].hw;
        expect(hw).toBeLessThanOrEqual(prev + 1e-9);
        prev = hw;
      }
    }
  });

  it("never fans a ribbon wider than the curve it follows (that folds threads into cones)", () => {
    const { contact } = make();
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const knots = contact(Math.min(t, 1), DESKTOP).lanes[0].knots;
      const loopHw = Math.max(...knots.slice(8, 24).map((k) => k.hw));
      const loopTop = Math.min(...knots.slice(6, 26).map((k) => k.y));
      const loopBottom = Math.max(...knots.slice(6, 26).map((k) => k.y));
      const radius = (loopBottom - loopTop) / 2;
      expect(loopHw).toBeLessThanOrEqual(Math.max(radius, 11) * 0.6 + 1e-6);
    }
  });

  it("ties a real loop: x doubles back near the anchor only once tied", () => {
    const { contact } = make();
    expect(hasBackwardStep(xs(contact(0, DESKTOP)))).toBe(false);
    expect(hasBackwardStep(xs(contact(1, DESKTOP)))).toBe(true);
  });

  it("keeps the loop centred on the measured anchor", () => {
    const { state, contact } = make();
    const knots = contact(1, DESKTOP).lanes[0].knots;
    const mid = knots.slice(8, 24);
    const cx = mid.reduce((s, k) => s + k.x, 0) / mid.length;
    const cy = mid.reduce((s, k) => s + k.y, 0) / mid.length;
    expect(Math.abs(cx - state.anchor!.x)).toBeLessThan(state.anchor!.size * 0.4);
    expect(Math.abs(cy - state.anchor!.y)).toBeLessThan(state.anchor!.size * 0.6);
  });

  it("follows the anchor when it moves (phones put the @ elsewhere)", () => {
    const a = make({ anchor: { x: 300, y: 200, size: 60 } }).contact(1, PHONE);
    const b = make({ anchor: { x: 100, y: 500, size: 60 } }).contact(1, PHONE);
    const meanX = (sk: Skeleton): number =>
      sk.lanes[0].knots.slice(8, 24).reduce((s, k) => s + k.x, 0) / 16;
    expect(meanX(a) - meanX(b)).toBeGreaterThan(150);
  });

  it("tails run off both screen edges so the knot is never an island", () => {
    const k = make().contact(1, DESKTOP).lanes[0].knots;
    expect(k[0].x).toBeLessThan(0);
    expect(k[POINTS - 1].x).toBeGreaterThan(DESKTOP.w);
  });

  it("lights the cream highlight on the knot", () => {
    const { contact, state } = make();
    expect(contact(0, DESKTOP).highlights[0].strength).toBe(0);
    const h = contact(1, DESKTOP).highlights[0];
    expect(h.strength).toBeGreaterThan(0.2);
    expect(h.x).toBeCloseTo(state.anchor!.x, 5);
    expect(h.hue).toBe(0);
  });
});

describe("contact: tension (copy tightens the knot)", () => {
  const spanOf = (sk: Skeleton): number => {
    const y = sk.lanes[0].knots.slice(6, 26).map((k) => k.y);
    return Math.max(...y) - Math.min(...y);
  };
  const widthOf = (sk: Skeleton): number => {
    const x = xs(sk).slice(6, 26);
    return Math.max(...x) - Math.min(...x);
  };

  it("pulls the loop in, narrows the cable and brightens it", () => {
    const loose = make({ tension: 0 }).contact(1, DESKTOP);
    const tight = make({ tension: 1 }).contact(1, DESKTOP);
    expect(spanOf(tight)).toBeLessThan(spanOf(loose) * 0.85);
    expect(widthOf(tight)).toBeLessThan(widthOf(loose));
    expect(tight.lanes[0].knots[15].hw).toBeLessThan(loose.lanes[0].knots[15].hw);
    expect(tight.lanes[0].knots[15].glow).toBeGreaterThan(loose.lanes[0].knots[15].glow);
    expect(tight.fx.intensity).toBeGreaterThan(loose.fx.intensity);
  });

  it("the elastic release may overshoot (negative tension) and stays loosened, never degenerate", () => {
    const loose = make({ tension: 0 }).contact(1, DESKTOP);
    const over = make({ tension: -0.2 }).contact(1, DESKTOP);
    expect(spanOf(over)).toBeGreaterThan(spanOf(loose));
    checkContract(over);
  });

  it("the layout reads its inputs live (no stale closure)", () => {
    const { state, contact } = make();
    const before = contact(1, DESKTOP).lanes[0].knots[15].hw;
    (state as { tension: number }).tension = 1;
    expect(contact(1, DESKTOP).lanes[0].knots[15].hw).toBeLessThan(before);
  });
});

describe("finale: the knot lets go and the field returns to the hero", () => {
  it("continues from the contact cable: every arm starts as a strand of it", () => {
    const { contact, finale } = make();
    for (const vp of [DESKTOP, PHONE]) {
      expectStrands(contact(1, vp), finale(0, vp));
    }
  });

  it("closes the loop: the last frame is the hero's first frame", () => {
    const { finale } = make();
    for (const vp of [DESKTOP, PHONE]) {
      const end = finale(1, vp).lanes;
      const hero = heroLayout(0, vp).lanes;
      expect(end).toHaveLength(hero.length);
      hero.forEach((arm, n) => {
        for (let i = 0; i < POINTS; i += 1) {
          expect(end[n].knots[i].x).toBeCloseTo(arm.knots[i].x, 5);
          expect(end[n].knots[i].y).toBeCloseTo(arm.knots[i].y, 5);
          expect(end[n].knots[i].hw).toBeCloseTo(arm.knots[i].hw, 5);
        }
        expect(end[n].tone).toBeCloseTo(arm.tone ?? -1, 5);
      });
      expect(finale(1, vp).fx.pluck).toBe(1);
    }
  });

  it("opens the single cable out into a far wider figure", () => {
    const { finale } = make();
    const spread = (t: number): number => {
      const ys = finale(t, DESKTOP).lanes.map((lane) => lane.knots[15].y);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(spread(1)).toBeGreaterThan(spread(0) + DESKTOP.h * 0.25);
  });
});

describe("geometry fallbacks", () => {
  it("falls back to a centred anchor inside the viewport when nothing was measured", () => {
    for (const vp of [DESKTOP, PHONE]) {
      const a = defaultKnotAnchor(vp);
      expect(a.x).toBeGreaterThan(0);
      expect(a.x).toBeLessThan(vp.w);
      expect(a.y).toBeGreaterThan(0);
      expect(a.y).toBeLessThan(vp.h);
      expect(a.size).toBeGreaterThan(20);
    }
  });

  it("sanitises a broken measurement (NaN, zero size) instead of drawing garbage", () => {
    const g = contactGeometry(DESKTOP, { x: Number.NaN, y: 10, size: 0 });
    expect(Number.isFinite(g.x + g.y + g.size)).toBe(true);
    expect(g.size).toBeGreaterThan(0);
  });
});

describe("layout revision (renderers cache skeletons; live inputs must invalidate the cache)", () => {
  it("bumps only when an input really changes", () => {
    setKnotTension(0);
    setKnotAnchor(null);
    const r0 = knotRevision();
    setKnotTension(0);
    setKnotAnchor(null);
    expect(knotRevision()).toBe(r0);
    setKnotTension(0.5);
    expect(knotRevision()).toBe(r0 + 1);
    setKnotAnchor({ x: 1, y: 2, size: 30 });
    expect(knotRevision()).toBe(r0 + 2);
    setKnotAnchor({ x: 1, y: 2, size: 30 });
    expect(knotRevision()).toBe(r0 + 2);
    setKnotTension(0);
    setKnotAnchor(null);
  });

  it("is exposed on both registered layouts so an engine that supports it can read it", () => {
    for (const layout of [contactLayout, finaleLayout]) {
      const rev = (layout as { revision?: () => number }).revision;
      expect(typeof rev).toBe("function");
      expect(rev?.()).toBe(knotRevision());
    }
  });
});

describe("stacked email (phones: the domain sits on a second line)", () => {
  it("runs the cable above the email and hangs the loop down around the @", () => {
    const anchor = { x: 250, y: 330, size: 49, stacked: true };
    const sk = make({ anchor }).contact(1, PHONE);
    const knots = sk.lanes[0].knots;
    expect(knots[0].y).toBeLessThan(anchor.y - anchor.size * 0.5);
    expect(knots[POINTS - 1].y).toBeLessThan(anchor.y - anchor.size * 0.5);
    expect(Math.max(...knots.slice(6, 26).map((k) => k.y))).toBeGreaterThan(anchor.y);
    checkContract(sk);
  });

  it("keeps the default (single line) cable below the email", () => {
    const anchor = { x: 720, y: 450, size: 110 };
    const knots = make({ anchor }).contact(1, DESKTOP).lanes[0].knots;
    expect(knots[0].y).toBeGreaterThan(anchor.y + anchor.size * 0.5);
  });

  it("the finale still continues from the stacked knot", () => {
    const { contact, finale } = make({ anchor: { x: 250, y: 330, size: 49, stacked: true } });
    expectStrands(contact(1, PHONE), finale(0, PHONE));
  });
});

describe("reduced motion: a composed, static knot", () => {
  it("always shows the tied knot, whatever the scroll progress", () => {
    const { contact, contactStatic } = make();
    for (const t of [0, 0.3, 0.7, 1]) {
      const a = contactStatic(t, DESKTOP).lanes[0].knots;
      const b = contact(1, DESKTOP).lanes[0].knots;
      for (let i = 0; i < POINTS; i += 1) {
        expect(a[i].x).toBeCloseTo(b[i].x, 6);
        expect(a[i].y).toBeCloseTo(b[i].y, 6);
        expect(a[i].hw).toBeCloseTo(b[i].hw, 6);
      }
    }
  });

  it("is registered-ready (exported, revision-aware)", () => {
    expect(typeof contactStaticLayout).toBe("function");
    expect((contactStaticLayout as { revision?: () => number }).revision?.()).toBe(knotRevision());
  });
});
