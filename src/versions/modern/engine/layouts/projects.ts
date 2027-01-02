import { clamp, lerp, smoothstep } from "../math";
import {
  isCompact,
  NO_HIGHLIGHT,
  POINTS,
  slotRanges,
  type Knot,
  type Lane,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";

/**
 * PROJECTS: the thread becomes a spool.
 *
 * One thread hangs on a rail at the left. Every project is a knot on it. As an item is "wound"
 * (its thumbnail crosses the focus line) the thread peels off the rail at the title baseline, runs
 * under the title, wraps the thumbnail a bit more than once and leaves it fixed, tightening from a
 * loose bundle to a taut cord. Wound state is a time tween (540 ms) owned by the section; the layout
 * only reads it. Geometry is MEASURED from the DOM (resize / fonts), never per frame, and shared
 * through the store below, so HTML and threads agree without the DOM ever reading the GPU.
 *
 * Opening a project forks the same thread into three lanes (context / decisions / outcome): the
 * list skeleton and the detail skeleton always have 3 lanes and 32 knots, so `fork` just lerps.
 */

/** Knots of each loop when two are on screen; also the smallest a loop gets. */
export const LOOP_KNOTS = 13;
/** A single loop takes more of the 32-knot budget: the rail is straight and needs few. */
export const SOLO_LOOP_KNOTS = 22;
export const MAX_LOOPS = 2;
export const LANES = 3;
/** Where a project becomes "wound", as a fraction of the viewport height from the top. */
export const FOCUS_LINE = 0.66;
const PAD = 48;
const CORNER = 34;
const TURNS = 1.12;
/** Half width of a wound cord (per lane, before the lane's own scale): filaments stay distinct. */
const TAUT_HW = 6.5;

/**
 * The list thread is three bundles of threads (one third each) so a wound cord reads as filaments,
 * not a white tube: a taut core, and two looser turns a little further out on either side. When the
 * project opens the same three lanes fork apart.
 */
export interface LaneStyle {
  /** Extra wrap radius (fraction of the thumbnail half size). */
  readonly radial: number;
  /** Lateral offset of the rail, px. */
  readonly dx: number;
  readonly hw: number;
}
export const LANE_STYLES: readonly LaneStyle[] = [
  { radial: 0, dx: 0, hw: 1 },
  { radial: 0.1, dx: -8, hw: 1.3 },
  { radial: 0.22, dx: 8, hw: 1.6 },
];

export type ItemKind = "loop" | "plain";

export interface ProjectItemGeometry {
  readonly kind: ItemKind;
  /** Where the thread ties on the item (title baseline), px from the section top. */
  readonly tieY: number;
  /** Loop centre (thumbnail centre): x in viewport px, y px from the section top. */
  readonly cx: number;
  readonly cy: number;
  /** Half sizes of the thing the thread wraps. */
  readonly rx: number;
  readonly ry: number;
  /** A thread orb instead of a thumbnail: wrapped as a true circle, hugging it. */
  readonly orb?: boolean;
}

export interface ProjectsGeometry {
  /** Section height in px; with the viewport height it defines the scroll range (`t`). */
  readonly height: number;
  readonly railX: number;
  /** Where the header ends: the field has gathered onto the rail by here (px from section top). */
  readonly sweepEnd: number;
  readonly items: readonly ProjectItemGeometry[];
}

export interface DetailAnchors {
  /** Viewport y of each lane (context / decisions / outcome). */
  readonly rows: readonly [number, number, number];
  readonly railX: number;
}

export interface ProjectsStore {
  geometry: ProjectsGeometry | null;
  /** 0..1 per item, tweened by the section. */
  wound: number[];
  /** 0 = list, 1 = project detail open. */
  fork: number;
  detail: DetailAnchors | null;
}

export const createProjectsStore = (): ProjectsStore => ({
  geometry: null,
  wound: [],
  fork: 0,
  detail: null,
});

/** Shared by the section component and the layout below. */
export const projectsStore: ProjectsStore = createProjectsStore();

// ---------------------------------------------------------------------------------------------
// Geometry helpers (pure)
// ---------------------------------------------------------------------------------------------

/** Scroll distance (px) inside the section for progress `t`. Mirrors the engine's "pinned" mode. */
export const scrollOf = (g: ProjectsGeometry, t: number, vh: number): number =>
  clamp(t) * Math.max(g.height - vh, 0);

export const railHalfWidth = (vp: Viewport): number =>
  isCompact(vp) ? 5 : clamp(vp.w * 0.0085, 8, 14);

/** Geometry used before the DOM is measured (SSR, first frame) and by tests. */
export function fallbackGeometry(vp: Viewport): ProjectsGeometry {
  const compact = isCompact(vp);
  const railX = compact ? 10 : Math.max(18, vp.w * 0.022);
  const items: ProjectItemGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const top = vp.h * (0.95 + i * 0.9);
    items.push({
      kind: "loop",
      tieY: top + vp.h * 0.2,
      cx: vp.w * (compact ? 0.62 : 0.78),
      cy: top + vp.h * 0.42,
      rx: vp.w * (compact ? 0.3 : 0.12),
      ry: vp.h * (compact ? 0.12 : 0.16),
    });
  }
  return { height: vp.h * (0.95 + 4 * 0.9 + 0.5), railX, sweepEnd: vp.h * 0.9, items };
}

