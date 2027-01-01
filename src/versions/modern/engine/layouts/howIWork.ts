import { clamp, lerp, smoothstep } from "../math";
import {
  buildLane,
  isCompact,
  NO_HIGHLIGHT,
  slotRanges,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";

/** Number of parallel Thor lanes. Matches the five real `p27/*` branches. */
export const LANE_COUNT = 5;

/** Height of the fixed nav; the stage never places anything under it. */
export const HOW_NAV_H = 72;

/**
 * Pipeline geometry, shared by the layout (WebGL) and by the HTML labels so both agree
 * without the DOM ever reading from the GPU. All values are viewport px.
 *
 * Vertical budget (desktop): nav -> title -> lane label -> lanes -> claims label -> bottom margin.
 * The lanes are fitted into whatever is left, so labels can never collide with the nav, the
 * title, each other or a neighbouring thread, at any viewport height.
 */
export interface HowGeometry {
  readonly compact: boolean;
  /** Start / end of the whole pipeline (u = 0 / u = 1). */
  readonly x0: number;
  readonly x1: number;
  /** Where the trunk splits into lanes (start, end of the fork). */
  readonly forkA: number;
  readonly forkB: number;
  /** Claims band x. */
  readonly claimsX: number;
  /** Where lanes start converging, and the gate x. */
  readonly mergeA: number;
  readonly gateX: number;
  readonly cy: number;
  readonly gap: number;
  readonly hwLane: number;
  readonly hwCable: number;
  /** Bottom edge of the section title (nothing of the pipeline goes above it). */
  readonly titleBottom: number;
  /** Height reserved above each lane for its label. */
  readonly laneLabelH: number;
  /** Lane labels carry their one-line duty (false when lanes are too close). */
  readonly laneDuty: boolean;
  /** Short viewport: Heimdall / Saga keep name and verb only; the merge label drops its stats. */
  readonly lite: boolean;
  /** Left edge and max width of the column right of the gate (Heimdall, merge, Saga). */
  readonly colX: number;
  readonly colW: number;
  /** Max width of the Odin label so it stays left of the fork. */
  readonly odinW: number;
  /** Odin sits under the trunk and keeps its duty line only when it fits beside the fork. */
  readonly odinDuty: boolean;
}

/** Clear space between a ribbon's edge (halo included) and the label above / below it. */
export const LANE_LABEL_GAP = 12;
export const CLAIMS_GAP = 22;
const HEIMDALL_H = 112;
const HEIMDALL_H_LITE = 46;

/** Title size as the stylesheet resolves it: min(--t-h2, 11.5svh). */
export const howTitleSize = (w: number, h: number): number =>
  Math.min(clamp(19.2 + 0.074 * w, 44, 128), h * 0.115);

/** Desktop: lane gap and centre line that fit between the title and the claims label. */
function desktopFit(vp: Viewport, titleBottom: number, labelH: number) {
  const hwLane = clamp(vp.h * 0.018, 9, 20);
  const bottom = vp.h - 28 - 98 - CLAIMS_GAP - hwLane;
  const top = titleBottom + 14 + labelH + LANE_LABEL_GAP + hwLane;
  return { gap: (bottom - top) / (LANE_COUNT - 1), cy: (top + bottom) / 2 };
}

const titleBottomOf = ({ w, h }: Viewport): number => HOW_NAV_H + 24 + howTitleSize(w, h) * 0.92;

/**
 * True on wide-but-short screens (landscape phones, 200% zoom) where the pinned diagram cannot
 * hold its labels: the section then unpins and shows the steps as a plain list. Portrait phones
 * keep their own layout.
 */
export function howIsList(vp: Viewport): boolean {
  if (vp.w <= vp.h) return false;
  if (isCompact(vp)) return vp.h < 600;
  return desktopFit(vp, titleBottomOf(vp), 20).gap < 48;
}

export function howGeometry(vp: Viewport): HowGeometry {
  const { w, h } = vp;
  const compact = isCompact(vp);
  const titleBottom = titleBottomOf(vp);

  if (compact) {
    const gap = clamp(h * 0.075, 52, 66);
    return {
      compact,
      x0: w * 0.05,
      x1: w * 0.95,
      forkA: w * 0.2,
      forkB: w * 0.35,
      claimsX: w * 0.47,
      mergeA: w * 0.62,
      gateX: w * 0.74,
      cy: h * 0.54,
      gap,
      hwLane: 7,
      hwCable: 5,
      titleBottom,
      laneLabelH: 16,
      laneDuty: false,
      lite: true,
      colX: w * 0.74,
      colW: Math.min(100, w - (w * 0.74 + 10) - 8),
      odinW: 90,
      odinDuty: false,
    };
  }

  const hwLane = clamp(h * 0.018, 9, 20);
  let laneLabelH = 44;
  let laneDuty = true;
  let fitted = desktopFit(vp, titleBottom, laneLabelH);
  if (fitted.gap < 78 || w < 1100) {
    // Narrow or short: lane labels keep the branch name only (no room for the duty line).
    laneLabelH = 20;
    laneDuty = false;
    fitted = desktopFit(vp, titleBottom, laneLabelH);
  }
  const gap = clamp(fitted.gap, 48, 118);
  const cy = fitted.cy;

  const x0 = w * 0.07;
  const x1 = w * 0.955;
  const forkA = w * 0.2;
  const gateX = w * (0.66 + 0.08 * clamp((w - 760) / 600));
  const hwCable = 9;
  const colX = gateX + 26;
  const roomBelow = h - 24 - (cy + hwCable + 16);
  const roomAbove = cy - hwCable - 16 - titleBottom;
  const lite = roomBelow < 16 + HEIMDALL_H + 22 + 96 || roomAbove < 160;
  return {
    compact,
    x0,
    x1,
    forkA,
    forkB: w * 0.36,
    claimsX: w * 0.48,
    mergeA: gateX - w * 0.13,
    gateX,
    cy,
    gap,
    hwLane,
    hwCable,
    titleBottom,
    laneLabelH,
    laneDuty,
    lite,
    colX,
    colW: Math.min(w * 0.97 - colX, 272),
    odinW: forkA - x0 - 14,
    odinDuty: forkA - x0 - 14 >= 150 && h - (cy + hwLane + 12) - 120 >= 90,
  };
}

/** Beats of the scrub, in t (0..1). The front (lit part of the threads) runs 0 -> 1 across them. */
export const HOW_BEATS = {
  fork: [0.1, 0.3],
  claims: [0.4, 0.52],
  converge: [0.56, 0.74],
  gate: [0.66, 0.78],
} as const;

/** Front position along the pipeline for a given scrub progress. */
export const howFront = (t: number): number => clamp(t / 0.96);

/** u (0..1 along the pipeline) of a viewport x. */
export const howU = (g: HowGeometry, x: number): number => (x - g.x0) / (g.x1 - g.x0);

/** t at which the front reaches `u`; used to reveal HTML labels exactly when the thread lights up. */
export const howTAt = (u: number): number => clamp(u * 0.96);

export const howIWorkLayout: ThreadLayout = (t: number, vp: Viewport): Skeleton => {
  const g = howGeometry(vp);
  const forkOpen = smoothstep(HOW_BEATS.fork[0], HOW_BEATS.fork[1], t);
  const converge = smoothstep(HOW_BEATS.converge[0], HOW_BEATS.converge[1], t);
  const ranges = slotRanges(LANE_COUNT);

  const lanes = ranges.map(([a, b], k) =>
    buildLane(a, b, (u) => {
      const x = lerp(g.x0, g.x1, u);
      const spread = smoothstep(g.forkA, g.forkB, x) * forkOpen;
      const toGate = smoothstep(g.mergeA, g.gateX, x) * converge;
      const offset = (k - (LANE_COUNT - 1) / 2) * g.gap * spread * (1 - toGate);
      const pinch = Math.exp(-(((x - g.gateX) / (vp.w * 0.028)) ** 2)) * converge;
      const afterGate = smoothstep(g.gateX, g.gateX + vp.w * 0.05, x) * converge;
      const body = lerp(g.hwLane * 0.75, g.hwLane, smoothstep(g.forkA, g.forkB, x));
      const hw = lerp(body, g.hwCable, toGate) * (1 - pinch * 0.55);
      // The merged cable is the whole branch: brighter once the lanes were approved.
      const glow = 1 + afterGate * 0.35 + pinch * 0.6;
      return { x, y: g.cy + offset, hw, glow };
    })
  );

  const claims = smoothstep(HOW_BEATS.claims[0], HOW_BEATS.claims[1], t);
  const gate = smoothstep(HOW_BEATS.gate[0], HOW_BEATS.gate[1], t);

  return {
    lanes,
    fx: {
      intensity: 0.92,
      front: howFront(t),
      pulses: lerp(0.2, 1, smoothstep(0.1, 0.4, t)),
      braid: 0.5,
      pluck: 0.35,
    },
    highlights: [
      claims > 0
        ? { x: g.claimsX, hw: g.compact ? 10 : 16, strength: claims, hue: 0 }
        : NO_HIGHLIGHT,
      gate > 0 ? { x: g.gateX, hw: g.compact ? 14 : 22, strength: gate, hue: 1 } : NO_HIGHLIGHT,
    ],
  };
};

/**
 * How visible the stage's HTML is while the section enters or leaves the pin. The HTML scrolls
 * with the page but the threads stay put, so it fades before they can strike through it.
 */
export function howStageOpacity(scrollY: number, top: number, height: number, vh: number): number {
  const entering = (top - scrollY) / vh;
  const leaving = (scrollY - (top + height - vh)) / vh;
  return Math.min(clamp(1 - entering * 4), clamp(1 - leaving * 12));
}

/** The unpinned list: the five lanes run straight down the left gutter, clear of the text. */
export const howListLayout: ThreadLayout = (_t: number, vp: Viewport): Skeleton => {
  const gutter = clamp(9.6 + 0.03 * vp.w, 20, 72);
  const x = clamp(gutter * 0.5, 10, 40);
  return {
    lanes: slotRanges(LANE_COUNT).map(([a, b], k) =>
      buildLane(a, b, (u) => ({
        x: x + (k - (LANE_COUNT - 1) / 2) * 3.5,
        y: lerp(-20, vp.h + 20, u),
        hw: 0.6,
      }))
    ),
    fx: { intensity: 0.42, front: 1, pulses: 0.3, braid: 0.2, pluck: 0.2 },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
};

export interface HowAnchors {
  readonly g: HowGeometry;
  /** Left edge / vertical center of each lane label. */
  readonly lanes: ReadonlyArray<{ readonly x: number; readonly y: number; readonly t: number }>;
  readonly odin: { readonly x: number; readonly y: number; readonly t: number };
  readonly claims: { readonly x: number; readonly yTop: number; readonly yBottom: number };
  readonly gate: { readonly x: number; readonly y: number; readonly t: number };
  /** Merge label: bottom-anchored above the merged cable, in the column right of the gate. */
  readonly merge: { readonly x: number; readonly y: number; readonly t: number };
  /** Heimdall label: top-anchored below the cable. */
  readonly heimdall: { readonly x: number; readonly y: number; readonly t: number };
  /** Saga label: top-anchored under Heimdall. */
  readonly saga: { readonly x: number; readonly y: number; readonly t: number };
}

/** Where the HTML labels sit, and the scrub time at which each becomes visible. */
export function howAnchors(vp: Viewport): HowAnchors {
  const g = howGeometry(vp);
  const laneX = g.forkB + (g.compact ? -6 : 10);
  const laneY = (k: number): number => g.cy + (k - (LANE_COUNT - 1) / 2) * g.gap;
  const heimdallY = g.cy + g.hwCable + 16;
  const heimdallH = g.lite ? HEIMDALL_H_LITE : HEIMDALL_H;
  const mergeX = g.compact ? g.x1 : g.colX;
  const gateT = howTAt(howU(g, g.gateX));
  return {
    g,
    lanes: Array.from({ length: LANE_COUNT }, (_, k) => ({
      x: laneX,
      y: laneY(k),
      t: howTAt(howU(g, laneX)) + 0.02,
    })),
    odin: { x: g.x0, y: g.cy, t: 0.0 },
    claims: {
      x: g.claimsX,
      yTop: laneY(0) - g.hwLane - g.gap * 0.35,
      yBottom: laneY(LANE_COUNT - 1) + g.hwLane + 6,
    },
    gate: { x: g.gateX, y: g.cy, t: gateT },
    merge: {
      x: mergeX,
      y: g.cy - g.hwCable - (g.compact ? 10 : 16),
      t: howTAt(howU(g, g.colX + 40)) + 0.03,
    },
    heimdall: g.compact
      ? { x: g.gateX + 10, y: g.cy + g.hwCable + 12, t: gateT + 0.02 }
      : { x: g.colX, y: heimdallY, t: gateT + 0.02 },
    saga: g.compact
      ? { x: g.x1, y: g.cy - g.hwCable - 10, t: 0.9 }
      : { x: g.colX, y: heimdallY + heimdallH + 22, t: 0.9 },
  };
}
