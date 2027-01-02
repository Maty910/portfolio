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

/** Portrait phones: the pipeline flows top to bottom instead of left to right. */
export const howIsVertical = (vp: Viewport): boolean => isCompact(vp) && vp.h >= vp.w;

/** Length reserved for a lane name written along its lane ("classic-content"). */
export const V_LABEL_LEN = 118;
/** Height of the Hemogram chip sitting on the claims band. */
export const V_CHIP_H = 22;
/** Room at the bottom for the floating version pill. */
export const V_PILL_RESERVE = 56;

/** Vertical phone pipeline. All values are viewport px. */
export interface HowVertical {
  readonly titleSize: number;
  /** Bottom edge of the title block. */
  readonly titleBottom: number;
  /** The lead paragraph only shows on tall phones. */
  readonly lead: boolean;
  /** Bottom edge of title + lead: the diagram starts below it. */
  readonly headBottom: number;
  readonly captionTop: number;
  readonly captionH: number;
  readonly cx: number;
  /** Distance between neighbouring lanes. */
  readonly gap: number;
  readonly hwLane: number;
  readonly hwCable: number;
  /** Stations down the pipeline: trunk, fork, claims band, convergence, gate, end. */
  readonly y0: number;
  readonly forkA: number;
  readonly forkB: number;
  readonly claimsY: number;
  readonly mergeA: number;
  readonly gateY: number;
  readonly y1: number;
}

export function howVertical(vp: Viewport): HowVertical {
  const { w, h } = vp;
  const tall = h >= 700;
  // Short phones set the title on one line; tall ones keep the big two-line setting.
  const titleSize = tall ? howTitleSize(w, h) : Math.min(32, (w - 40) / 9.2);
  const titleBottom = HOW_NAV_H + 24 + titleSize * 0.92 * (tall ? 2 : 1);
  const lead = h >= 760;
  const headBottom = titleBottom + (lead ? 72 : 0);
  const captionH = tall ? 100 : 80;
  const captionTop = h - V_PILL_RESERVE - captionH;

  // Minimum length of each stretch; whatever is left over is shared out between them.
  const room = captionTop - 8 - (headBottom + 8) - 290;
  const extra = Math.max(0, room);
  const y0 = headBottom + 8;
  const forkA = y0 + 16 + extra * 0.1;
  const forkB = forkA + 44 + extra * 0.25;
  const claimsY = forkB + 2 + V_LABEL_LEN + V_CHIP_H / 2 + 3 + extra * 0.2;
  const mergeA = claimsY + 16 + extra * 0.05;
  const gateY = mergeA + 40 + extra * 0.2;
  const y1 = gateY + 40 + extra * 0.2;

  return {
    titleSize,
    titleBottom,
    lead,
    headBottom,
    captionTop,
    captionH,
    cx: w / 2,
    gap: Math.min((w - 64) / (LANE_COUNT - 1), 96),
    hwLane: 6,
    hwCable: 5,
    y0,
    forkA,
    forkB,
    claimsY,
    mergeA,
    gateY,
    y1,
  };
}

/**
 * Where each station sits along the pipeline (u), chosen so the lit front reaches the claims band
 * and the gate during their beats, whatever the pixel spacing.
 */
const vStations = (g: HowVertical): ReadonlyArray<readonly [number, number]> => [
  [0, g.y0],
  [0.1, g.forkA],
  [0.27, g.forkB],
  [0.47, g.claimsY],
  [0.57, g.mergeA],
  [0.72, g.gateY],
  [1, g.y1],
];

function interpolate(
  points: ReadonlyArray<readonly [number, number]>,
  value: number,
  from: 0 | 1
): number {
  const to = from === 0 ? 1 : 0;
  let i = 1;
  while (i < points.length - 1 && value > points[i][from]) i += 1;
  const a = points[i - 1];
  const b = points[i];
  return lerp(a[to], b[to], clamp((value - a[from]) / (b[from] - a[from])));
}

/** y of the pipeline at u, and its inverse. */
export const howVerticalY = (g: HowVertical, u: number): number => interpolate(vStations(g), u, 0);
export const howVerticalU = (g: HowVertical, y: number): number => interpolate(vStations(g), y, 1);