interface RailPoint {
  x: number;
  hw: number;
}

/** The rail in document-relative y: the field sweeps from the page centre onto the rail. */
function railAt(g: ProjectsGeometry, vp: Viewport, docY: number, out: RailPoint): RailPoint {
  const sweep = smoothstep(0, Math.max(g.sweepEnd, 1), docY);
  out.x = lerp(vp.w * 0.5, g.railX, sweep);
  out.hw = lerp(vp.h * 0.2, railHalfWidth(vp), sweep);
  return out;
}

const bump = (d: number, width: number): number => Math.exp(-((d / width) ** 2));

/** How much the wound items pinch the rail around `docY` (0..1). */
function pinchAt(g: ProjectsGeometry, wound: readonly number[], docY: number): number {
  let p = 0;
  for (let i = 0; i < g.items.length; i += 1) {
    const w = wound[i] ?? 0;
    if (w <= 0.001) continue;
    const d = docY - g.items[i].tieY;
    if (Math.abs(d) > 260) continue;
    p = Math.max(p, w * bump(d, 70));
  }
  return p;
}

interface LoopPlan {
  readonly index: number;
  readonly item: ProjectItemGeometry;
  /** Viewport y of the tie knot and of the exit knot, both on the rail. */
  readonly entryY: number;
  readonly exitY: number;
}

const loopExit = (item: ProjectItemGeometry, s: number): number => item.cy - s + item.ry + 28;

/** Chooses up to MAX_LOOPS items to carry a loop, sorted top to bottom, without overlapping. */
export function planLoops(
  g: ProjectsGeometry,
  wound: readonly number[],
  s: number,
  vp: Viewport
): LoopPlan[] {
  const candidates: Array<{ plan: LoopPlan; score: number; dist: number }> = [];
  g.items.forEach((item, index) => {
    if (item.kind !== "loop") return;
    const entryY = item.tieY - s;
    const exitY = loopExit(item, s);
    const top = Math.min(entryY, item.cy - s - item.ry);
    if (exitY < -PAD || top > vp.h + PAD) return;
    const dist = Math.abs(item.cy - s - vp.h * FOCUS_LINE);
    candidates.push({
      plan: { index, item, entryY, exitY },
      score: (wound[index] ?? 0) > 0.001 ? 0 : 1,
      dist,
    });
  });
  candidates.sort((a, b) => a.score - b.score || a.dist - b.dist);
  const chosen: LoopPlan[] = [];
  for (const c of candidates) {
    if (chosen.length >= MAX_LOOPS) break;
    const clash = chosen.some((o) => c.plan.entryY < o.exitY + 16 && o.entryY < c.plan.exitY + 16);
    if (!clash) chosen.push(c.plan);
  }
  return chosen.sort((a, b) => a.entryY - b.entryY);
}

