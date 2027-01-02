import { describe, expect, it } from "vite-plus/test";
import {
  evalLane,
  makeLanePoint,
  MAX_LANES,
  POINTS,
  type Skeleton,
  type Viewport,
} from "../threads/skeleton";
import {
  createProjectsLayout,
  createProjectsStore,
  detailGeometry,
  detailKnots,
  fallbackGeometry,
  FOCUS_LINE,
  LANES,
  LOOP_KNOTS,
  MAX_LOOPS,
  planLoops,
  scrollOf,
  type ProjectItemGeometry,
  type ProjectsGeometry,
  type ProjectsStore,
  SOLO_LOOP_KNOTS,
} from "./projects";

const DESKTOP: Viewport = { w: 1440, h: 900 };
const PHONE: Viewport = { w: 390, h: 844 };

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

/** Ten items like the real page: loop items spaced ~0.9 viewport apart, then a compact archive. */
function geometryFor(vp: Viewport): ProjectsGeometry {
  const items: ProjectItemGeometry[] = [];
  for (let i = 0; i < 7; i += 1) {
    const top = vp.h * (1 + i * 0.85);
    items.push({
      kind: "loop",
      tieY: top + 90,
      cx: vp.w * 0.78,
      cy: top + vp.h * 0.4,
      rx: 190,
      ry: 140,
    });
  }
  for (let i = 0; i < 3; i += 1) {
    const y = vp.h * (1 + 7 * 0.85) + i * 84;
    items.push({ kind: "plain", tieY: y, cx: vp.w * 0.8, cy: y, rx: 30, ry: 22 });
  }
  return { height: vp.h * (1 + 7 * 0.85) + 3 * 84 + vp.h * 0.4, railX: 31, sweepEnd: vp.h, items };
}

const storeWith = (vp: Viewport, wound: number): ProjectsStore => {
  const store = createProjectsStore();
  store.geometry = geometryFor(vp);
  store.wound = store.geometry.items.map(() => wound);
  return store;
};

describe("projects layout contract", () => {
  it("satisfies the skeleton contract over the whole scroll, wound or not, both form factors", () => {
    for (const vp of [DESKTOP, PHONE]) {
      for (const wound of [0, 0.5, 1]) {
        const layout = createProjectsLayout(storeWith(vp, wound));
        for (let t = 0; t <= 1.0001; t += 0.0625) checkContract(layout(Math.min(t, 1), vp));
      }
    }
  });

  it("works before the DOM is measured (fallback geometry)", () => {
    const layout = createProjectsLayout(createProjectsStore());
    for (const vp of [DESKTOP, PHONE]) for (const t of [0, 0.5, 1]) checkContract(layout(t, vp));
  });

  it("describes 3 bundles that follow the same path, a little apart, so the fork has a target per slot", () => {
    const sk = createProjectsLayout(storeWith(DESKTOP, 1))(0.4, DESKTOP);
    expect(sk.lanes).toHaveLength(LANES);
    const [a, b, c] = sk.lanes;
    for (let i = 0; i < POINTS; i += 1) {
      expect(Math.abs(b.knots[i].x - a.knots[i].x)).toBeLessThan(140);
      expect(Math.abs(c.knots[i].x - a.knots[i].x)).toBeLessThan(140);
      expect(Math.abs(b.knots[i].y - a.knots[i].y)).toBeLessThan(140);
    }
    expect(c.knots).not.toEqual(a.knots);
  });

  it("keeps the thread continuous in y: no knot jumps back up the rail", () => {
    const vp = DESKTOP;
    const layout = createProjectsLayout(storeWith(vp, 0));
    for (let t = 0.2; t < 0.8; t += 0.01) {
      const knots = layout(t, vp).lanes[0].knots;
      const rail = knots.filter((k) => Math.abs(k.x - 31) < 1);
      for (let i = 1; i < rail.length; i += 1)
        expect(rail[i].y).toBeGreaterThanOrEqual(rail[i - 1].y - 1e-6);
    }
  });
});

describe("loop planning", () => {
  it("never plans more than MAX_LOOPS and never overlapping loops", () => {
    const vp = DESKTOP;
    const g = geometryFor(vp);
    const wound = g.items.map(() => 1);
    for (let t = 0; t <= 1; t += 0.02) {
      const plans = planLoops(g, wound, scrollOf(g, t, vp.h), vp);
      expect(plans.length).toBeLessThanOrEqual(MAX_LOOPS);
      for (let i = 1; i < plans.length; i += 1) {
        expect(plans[i].entryY).toBeGreaterThan(plans[i - 1].exitY);
      }
    }
  });

  it("only loop-capable items carry a loop; archive rows never do", () => {
    const vp = DESKTOP;
    const g = geometryFor(vp);
    const plans = planLoops(
      g,
      g.items.map(() => 1),
      g.height - vp.h,
      vp
    );
    for (const p of plans) expect(g.items[p.index].kind).toBe("loop");
  });

  it("prefers wound items when more candidates are on screen than slots", () => {
    const vp: Viewport = { w: 1440, h: 1400 };
    const g = geometryFor(vp);
    const s = scrollOf(g, 0.3, vp.h);
    const wound = g.items.map((_, i) => (i === 2 ? 1 : 0));
    const plans = planLoops(g, wound, s, vp);
    if (plans.length === MAX_LOOPS) expect(plans.some((p) => p.index === 2)).toBe(true);
  });
});

