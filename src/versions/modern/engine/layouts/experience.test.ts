import { describe, expect, it } from "vite-plus/test";
import { MAX_LANES, POINTS, type Skeleton } from "../threads/skeleton";
import {
  createExperienceLayout,
  createMeasuredExperienceLayout,
  experienceLayout,
  fallbackMetrics,
  laneState,
  scrollOffset,
  type ExperienceMetrics,
} from "./experience";

const DESKTOP = { w: 1440, h: 900 };
const PHONE = { w: 390, h: 844 };

/** Mentelem (live), ForIT (ended, with a promotion), Freelance (live) — like the real page. */
function metricsFor(vp: { w: number; h: number }): ExperienceMetrics {
  const base = fallbackMetrics(vp);
  return base;
}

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
      expect(k.glow).toBeGreaterThanOrEqual(0);
    }
  }
  const { fx } = sk;
  for (const v of [fx.intensity, fx.front, fx.pulses, fx.braid, fx.pluck]) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
}

describe("experience layout contract", () => {
  it("satisfies the skeleton contract on desktop and phone for the whole t range", () => {
    for (const vp of [DESKTOP, PHONE]) {
      for (let t = 0; t <= 1.0001; t += 0.0625) checkContract(experienceLayout(Math.min(t, 1), vp));
    }
  });

  it("owns one lane per job, up to the engine limit", () => {
    const m = metricsFor(DESKTOP);
    expect(experienceLayout(0.3, DESKTOP).lanes).toHaveLength(m.jobs.length);
    const many: ExperienceMetrics = {
      ...m,
      jobs: Array.from({ length: 12 }, (_, i) => ({
        top: 300 + i * 300,
        bottom: 500 + i * 300,
        live: false,
      })),
    };
    const sk = createExperienceLayout(() => many)(0.5, DESKTOP);
    expect(sk.lanes).toHaveLength(MAX_LANES);
    checkContract(sk);
  });

  it("uses the measured metrics when the section provides them", () => {
    const m = metricsFor(DESKTOP);
    const shifted: ExperienceMetrics = { ...m, railX: m.railX + 100 };
    const a = createExperienceLayout(() => m)(0, DESKTOP);
    const b = createExperienceLayout(() => shifted)(0, DESKTOP);
    expect(b.lanes[0].knots[0].x - a.lanes[0].knots[0].x).toBeCloseTo(100, 5);
  });
});

describe("createMeasuredExperienceLayout", () => {
  it("starts on analytic metrics and switches to the measured ones, then back on reset", () => {
    const { layout, setMetrics } = createMeasuredExperienceLayout();
    const fallback = layout(0, DESKTOP).lanes[0].knots[0].x;
    expect(fallback).toBeCloseTo(experienceLayout(0, DESKTOP).lanes[0].knots[0].x, 8);

    const m = metricsFor(DESKTOP);
    setMetrics({ ...m, railX: m.railX + 50 });
    expect(layout(0, DESKTOP).lanes[0].knots[0].x - fallback).toBeCloseTo(50, 5);

    setMetrics(null);
    expect(layout(0, DESKTOP).lanes[0].knots[0].x).toBeCloseTo(fallback, 8);
  });
});

describe("scrollOffset (exit progress -> document offset)", () => {
  it("maps t linearly onto the section height and clamps", () => {
    const m = metricsFor(DESKTOP);
    expect(scrollOffset(0, m)).toBe(0);
    expect(scrollOffset(1, m)).toBe(m.height);
    expect(scrollOffset(0.5, m)).toBeCloseTo(m.height / 2, 6);
    expect(scrollOffset(2, m)).toBe(m.height);
    expect(scrollOffset(-1, m)).toBe(0);
  });
});