// ---------------------------------------------------------------------------------------------
// The list skeleton
// ---------------------------------------------------------------------------------------------

interface Ctx {
  readonly g: ProjectsGeometry;
  readonly vp: Viewport;
  readonly wound: readonly number[];
  readonly s: number;
  readonly style: LaneStyle;
  readonly scratch: RailPoint;
  /** Phones: a lighter, tighter thread so it never competes with the text below the thumbnail. */
  readonly compact: boolean;
}

function railKnot(c: Ctx, vy: number): Knot {
  const docY = vy + c.s;
  railAt(c.g, c.vp, docY, c.scratch);
  const pinch = pinchAt(c.g, c.wound, docY);
  return {
    x: c.scratch.x + c.style.dx * smoothstep(0, Math.max(c.g.sweepEnd, 1), docY),
    y: vy,
    hw: c.scratch.hw * c.style.hw * (1 - pinch * 0.4),
    glow: 1 + pinch * 0.2,
  };
}

/** A superellipse point around the thumbnail; `theta` runs clockwise on screen when increasing. */
function wrapPoint(
  plan: LoopPlan,
  s: number,
  theta: number,
  radial: number,
  pad: number,
  out: { x: number; y: number }
): void {
  const { item } = plan;
  const c = Math.cos(theta);
  const sn = Math.sin(theta);
  const sharp = item.orb ? 1 : 0.9;
  const ex = Math.sign(c) * Math.abs(c) ** sharp;
  const ey = Math.sign(sn) * Math.abs(sn) ** sharp;
  const A = (item.rx + pad) * radial;
  const B = (item.ry + pad) * radial;
  out.x = item.cx + A * ex;
  out.y = item.cy - s + B * ey;
}

function loopKnots(c: Ctx, plan: LoopPlan, count: number): Knot[] {
  const steps = count - 4; // knots that actually travel around the thumbnail
  const w = clamp(c.wound[plan.index] ?? 0);
  const pad = c.compact ? 8 : 18;
  const taut = TAUT_HW * (c.compact ? 0.42 : 1) * c.style.hw;
  // The outer turns sit closer around an orb: they read as its orbits, not as a second frame.
  const spread = c.style.radial * (c.compact ? 0.4 : 1) * (plan.item.orb ? 0.5 : 1);
  const loose = (1 + (1 - w) * 0.55) * (1 + spread);
  const entry = railKnot(c, plan.entryY);
  const exit = railKnot(c, plan.exitY);
  const startTheta = Math.PI * 1.25;
  const pt = { x: 0, y: 0 };
  const knots: Knot[] = [];
  for (let j = 0; j < count; j += 1) {
    const along = j / (count - 1);
    const collapsed = railKnot(c, lerp(plan.entryY, plan.exitY, along));
    let x: number;
    let y: number;
    let hw: number;
    if (j === 0) {
      x = entry.x;
      y = entry.y;
      hw = entry.hw;
    } else if (j === count - 1) {
      x = exit.x;
      y = exit.y;
      hw = exit.hw;
    } else if (j === count - 2) {
      // Pre-exit waypoint below-left of the thumbnail: the thread leaves under the text column.
      const left = plan.item.cx - (plan.item.rx + pad) * loose - 34;
      x = Math.max(left, entry.x + 40);
      y = plan.item.cy - c.s + plan.item.ry + (c.compact ? 18 : 24);
      hw = taut;
    } else if (j === 1) {
      wrapPoint(plan, c.s, startTheta, loose, pad, pt);
      x = lerp(entry.x, pt.x, 0.55);
      y = entry.y;
      hw = taut;
    } else {
      const k = j - 2;
      const theta = startTheta - (k / (steps - 1)) * Math.PI * 2 * TURNS;
      const radial = loose * (1 + (1 - k / (steps - 1)) * 0.07);
      wrapPoint(plan, c.s, theta, radial, pad, pt);
      x = pt.x;
      y = pt.y;
      hw = taut;
    }
    knots.push({
      x: lerp(collapsed.x, x, w),
      y: lerp(collapsed.y, y, w),
      hw: lerp(collapsed.hw, hw, w),
      glow: 1 + w * 0.22,
    });
  }
  return knots;
}