describe("winding", () => {
  const vp = DESKTOP;

  it("a wound item wraps the thumbnail: knots surround its centre", () => {
    const store = storeWith(vp, 1);
    const g = store.geometry!;
    // Scroll so item 1 sits at the focus line.
    const s = g.items[1].cy - vp.h * FOCUS_LINE;
    const t = s / (g.height - vp.h);
    const knots = createProjectsLayout(store)(t, vp).lanes[0].knots;
    const item = g.items[1];
    const cx = item.cx;
    const cy = item.cy - s;
    const around = knots.filter(
      (k) => Math.hypot(k.x - cx, (k.y - cy) * (item.rx / item.ry)) < item.rx * 1.6
    );
    expect(around.length).toBeGreaterThanOrEqual(LOOP_KNOTS - 4);
    const xs = around.map((k) => k.x);
    expect(Math.min(...xs)).toBeLessThan(cx - item.rx * 0.8);
    expect(Math.max(...xs)).toBeGreaterThan(cx + item.rx * 0.8);
  });

  it("hugs an orb: its turns sit closer than around a thumbnail", () => {
    const reach = (orb: boolean): number => {
      const store = storeWith(vp, 1);
      const g = store.geometry!;
      store.geometry = { ...g, items: g.items.map((it) => ({ ...it, ry: it.rx, orb })) };
      const item = store.geometry.items[1];
      const s = item.cy - vp.h * FOCUS_LINE;
      const outer = createProjectsLayout(store)(s / (g.height - vp.h), vp).lanes[LANES - 1];
      return Math.max(...outer.knots.map((k) => k.x - item.cx));
    };
    expect(reach(true)).toBeLessThan(reach(false));
    expect(reach(true)).toBeGreaterThan(geometryFor(vp).items[1].rx);
  });

  it("wraps an orb roundly: small angular steps at an even radius", () => {
    const base = storeWith(vp, 1);
    const g = base.geometry!;
    const orb = { ...g.items[1], ry: g.items[1].rx, orb: true };
    base.geometry = { ...g, items: [orb] };
    const s = orb.cy - vp.h * FOCUS_LINE;
    const lane = createProjectsLayout(base)(s / (g.height - vp.h), vp).lanes[0];
    expect(lane.smooth).toBe(true);

    // The knots travelling around the orb: entry + approach before them, pre-exit + exit after.
    const first = lane.knots.findIndex(
      (k) => Math.hypot(k.x - orb.cx, k.y - (orb.cy - s)) < 1.9 * orb.rx
    );
    const circle = lane.knots.slice(first, first + SOLO_LOOP_KNOTS - 4);
    const angles = circle.map((k) => Math.atan2(k.y - (orb.cy - s), k.x - orb.cx));
    for (let i = 1; i < angles.length; i += 1) {
      const step = Math.atan2(
        Math.sin(angles[i] - angles[i - 1]),
        Math.cos(angles[i] - angles[i - 1])
      );
      expect(Math.abs(step)).toBeLessThan((30 * Math.PI) / 180);
    }

    // The curve itself, between knots, stays near the circle (no flat sides).
    const radius = circle.map((k) => Math.hypot(k.x - orb.cx, k.y - (orb.cy - s)));
    const out = makeLanePoint();
    for (let i = 1; i < circle.length - 2; i += 1) {
      evalLane(lane, (first + i + 0.5) / (POINTS - 1), out);
      const mid = Math.hypot(out.x - orb.cx, out.y - (orb.cy - s));
      expect(Math.abs(mid - (radius[i] + radius[i + 1]) / 2)).toBeLessThan(radius[i] * 0.01);
    }
  });

  it("an unwound item stays on the rail", () => {
    const store = storeWith(vp, 0);
    const g = store.geometry!;
    const s = g.items[1].cy - vp.h * FOCUS_LINE;
    const knots = createProjectsLayout(store)(s / (g.height - vp.h), vp).lanes[0].knots;
    for (const k of knots) expect(k.x).toBeLessThan(vp.w * 0.5);
  });

  it("tightens: a wound cord is thinner than the loose rail", () => {
    const g = storeWith(vp, 1).geometry!;
    const s = g.items[1].cy - vp.h * FOCUS_LINE;
    const t = s / (g.height - vp.h);
    const loose = createProjectsLayout(storeWith(vp, 0))(t, vp).lanes[0].knots;
    const tight = createProjectsLayout(storeWith(vp, 1))(t, vp).lanes[0].knots;
    const min = (ks: readonly { hw: number }[]): number => Math.min(...ks.map((k) => k.hw));
    expect(min(tight)).toBeLessThan(min(loose));
  });

  it("winding is continuous: half-wound knots sit between loose and wound", () => {
    const g = storeWith(vp, 1).geometry!;
    const s = g.items[1].cy - vp.h * FOCUS_LINE;
    const t = s / (g.height - vp.h);
    const at = (w: number) => createProjectsLayout(storeWith(vp, w))(t, vp).lanes[0].knots;
    const [a, b, c] = [at(0), at(0.5), at(1)];
    for (let i = 0; i < POINTS; i += 1) {
      const lo = Math.min(a[i].x, c[i].x) - 80;
      const hi = Math.max(a[i].x, c[i].x) + 80;
      expect(b[i].x).toBeGreaterThanOrEqual(lo);
      expect(b[i].x).toBeLessThanOrEqual(hi);
    }
  });
});

