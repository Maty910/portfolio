/**
 * The Skeleton is the whole contract between a section's thread layout and the renderer.
 *
 * A layout never moves individual threads. It describes a few LANES (ribbons): each lane is a
 * centerline of POINTS knots (x, y, half-width, glow) plus the range of thread "slots" it owns.
 * The GPU spreads the real threads across the ribbon, so a lane with 19 of 96 threads is a thin
 * cable and a lane with all 96 threads and a huge half-width is the full-screen field.
 *
 * Morphing between sections = evaluating two skeletons per thread and blending positions in the
 * vertex shader. `evalThread` below is the CPU mirror of that math (labels, SVG fallback, tests).
 */

export const POINTS = 32;
export const MAX_LANES = 8;

export interface Viewport {
  readonly w: number;
  readonly h: number;
}

/** Layouts switch composition (e.g. horizontal vs stacked) on this. */
export const isCompact = (vp: Viewport): boolean => vp.w < 760;

export interface Knot {
  readonly x: number;
  readonly y: number;
  /** Half-width of the ribbon in px. Threads spread across [-hw, +hw]. */
  readonly hw: number;
  /** Local brightness multiplier. */
  readonly glow: number;
}

export interface Lane {
  /** Half-open slot range [slotStart, slotEnd) of the threads this lane owns; ranges partition [0,1). */
  readonly slotStart: number;
  readonly slotEnd: number;
  readonly knots: readonly Knot[];
  /**
   * Optional tint, 0..1 across the brand palette (see TONES): 0 violet, 1/3 indigo, 2/3 cream,
   * 1 ember. Absent = the default, every thread a violet-to-indigo mix of its own.
   */
  readonly tone?: number;
  /**
   * Optional visibility, 0..1 (default 1). It scales the whole lane in both renderers (threads,
   * pulses, head, bands, weave); 0 truly hides it (nothing is drawn, no fill cost).
   */
  readonly opacity?: number;
  /**
   * Optional, Canvas 2D fallback only: strokes per thread (default 1). A lane that sets it also has
   * its knot `glow` honoured there, which the fallback otherwise ignores.
   */
  readonly detail?: number;
  /**
   * Optional, Canvas 2D fallback only: sample this lane twice as finely, for tight curves that would
   * otherwise read as polygons. The GL path already samples finely enough.
   */
  readonly smooth?: boolean;
}

/** Brand palette positions for `Lane.tone`. Values in between blend smoothly. */
export const TONES = { violet: 0, indigo: 1 / 3, cream: 2 / 3, ember: 1 } as const;