export function listKnots(
  g: ProjectsGeometry,
  wound: readonly number[],
  t: number,
  vp: Viewport,
  style: LaneStyle = LANE_STYLES[0]
): Knot[] {
  const s = scrollOf(g, t, vp.h);
  const c: Ctx = { g, vp, wound, s, style, scratch: { x: 0, hw: 0 }, compact: isCompact(vp) };
  const loops = planLoops(g, wound, s, vp);
  const loopCount = loops.length === 1 ? SOLO_LOOP_KNOTS : LOOP_KNOTS;
  const railCount = POINTS - loopCount * loops.length;
  const yTop = -PAD;
  const yBot = vp.h + PAD;
  const knots: Knot[] = [];
  const rail = (y: number): void => {
    knots.push(railKnot(c, y));
  };

  if (loops.length === 0) {
    for (let i = 0; i < POINTS; i += 1) rail(lerp(yTop, yBot, i / (POINTS - 1)));
    return knots;
  }

  const first = loops[0];
  const last = loops[loops.length - 1];
  const topStart = Math.min(yTop, first.entryY - 24);
  const botEnd = Math.max(yBot, last.exitY + 24);
  let nAbove: number;
  let nBetween = 0;
  let nBelow: number;
  if (loops.length === 1) {
    const spanA = Math.max(first.entryY - topStart, 1);
    const spanC = Math.max(botEnd - first.exitY, 1);
    nAbove = clamp(Math.round((railCount * spanA) / (spanA + spanC)), 3, railCount - 3);
    nBelow = railCount - nAbove;
  } else {
    nAbove = 3;
    nBetween = 1;
    nBelow = railCount - nAbove - nBetween;
  }

  for (let i = 0; i < nAbove; i += 1) rail(lerp(topStart, first.entryY, i / nAbove));
  loops.forEach((plan, li) => {
    knots.push(...loopKnots(c, plan, loopCount));
    if (li < loops.length - 1) {
      const next = loops[li + 1];
      for (let i = 0; i < nBetween; i += 1) {
        rail(lerp(plan.exitY, next.entryY, (i + 1) / (nBetween + 1)));
      }
    }
  });
  for (let i = 0; i < nBelow; i += 1) rail(lerp(last.exitY, botEnd, (i + 1) / nBelow));
  return knots;
}

// ---------------------------------------------------------------------------------------------
// The detail skeleton: the project's thread forks into context / decisions / outcome
// ---------------------------------------------------------------------------------------------

export interface DetailGeometry {
  /** Phones: no shared fork, each lane turns off the rail at its own section. */
  readonly split: boolean;
  readonly railX: number;
  readonly trunkY: number;
  readonly forkA: number;
  readonly forkB: number;
  readonly endX: number;
  readonly rows: readonly [number, number, number];
  readonly hwTrunk: number;
  readonly hwLane: number;
}

/** Width of the thread-only zone left of the lane rows (CSS: clamp(3rem, 26vw, 26rem)). */
export const forkZone = (vp: Viewport): number => clamp(vp.w * 0.26, 48, 416);

export function detailGeometry(vp: Viewport, anchors: DetailAnchors | null): DetailGeometry {
  const compact = isCompact(vp);
  const railX = anchors?.railX ?? (compact ? 10 : Math.max(18, vp.w * 0.022));
  const fallbackRows: readonly [number, number, number] = compact
    ? [vp.h * 0.085, vp.h * 0.12, vp.h * 0.155]
    : [vp.h * 0.52, vp.h * 0.7, vp.h * 0.88];
  const rows = anchors ? anchors.rows : fallbackRows;
  return {
    // Phones stack the sections in one column: each lane leaves the rail beside its own section.
    split: compact && anchors !== null,
    railX,
    trunkY: rows[1],
    forkA: compact ? vp.w * 0.12 : railX + CORNER + 24,
    forkB: compact ? vp.w * 0.4 : railX + forkZone(vp) * 0.92,
    endX: vp.w * 1.04,
    rows,
    hwTrunk: compact ? 5 : 11,
    hwLane: compact ? 3.5 : 6,
  };
}

