import { describe, expect, it } from "vite-plus/test";
import {
  CLAIMS_GAP,
  HOW_NAV_H,
  LANE_COUNT,
  LANE_LABEL_GAP,
  howAnchors,
  howGeometry,
  howIsList,
  howIsVertical,
  howIWorkLayout,
  howListLayout,
  howStageOpacity,
  howVertical,
  howVerticalAnchors,
  howVerticalU,
  howVerticalY,
  V_CHIP_H,
  V_LABEL_LEN,
  V_PILL_RESERVE,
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

const PORTRAITS: Array<{ w: number; h: number }> = [];
for (let w = 320; w <= 759; w += 13) {
  for (let h = Math.max(568, w); h <= 932; h += 26) PORTRAITS.push({ w, h });
}
PORTRAITS.push({ w: 320, h: 568 }, { w: 360, h: 640 }, ...PHONES);

interface Box {
  readonly name: string;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const box = (name: string, left: number, top: number, w: number, h: number): Box => ({
  name,
  left,
  top,
  right: left + w,
  bottom: top + h,
});

/** Label boxes as the stylesheet draws them, generously sized. */
function verticalBoxes(vp: { w: number; h: number }): Box[] {
  const a = howVerticalAnchors(vp);
  const merge = Math.min(150, a.g.cx - 22);
  return [
    ...a.lanes.map((l, k) => box(`lane ${k}`, l.x, l.y, 14, V_LABEL_LEN)),
    box("odin", a.odin.x, a.odin.y - 8, 60, 16),
    box("claims", a.claims.x - 90, a.claims.y - V_CHIP_H / 2, 180, V_CHIP_H),
    box("heimdall", a.heimdall.x, a.heimdall.y - 8, 90, 16),
    box("merge", a.merge.x - merge, a.merge.y, merge, 28),
    box("saga", a.saga.x, a.saga.y - 8, 50, 16),
  ];
}

describe("howIWork vertical pipeline (portrait phones)", () => {
  it("is used on portrait phones only", () => {
    for (const vp of PORTRAITS) expect(howIsVertical(vp), `@${vp.w}x${vp.h}`).toBe(true);
    for (const vp of [...DESKTOPS, { w: 740, h: 620 }]) expect(howIsVertical(vp)).toBe(false);
  });

  it("never collides two labels, and keeps them between the title and the caption", () => {
    for (const vp of PORTRAITS) {
      const g = howVertical(vp);
      const boxes = verticalBoxes(vp);
      for (const [i, p] of boxes.entries()) {
        const where = `${p.name} @${vp.w}x${vp.h}`;
        expect(p.left, where).toBeGreaterThanOrEqual(6);
        expect(p.right, where).toBeLessThanOrEqual(vp.w - 6);
        expect(p.top, where).toBeGreaterThanOrEqual(g.headBottom);
        expect(p.bottom, where).toBeLessThanOrEqual(g.captionTop);
        for (const q of boxes.slice(i + 1)) {
          const apart =
            p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top;
          expect(apart, `${where} vs ${q.name}`).toBe(true);
        }
      }
      expect(g.captionTop + g.captionH).toBeLessThanOrEqual(vp.h - V_PILL_RESERVE);
    }
  });

  it("flows top to bottom with five lanes inside the viewport", () => {
    for (const vp of PORTRAITS) {
      const g = howVertical(vp);
      const order = [g.y0, g.forkA, g.forkB, g.claimsY, g.mergeA, g.gateY, g.y1];
      expect([...order].sort((p, q) => p - q)).toEqual(order);
      const sk = howIWorkLayout(0.5, vp);
      expect(sk.lanes).toHaveLength(LANE_COUNT);
      for (const lane of sk.lanes)
        for (const [i, k] of lane.knots.entries()) {
          expect(k.x - k.hw).toBeGreaterThan(0);
          expect(k.x + k.hw).toBeLessThan(vp.w);
          if (i > 0) expect(k.y).toBeGreaterThan(lane.knots[i - 1].y);
        }
    }
  });

  it("runs each lane label beside its own straight lane", () => {
    const vp = { w: 390, h: 844 };
    const a = howVerticalAnchors(vp);
    const sk = howIWorkLayout(0.5, vp);
    for (let k = 0; k < LANE_COUNT; k += 1) {
      const body = sk.lanes[k].knots.filter((p) => p.y > a.g.forkB && p.y < a.g.claimsY);
      expect(body.length).toBeGreaterThan(2);
      for (const p of body) expect(p.x - p.hw).toBeGreaterThan(a.lanes[k].x + 14);
    }
  });

  it("brings the lit front to the claims band and the gate during their beats", () => {
    const g = howVertical({ w: 390, h: 844 });
    expect(howVerticalY(g, howVerticalU(g, g.claimsY))).toBeCloseTo(g.claimsY, 5);
    expect(howVerticalU(g, g.claimsY)).toBeCloseTo(0.47, 5);
    expect(howVerticalU(g, g.gateY)).toBeCloseTo(0.72, 5);
    const [claims, gate] = howIWorkLayout(1, { w: 390, h: 844 }).highlights;
    expect([claims.axis, claims.x, gate.axis, gate.x]).toEqual(["y", g.claimsY, "y", g.gateY]);
  });
});

describe("howIWork short landscape and zoomed viewports", () => {
  it("falls back to a list where the diagram cannot hold its labels", () => {
    for (const vp of [
      { w: 844, h: 390 },
      { w: 720, h: 450 },
      { w: 667, h: 375 },
      { w: 932, h: 430 },
    ])
      expect(howIsList(vp), `@${vp.w}x${vp.h}`).toBe(true);
  });

  it("stays pinned on common desktops and portrait phones", () => {
    for (const vp of [...PHONES, ...DESKTOPS])
      expect(howIsList(vp), `@${vp.w}x${vp.h}`).toBe(false);
  });

  it("keeps the list threads inside the left gutter", () => {
    for (const lane of howListLayout(0, { w: 844, h: 390 }).lanes)
      for (const k of lane.knots) expect(k.x + k.hw).toBeLessThan(35);
  });
});

describe("howStageOpacity", () => {
  const at = (scrollY: number): number => howStageOpacity(scrollY, 900, 4140, 900);

  it("is fully visible while pinned and gone shortly after entering or leaving", () => {
    expect(at(900)).toBe(1);
    expect(at(900 + 3240)).toBe(1);
    expect(at(900 + 3240 + 120)).toBe(0);
    expect(at(900 - 240)).toBe(0);
  });
});