/** CPU mirror of the shader's palette(): tone 0..1 -> sRGB 0..255. */
export function toneRgb(tone: number): readonly [number, number, number] {
  const stops: ReadonlyArray<readonly [number, number, number]> = [
    [124, 58, 237], // violet
    [99, 83, 242], // indigo
    [252, 249, 232], // cream
    [255, 167, 70], // ember
  ];
  const x = Math.min(Math.max(tone, 0), 1) * 3;
  const i = Math.min(Math.floor(x), 2);
  const f = x - i;
  const a = stops[i];
  const b = stops[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

export interface Fx {
  /** Overall brightness, 0..1 (lower under dense text). */
  readonly intensity: number;
  /** Portion of each thread that is "lit" (0..1). A bright head rides the edge. */
  readonly front: number;
  /** Strength of travelling pulses, 0..1. */
  readonly pulses: number;
  /** Threads inside a ribbon weave over/under each other, 0..1. */
  readonly braid: number;
  /** How much the pointer can pluck threads here, 0..1. */
  readonly pluck: number;
}

/** A band that brightens/tints threads passing through it (claims band, review gate). */
export interface Highlight {
  /** Centre of the band along `axis`, viewport px. */
  readonly x: number;
  /** "x" (default): a vertical band at `x`. "y": a horizontal band at height `x`. */
  readonly axis?: "x" | "y";
  readonly hw: number;
  readonly strength: number;
  /** 0 = lit cream, 1 = ember. */
  readonly hue: number;
}

export interface Skeleton {
  readonly lanes: readonly Lane[];
  readonly fx: Fx;
  readonly highlights: readonly [Highlight, Highlight];
}

export type ThreadLayout = ((t: number, vp: Viewport) => Skeleton) & {
  /** Optional: bumps when a layout's live (non-scroll) inputs change, so renderers rebuild it. */
  readonly revision?: () => number;
};

export const layoutRevision = (layout: ThreadLayout): number => layout.revision?.() ?? 0;

export const NO_HIGHLIGHT: Highlight = { x: 0, hw: 1, strength: 0, hue: 0 };

export const DEFAULT_FX: Fx = { intensity: 0.8, front: 1, pulses: 0.4, braid: 0, pluck: 0.5 };

export type KnotAt = (u: number) => Partial<Omit<Knot, "x" | "y">> & { x: number; y: number };

/** Optional per-lane look for buildLane. */
export interface LaneLook {
  readonly tone?: number;
  readonly opacity?: number;
  readonly detail?: number;
}

/** Samples a knot function at POINTS uniform steps of u in [0, 1]. */
export function buildLane(slotStart: number, slotEnd: number, at: KnotAt, look?: LaneLook): Lane {
  const knots: Knot[] = [];
  for (let i = 0; i < POINTS; i += 1) {
    const k = at(i / (POINTS - 1));
    knots.push({ x: k.x, y: k.y, hw: k.hw ?? 0, glow: k.glow ?? 1 });
  }
  return look === undefined
    ? { slotStart, slotEnd, knots }
    : {
        slotStart,
        slotEnd,
        knots,
        tone: look.tone,
        opacity: look.opacity,
        detail: look.detail,
      };
}

/** Splits [0,1) into `count` equal slot ranges. */
export function slotRanges(count: number): ReadonlyArray<readonly [number, number]> {
  const out: Array<readonly [number, number]> = [];
  for (let i = 0; i < count; i += 1) out.push([i / count, (i + 1) / count]);
  return out;
}

// ---------------------------------------------------------------------------------------------
// CPU evaluation (mirror of the vertex shader)
// ---------------------------------------------------------------------------------------------

export interface LanePoint {
  x: number;
  y: number;
  hw: number;
  glow: number;
  /** Unnormalised tangent. */
  tx: number;
  ty: number;
}

/** Uniform Catmull-Rom through the lane's knots. Passes exactly through every knot. */
export function evalLane(lane: Lane, u: number, out: LanePoint): LanePoint {
  const k = lane.knots;
  const last = k.length - 1;
  const f = Math.min(Math.max(u, 0), 1) * last;
  const i = Math.min(Math.floor(f), last - 1);
  const t = f - i;
  const p0 = k[Math.max(i - 1, 0)];
  const p1 = k[i];
  const p2 = k[i + 1];
  const p3 = k[Math.min(i + 2, last)];
  const t2 = t * t;
  const t3 = t2 * t;
  const cr = (a: number, b: number, c: number, d: number): number =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  const dcr = (a: number, b: number, c: number, d: number): number =>
    0.5 * (-a + c + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (-a + 3 * b - 3 * c + d) * t2);
  out.x = cr(p0.x, p1.x, p2.x, p3.x);
  out.y = cr(p0.y, p1.y, p2.y, p3.y);
  out.hw = cr(p0.hw, p1.hw, p2.hw, p3.hw);
  out.glow = cr(p0.glow, p1.glow, p2.glow, p3.glow);
  out.tx = dcr(p0.x, p1.x, p2.x, p3.x);
  out.ty = dcr(p0.y, p1.y, p2.y, p3.y);
  return out;
}

export const makeLanePoint = (): LanePoint => ({ x: 0, y: 0, hw: 0, glow: 1, tx: 1, ty: 0 });

export interface ThreadPoint {
  x: number;
  y: number;
}

const scratch = makeLanePoint();

/** Lane that owns `slot`; falls back to the last lane for slot === 1. */
export function laneForSlot(skeleton: Skeleton, slot: number): Lane {
  const { lanes } = skeleton;
  for (const lane of lanes) {
    if (slot >= lane.slotStart && slot < lane.slotEnd) return lane;
  }
  return lanes[lanes.length - 1];
}

/** Position of a thread (by slot in [0,1)) at u, in viewport px, without noise or pluck. */
export function evalThread(
  skeleton: Skeleton,
  slot: number,
  u: number,
  out: ThreadPoint = { x: 0, y: 0 }
): ThreadPoint {
  const lane = laneForSlot(skeleton, slot);
  evalLane(lane, u, scratch);
  const span = lane.slotEnd - lane.slotStart;
  const local = span > 0 ? ((slot - lane.slotStart) / span) * 2 - 1 : 0;
  const len = Math.hypot(scratch.tx, scratch.ty) || 1;
  // Normal = tangent rotated by 90 degrees.
  out.x = scratch.x + (-scratch.ty / len) * local * scratch.hw;
  out.y = scratch.y + (scratch.tx / len) * local * scratch.hw;
  return out;
}

/** The morph wave: a blend that travels along the thread instead of flipping everywhere at once. */
export const MORPH_WAVE = 0.6;

export function morphAmount(blend: number, u: number, jitter: number): number {
  const lead = blend * (1 + MORPH_WAVE + 0.15) - u * MORPH_WAVE - jitter * 0.15;
  const c = Math.min(Math.max(lead, 0), 1);
  return c * c * (3 - 2 * c);
}