describe("braid geometry (document space)", () => {
  const m = metricsFor(DESKTOP);
  const [mentelem, forit, freelance] = m.jobs;
  const mid = (j: { top: number; bottom: number }): number => (j.top + j.bottom) / 2;

  it("the live threads are one merged cable above 'now'", () => {
    const d = m.nowY - 120;
    const a = laneState(0, d, DESKTOP, m);
    const c = laneState(2, d, DESKTOP, m);
    expect(a.x).toBeCloseTo(m.railX, 5);
    expect(c.x).toBeCloseTo(m.railX, 5);
    expect(a.glow).toBeGreaterThan(1);
    expect(c.glow).toBeGreaterThan(1);
  });

  // The renderers cannot hide a lane (every thread belongs to one, the Canvas 2D fallback ignores
  // glow and the highlight band adds light regardless), so a strand that does not exist is PARKED
  // dim inside the rope instead of being drawn next to a card it does not belong to.
  it("the ended job is parked dim inside the rope above 'now' and before its own end", () => {
    for (const d of [m.nowY - 120, forit.top - 80]) {
      const s = laneState(1, d, DESKTOP, m);
      expect(s.glow).toBeLessThan(0.25);
      expect(s.peel).toBeLessThan(0.01);
      expect(Math.abs(s.x - m.railX)).toBeLessThanOrEqual(20);
    }
  });

  it("unravels from the merged cable into a weave of distinct strands", () => {
    const d = m.nowY + 160;
    const xs = [0, 1, 2].map((k) => laneState(k, d, DESKTOP, m).x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(5);
  });

  it("a job's thread peels out to the tape column beside its own card", () => {
    for (const [k, job] of m.jobs.entries()) {
      const s = laneState(k, mid(job), DESKTOP, m);
      expect(s.x).toBeCloseTo(m.peelX, 1);
      expect(s.peel).toBeCloseTo(1, 2);
    }
  });

  it("only the job in view is peeled; the others stay in the rope", () => {
    const d = mid(mentelem);
    expect(laneState(2, d, DESKTOP, m).peel).toBeLessThan(0.01);
    expect(Math.abs(laneState(2, d, DESKTOP, m).x - m.railX)).toBeLessThanOrEqual(20);
  });

  it("the ended job is alive only over its own span, then ties off and goes back into the rope", () => {
    expect(laneState(1, mid(forit), DESKTOP, m).glow).toBeGreaterThan(0.8);
    const after = laneState(1, forit.bottom + 120, DESKTOP, m);
    expect(after.glow).toBeLessThan(0.25);
    expect(after.peel).toBeLessThan(0.01);
    expect(Math.abs(after.x - m.railX)).toBeLessThanOrEqual(20);
  });

  it("a live job runs all the way from 'now' to its start knot, then ends", () => {
    const f = freelance;
    expect(laneState(2, mid(mentelem), DESKTOP, m).glow).toBeGreaterThan(0.8);
    expect(laneState(2, mid(forit), DESKTOP, m).glow).toBeGreaterThan(0.8);
    const after = laneState(2, f.bottom + 160, DESKTOP, m);
    expect(after.glow).toBeLessThan(0.25);
    expect(after.peel).toBeLessThan(0.01);
    // Mentelem started where its card ends: nothing of it peeled below, it is back in the rope.
    const below = laneState(0, mentelem.bottom + 120, DESKTOP, m);
    expect(below.glow).toBeLessThan(0.25);
    expect(below.peel).toBeLessThan(0.01);
  });

  it("a strand stays beside its card until its knot: it only ties off there, it does not drift back", () => {
    const j = mentelem;
    const near = laneState(0, j.bottom - 40, DESKTOP, m);
    expect(near.peel).toBeCloseTo(1, 2);
    expect(near.x).toBeCloseTo(m.peelX, 1);
    expect(near.glow).toBeGreaterThan(0.8);
  });

  it("each start is a knot: glow spikes and the ribbon pinches there", () => {
    const j = mentelem;
    const knotD = j.bottom - 14;
    const at = laneState(0, knotD, DESKTOP, m);
    const before = laneState(0, knotD - 220, DESKTOP, m);
    expect(at.glow).toBeGreaterThan(before.glow);
    expect(at.hw).toBeLessThan(before.hw);
  });

  it("the promotion changes the thread: thicker and brighter after it (higher up the page)", () => {
    const promoY = (forit.top + forit.bottom) / 2 - 20;
    const withPromo: ExperienceMetrics = {
      ...m,
      jobs: m.jobs.map((j, i) => (i === 1 ? { ...j, promoY } : j)),
    };
    const after = laneState(1, promoY - 90, DESKTOP, withPromo);
    const before = laneState(1, promoY + 90, DESKTOP, withPromo);
    expect(after.hw).toBeGreaterThan(before.hw * 1.4);
    expect(after.glow).toBeGreaterThan(before.glow * 1.3);
  });

  it("phones get a slimmer braid, still peeling next to the content", () => {
    const pm = metricsFor(PHONE);
    const d = (pm.jobs[0].top + pm.jobs[0].bottom) / 2;
    const s = laneState(0, d, PHONE, pm);
    expect(s.x).toBeCloseTo(pm.peelX, 1);
    expect(s.hw).toBeLessThan(laneState(0, (m.jobs[0].top + m.jobs[0].bottom) / 2, DESKTOP, m).hw);
  });
});

describe("skeleton over scroll", () => {
  it("lanes are viewport-space samples of the document-space braid (scrolling slides it)", () => {
    const m = metricsFor(DESKTOP);
    const t = 0.3;
    const sk = createExperienceLayout(() => m)(t, DESKTOP);
    const s = scrollOffset(t, m);
    const knot = 10;
    const y = sk.lanes[0].knots[knot].y;
    const expected = laneState(0, s + y, DESKTOP, m);
    expect(sk.lanes[0].knots[knot].x).toBeCloseTo(expected.x, 4);
    expect(sk.lanes[0].knots[knot].hw).toBeCloseTo(expected.hw, 4);
  });

  it("the lit front sits at the reading line, and lights everything once the end is in view", () => {
    const m = metricsFor(DESKTOP);
    const layout = createExperienceLayout(() => m);
    const early = layout(0.05, DESKTOP).fx.front;
    expect(early).toBeGreaterThan(0.4);
    expect(early).toBeLessThan(0.9);
    expect(layout(1, DESKTOP).fx.front).toBe(1);
  });

  it("tints the peeled threads through the highlight band at the tape column", () => {
    const m = metricsFor(DESKTOP);
    const sk = createExperienceLayout(() => m)(0.3, DESKTOP);
    expect(sk.highlights[0].x).toBeCloseTo(m.peelX, 5);
    expect(sk.highlights[0].strength).toBeGreaterThan(0);
    expect(sk.highlights[0].hue).toBe(0);
    expect(sk.highlights[1].strength).toBe(0);
  });
});
