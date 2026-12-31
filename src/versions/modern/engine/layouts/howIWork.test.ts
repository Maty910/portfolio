import { describe, expect, it } from "vite-plus/test";
import {
  CLAIMS_GAP,
  HOW_NAV_H,
  LANE_COUNT,
  LANE_LABEL_GAP,
  howAnchors,
  howGeometry,
  howIWorkLayout,
} from "./index";

/** Every desktop-ish viewport a visitor can realistically have. */
const DESKTOPS: Array<{ w: number; h: number }> = [];
for (let w = 800; w <= 2560; w += 128) {
  for (let h = 600; h <= 1400; h += 100) DESKTOPS.push({ w, h });
}
const PHONES = [
  { w: 360, h: 740 },
  { w: 390, h: 844 },
  { w: 430, h: 932 },
];

/** Rough label block heights, matching the stylesheet (name + verb + clamped duty). */
const CLAIMS_H = 98;
const MERGE_H = 150;
const MERGE_H_LITE = 96;
const SAGA_H = 96;
const SAGA_H_LITE = 46;

describe("howIWork label slots (desktop)", () => {
  it("keeps every label under the nav and the title, at every viewport", () => {
    for (const vp of DESKTOPS) {
      const a = howAnchors(vp);
      const g = a.g;
      const laneTop = a.lanes[0].y - g.hwLane - LANE_LABEL_GAP - g.laneLabelH;
      expect(laneTop, `lane label top @${vp.w}x${vp.h}`).toBeGreaterThanOrEqual(HOW_NAV_H);
      expect(laneTop, `lane label vs title @${vp.w}x${vp.h}`).toBeGreaterThanOrEqual(
        g.titleBottom + 13
      );
      expect(
        a.merge.y - (g.lite ? MERGE_H_LITE : MERGE_H),
        `merge label top @${vp.w}x${vp.h}`
      ).toBeGreaterThanOrEqual(g.titleBottom);
    }
  });

  it("keeps the claims, Heimdall and Saga labels inside the viewport", () => {
    for (const vp of DESKTOPS) {
      const a = howAnchors(vp);
      const g = a.g;
      const claimsBottom = a.claims.yBottom + (CLAIMS_GAP - 6) + CLAIMS_H;
      expect(claimsBottom, `claims @${vp.w}x${vp.h}`).toBeLessThanOrEqual(vp.h - 20);
      const sagaBottom = a.saga.y + (g.lite ? SAGA_H_LITE : SAGA_H);
      expect(sagaBottom, `saga @${vp.w}x${vp.h}`).toBeLessThanOrEqual(vp.h - 12);
      expect(g.colX + g.colW, `column @${vp.w}x${vp.h}`).toBeLessThanOrEqual(vp.w);
      expect(a.heimdall.y).toBeGreaterThan(a.gate.y);
      expect(a.saga.y).toBeGreaterThan(a.heimdall.y);
    }
  });

  it("separates lanes enough for their labels, or drops the duty line", () => {
    for (const vp of DESKTOPS) {
      const g = howAnchors(vp).g;
      const free = g.gap - 2 * g.hwLane - LANE_LABEL_GAP;
      expect(free, `lane gap @${vp.w}x${vp.h}`).toBeGreaterThanOrEqual(g.laneLabelH - 4);
    }
  });

  it("puts the right column after the gate and before the viewport edge", () => {
    for (const vp of DESKTOPS) {
      const g = howGeometry(vp);
      expect(g.colX).toBeGreaterThan(g.gateX);
      expect(g.gateX).toBeGreaterThan(g.mergeA);
      expect(g.colW).toBeGreaterThan(150);
    }
  });

  it("lane geometry in the layout matches the label anchors at the end of the scrub", () => {
    for (const vp of DESKTOPS.filter((_, i) => i % 7 === 0)) {
      const a = howAnchors(vp);
      const sk = howIWorkLayout(0.5, vp);
      for (let k = 0; k < LANE_COUNT; k += 1)
        expect(sk.lanes[k].knots[12].y).toBeCloseTo(a.lanes[k].y, 3);
    }
  });
});

describe("howIWork label slots (phone)", () => {
  it("keeps lanes below the title and inside the viewport", () => {
    for (const vp of PHONES) {
      const a = howAnchors(vp);
      expect(a.g.compact).toBe(true);
      const first = a.lanes[0].y - a.g.hwLane - LANE_LABEL_GAP - a.g.laneLabelH;
      expect(first, `@${vp.w}x${vp.h}`).toBeGreaterThanOrEqual(a.g.titleBottom);
      expect(a.lanes[LANE_COUNT - 1].y + a.g.hwLane).toBeLessThan(vp.h - 120);
      expect(a.heimdall.x).toBeGreaterThan(a.g.gateX);
      expect(a.heimdall.x + a.g.colW).toBeLessThanOrEqual(vp.w);
    }
  });
});