function verticalLayout(t: number, vp: Viewport): Skeleton {
  const g = howVertical(vp);
  const forkOpen = smoothstep(HOW_BEATS.fork[0], HOW_BEATS.fork[1], t);
  const converge = smoothstep(HOW_BEATS.converge[0], HOW_BEATS.converge[1], t);
  const stations = vStations(g);

  const lanes = slotRanges(LANE_COUNT).map(([a, b], k) =>
    buildLane(a, b, (u) => {
      const y = interpolate(stations, u, 0);
      const spread = smoothstep(g.forkA, g.forkB, y) * forkOpen;
      const toGate = smoothstep(g.mergeA, g.gateY, y) * converge;
      const offset = (k - (LANE_COUNT - 1) / 2) * g.gap * spread * (1 - toGate);
      const pinch = Math.exp(-(((y - g.gateY) / 14) ** 2)) * converge;
      const afterGate = smoothstep(g.gateY, g.gateY + 24, y) * converge;
      const body = lerp(g.hwLane * 0.75, g.hwLane, spread);
      const hw = lerp(body, g.hwCable, toGate) * (1 - pinch * 0.55);
      const glow = 1 + afterGate * 0.35 + pinch * 0.6;
      return { x: g.cx + offset, y, hw, glow };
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
      // Strings only displace vertically, which is along these threads: nothing to pluck.
      pluck: 0,
    },
    highlights: [
      claims > 0 ? { x: g.claimsY, axis: "y", hw: 9, strength: claims, hue: 0 } : NO_HIGHLIGHT,
      gate > 0 ? { x: g.gateY, axis: "y", hw: 12, strength: gate, hue: 1 } : NO_HIGHLIGHT,
    ],
  };
}

interface Anchor {
  readonly x: number;
  readonly y: number;
  readonly t: number;
}

export interface HowVerticalAnchors {
  readonly g: HowVertical;
  /** Left edge / top of each lane name, written downwards beside its lane. */
  readonly lanes: readonly Anchor[];
  /** Right of the trunk, vertically centred. */
  readonly odin: Anchor;
  /** Centre of the Hemogram chip, and the ends of its hairline. */
  readonly claims: Anchor & { readonly left: number; readonly right: number };
  /** Right of the gate, vertically centred. */
  readonly heimdall: Anchor;
  /** Right edge / top of the branch name, left of the merged cable. */
  readonly merge: Anchor;
  /** Right of the end of the cable, vertically centred. */
  readonly saga: Anchor;
}

export function howVerticalAnchors(vp: Viewport): HowVerticalAnchors {
  const g = howVertical(vp);
  const at = (y: number): number => howTAt(howVerticalU(g, y));
  const laneX = (k: number): number => g.cx + (k - (LANE_COUNT - 1) / 2) * g.gap;
  return {
    g,
    lanes: Array.from({ length: LANE_COUNT }, (_, k) => ({
      x: laneX(k) - g.hwLane - 18,
      y: g.forkB + 2,
      t: at(g.forkB) + 0.01,
    })),
    // Before the start: the first name is already there when the section pins, not an empty stage.
    odin: { x: g.cx + 14, y: g.y0 + 8, t: -0.1 },
    claims: {
      x: g.cx,
      y: g.claimsY,
      t: HOW_BEATS.claims[0] + 0.02,
      left: Math.max(12, laneX(0) - 20),
      right: Math.min(vp.w - 12, laneX(LANE_COUNT - 1) + 20),
    },
    heimdall: { x: g.cx + 42, y: g.gateY, t: at(g.gateY) },
    merge: { x: g.cx - 14, y: g.gateY + 12, t: at(g.gateY + 16) },
    saga: { x: g.cx + 14, y: g.y1 - 8, t: at(g.y1 - 8) - 0.03 },
  };
}

export const howIWorkLayout: ThreadLayout = (t: number, vp: Viewport): Skeleton => {
  if (howIsVertical(vp)) return verticalLayout(t, vp);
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