describe("header sweep", () => {
  it("at the very top the thread is the loose field, centred; it ends on the rail", () => {
    const store = storeWith(DESKTOP, 0);
    const layout = createProjectsLayout(store);
    const top = layout(0, DESKTOP).lanes[0].knots;
    expect(top[0].hw).toBeGreaterThan(DESKTOP.h * 0.1);
    const end = layout(1, DESKTOP).lanes[0].knots;
    expect(end[POINTS - 1].x).toBeCloseTo(store.geometry!.railX, 1);
  });
});

describe("detail fork", () => {
  it("fork 0 is the list, fork 1 is the three lanes", () => {
    const vp = DESKTOP;
    const store = storeWith(vp, 1);
    const layout = createProjectsLayout(store);
    const list = layout(0.4, vp);
    store.fork = 1;
    store.detail = { rows: [400, 600, 800], railX: 31 };
    const open = layout(0.4, vp);
    expect(open.lanes[0].knots).not.toEqual(list.lanes[0].knots);
    const rowsAtEnd = open.lanes.map((l) => l.knots[POINTS - 1].y);
    expect(rowsAtEnd[0]).toBeCloseTo(400, 3);
    expect(rowsAtEnd[1]).toBeCloseTo(600, 3);
    expect(rowsAtEnd[2]).toBeCloseTo(800, 3);
    for (const sk of [list, open]) checkContract(sk);
  });

  it("the lanes start as one trunk and diverge only after the fork", () => {
    const d = detailGeometry(DESKTOP, { rows: [300, 500, 700], railX: 31 });
    const lanes = [0, 1, 2].map((l) => detailKnots(d, l));
    expect(lanes[0][3].y).toBeCloseTo(lanes[2][3].y, 6);
    expect(lanes[0][POINTS - 1].y).toBeLessThan(lanes[2][POINTS - 1].y);
  });

  it("every fork value in between satisfies the contract (phone too)", () => {
    for (const vp of [DESKTOP, PHONE]) {
      const store = storeWith(vp, 1);
      const layout = createProjectsLayout(store);
      for (let f = 0; f <= 1.0001; f += 0.125) {
        store.fork = Math.min(f, 1);
        checkContract(layout(0.5, vp));
      }
    }
  });

  it("on phones each lane leaves the rail beside its own measured section", () => {
    // The second row is on screen, the first one already scrolled above it, the third below.
    const d = detailGeometry(PHONE, { rows: [-200, 400, 1600], railX: 10 });
    [-200, 400, 1600].forEach((row, lane) => {
      const knots = detailKnots(d, lane);
      expect(knots).toHaveLength(POINTS);
      expect(knots[POINTS - 1].y).toBeCloseTo(row, 6);
      expect(knots[0].x).toBe(10);
      expect(knots[0].y).toBeLessThan(0);
      for (let i = 1; i < POINTS; i += 1) {
        expect(knots[i].y).toBeGreaterThanOrEqual(knots[i - 1].y - 1e-6);
      }
    });
  });

  it("on phones without anchors yet the fork waits near the top", () => {
    expect(detailGeometry(PHONE, null).rows[2]).toBeLessThan(PHONE.h * 0.4);
  });
});

describe("fallback geometry", () => {
  it("is inside a finite, positive scroll range", () => {
    for (const vp of [DESKTOP, PHONE]) {
      const g = fallbackGeometry(vp);
      expect(g.height).toBeGreaterThan(vp.h);
      expect(scrollOf(g, 1, vp.h)).toBeCloseTo(g.height - vp.h, 6);
    }
  });
});