const V_KNOTS = 11;

export function detailKnots(d: DetailGeometry, lane: number): Knot[] {
  const knots: Knot[] = [];
  const turnY = d.split ? d.rows[lane] : d.trunkY;
  // Split lanes follow the scroll, so a row may be above the screen: the rail goes up with it.
  const cornerY = d.split ? turnY - CORNER : Math.max(d.trunkY - CORNER, 0);
  const top = d.split ? Math.min(-PAD, cornerY - PAD) : -PAD;
  for (let i = 0; i < V_KNOTS; i += 1) {
    knots.push({
      x: d.railX,
      y: lerp(top, cornerY, i / (V_KNOTS - 1)),
      hw: d.hwTrunk,
      glow: 1.05,
    });
  }
  for (const a of [Math.PI / 6, Math.PI / 3]) {
    knots.push({
      x: d.railX + CORNER * (1 - Math.cos(a)),
      y: cornerY + CORNER * Math.sin(a),
      hw: d.hwTrunk,
      glow: 1.1,
    });
  }
  const hCount = POINTS - knots.length;
  const x0 = d.railX + CORNER;
  const target = d.rows[lane];
  for (let i = 0; i < hCount; i += 1) {
    const x = lerp(x0, d.endX, i / (hCount - 1));
    const spread = d.split ? 1 : smoothstep(d.forkA, d.forkB, x);
    knots.push({
      x,
      y: lerp(turnY, target, spread),
      hw: lerp(d.hwTrunk, d.hwLane, spread),
      glow: lerp(1.1, 0.95 + lane * 0.05, spread),
    });
  }
  return knots;
}

// ---------------------------------------------------------------------------------------------
// The layout
// ---------------------------------------------------------------------------------------------

const lerpKnots = (a: readonly Knot[], b: readonly Knot[], f: number): Knot[] =>
  a.map((k, i) => ({
    x: lerp(k.x, b[i].x, f),
    y: lerp(k.y, b[i].y, f),
    hw: lerp(k.hw, b[i].hw, f),
    glow: lerp(k.glow, b[i].glow, f),
  }));

export function createProjectsLayout(store: ProjectsStore): ThreadLayout {
  return (t: number, vp: Viewport): Skeleton => {
    const g = store.geometry ?? fallbackGeometry(vp);
    const fork = clamp(store.fork);
    const compact = isCompact(vp);
    const ranges = slotRanges(LANES);
    const list = (lane: number): Knot[] => listKnots(g, store.wound, t, vp, LANE_STYLES[lane]);
    const dg = fork > 0 ? detailGeometry(vp, store.detail) : null;

    // The loops are the only tight curves here: ask the Canvas 2D fallback to sample them finely.
    const smooth = fork < 1 && planLoops(g, store.wound, scrollOf(g, t, vp.h), vp).length > 0;

    const lanes: Lane[] = ranges.map(([slotStart, slotEnd], lane) => ({
      slotStart,
      slotEnd,
      knots: dg ? lerpKnots(list(lane), detailKnots(dg, lane), fork) : list(lane),
      smooth,
    }));

    // Dense text beside the rail: stay calm; the wrapped thumbnails and the cord get the light.
    const listFx = {
      intensity: 0.7,
      front: 1,
      pulses: 0.5,
      braid: 0.6,
      pluck: 0.7,
    };
    return {
      lanes,
      fx: {
        intensity: lerp(compact ? 0.46 : listFx.intensity, 0.7, fork),
        front: 1,
        pulses: lerp(listFx.pulses, 0.75, fork),
        braid: lerp(listFx.braid, 0.45, fork),
        pluck: lerp(listFx.pluck, 0.12, fork),
      },
      highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
    };
  };
}

export const projectsLayout: ThreadLayout = createProjectsLayout(projectsStore);
