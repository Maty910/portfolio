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

/**
 * Pipeline geometry, shared by the layout (WebGL) and by the HTML labels so both agree
 * without the DOM ever reading from the GPU. All values are viewport px.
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
}

export function howGeometry(vp: Viewport): HowGeometry {
  const { w, h } = vp;
  const compact = isCompact(vp);
  const gap = compact ? clamp(h * 0.075, 52, 66) : clamp(h * 0.115, 72, 118);
  return {
    compact,
    x0: w * (compact ? 0.05 : 0.07),
    x1: w * (compact ? 0.95 : 0.94),
    forkA: w * (compact ? 0.2 : 0.2),
    forkB: w * (compact ? 0.35 : 0.36),
    claimsX: w * (compact ? 0.47 : 0.48),
    mergeA: w * (compact ? 0.6 : 0.6),
    gateX: w * (compact ? 0.74 : 0.75),
    cy: h * (compact ? 0.54 : 0.57),
    gap,
    hwLane: compact ? 7 : clamp(gap * 0.16, 12, 20),
    hwCable: compact ? 5 : 9,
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

export interface HowAnchors {
  readonly g: HowGeometry;
  /** Left edge / vertical center of each lane label. */
  readonly lanes: ReadonlyArray<{ readonly x: number; readonly y: number; readonly t: number }>;
  readonly odin: { readonly x: number; readonly y: number; readonly t: number };
  readonly claims: { readonly x: number; readonly yTop: number; readonly yBottom: number };
  readonly gate: { readonly x: number; readonly y: number; readonly t: number };
  readonly merge: { readonly x: number; readonly y: number; readonly t: number };
  readonly saga: { readonly x: number; readonly y: number; readonly t: number };
}

/** Where the HTML labels sit, and the scrub time at which each becomes visible. */
export function howAnchors(vp: Viewport): HowAnchors {
  const g = howGeometry(vp);
  const laneX = g.forkB + (g.compact ? 4 : 10);
  const laneY = (k: number): number => g.cy + (k - (LANE_COUNT - 1) / 2) * g.gap;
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
      yBottom: laneY(LANE_COUNT - 1) + g.hwLane + g.gap * 0.3,
    },
    gate: { x: g.gateX, y: g.cy, t: howTAt(howU(g, g.gateX)) },
    merge: { x: g.gateX + vp.w * 0.07, y: g.cy, t: howTAt(howU(g, g.gateX + vp.w * 0.07)) },
    saga: { x: g.x1, y: g.cy, t: 0.95 },
  };
}
