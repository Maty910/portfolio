import { clamp, lerp, smoothstep } from "../math";
import {
  buildLane,
  NO_HIGHLIGHT,
  slotRanges,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";

/**
 * Education + skills: the loom.
 *
 * Eight lanes, the engine maximum. Lanes 0-3 are the WARP: four vertical cables, one per skill
 * category, that settle exactly behind the four warp threads drawn by the HTML skills panel.
 * Lanes 4-7 are the WEFT: a four-strand horizontal cable resting on the "reading line", the
 * height at which the section picks the active education row. Scroll through the section and
 * the rows pass through that line like cloth through a shuttle.
 *
 * Geometry is shared with the DOM (see `EducationSkills.tsx`): the section writes these numbers
 * as CSS variables, so the GPU threads and the HTML threads line up without the DOM ever
 * reading from the GPU.
 */

/** Number of warp threads = number of skill categories. */
export const WARP_COUNT = 4;
export const LOOM_LANES = WARP_COUNT * 2;
/** Where (fraction of viewport height) the active row is chosen and the weft cable rests. */
export const READING_LINE = 0.47;
/** The skills panel sits beside the rows only when there is room for it. */
export const LOOM_BESIDE_MIN_W = 1024;
export const LOOM_BESIDE_MIN_H = 640;
/** x of the warp thread inside its column (the thread is drawn 10 px from the column edge). */
export const WARP_INSET = 10;

export interface LoomGeometry {
  /** True: rows left, skills panel right (sticky). False: stacked, panel after the rows. */
  readonly beside: boolean;
  /** Section side padding, same as css `clamp(1.25rem, .6rem + 3vw, 4.5rem)`. */
  readonly gutter: number;
  /** Left edge and width of the content box (max 120rem like every other section). */
  readonly x0: number;
  readonly contentW: number;
  readonly panelW: number;
  readonly panelX: number;
  readonly gap: number;
  /** Width of one warp column (panelW / 4). */
  readonly colW: number;
  /** Viewport x of each warp thread (only meaningful when `beside`). */
  readonly warpX: readonly number[];
  /** Viewport y of the reading line. */
  readonly weftY: number;
}

/** css px assumed for 1rem: the section feeds these numbers to css as px, so it stays exact. */
const REM = 16;
const MAX_CONTENT = 120 * REM;

export function loomGeometry(vp: Viewport): LoomGeometry {
  const { w, h } = vp;
  const beside = w >= LOOM_BESIDE_MIN_W && h >= LOOM_BESIDE_MIN_H;
  const gutter = clamp(0.6 * REM + 0.03 * w, 1.25 * REM, 4.5 * REM);
  const contentW = Math.min(w - gutter * 2, MAX_CONTENT);
  const x0 = (w - contentW) / 2;
  const panelW = clamp(w * 0.42, 31 * REM, 46 * REM);
  const panelX = x0 + contentW - panelW;
  const colW = panelW / WARP_COUNT;
  const warpX = Array.from({ length: WARP_COUNT }, (_, i) => panelX + i * colW + WARP_INSET);
  return {
    beside,
    gutter,
    x0,
    contentW,
    panelW,
    panelX,
    gap: 3 * REM,
    colW,
    warpX,
    weftY: h * READING_LINE,
  };
}

/** Where the four warp cables rest when the panel is not beside the rows (phones, short screens). */
const stackedWarpX = (w: number, k: number): number => w * (0.16 + 0.22 * k);

export const educationSkillsLayout: ThreadLayout = (t, vp): Skeleton => {
  const { w, h } = vp;
  const g = loomGeometry(vp);
  // Arrival: the four warp cables enter as one bundle and fan out onto their columns.
  const e = smoothstep(0, 0.85, t);
  const settled = 1 - e;
  const ranges = slotRanges(LOOM_LANES);

  const warp = Array.from({ length: WARP_COUNT }, (_, k) => {
    const [a, b] = ranges[k];
    const rest = g.beside ? g.warpX[k] : stackedWarpX(w, k);
    const bundle = w * 0.5 + (k - (WARP_COUNT - 1) / 2) * 10;
    return buildLane(a, b, (u) => ({
      x: lerp(bundle, rest, e) + Math.sin(u * Math.PI * 2 + k * 1.3) * 7 * settled,
      y: lerp(-0.05, 1.05, u) * h,
      hw: g.beside ? 7 : 4.5,
      // The AI agents column is the newest thread: a little brighter.
      glow: k === WARP_COUNT - 1 ? 1.3 : 1,
    }));
  });

  const weft = Array.from({ length: WARP_COUNT }, (_, j) => {
    const [a, b] = ranges[WARP_COUNT + j];
    const offset = (j - (WARP_COUNT - 1) / 2) * lerp(1.5, 16, e);
    // The cable rises into the reading line from below as the section arrives.
    const y = lerp(h * (READING_LINE + 0.16), g.weftY, e) + offset;
    return buildLane(a, b, (u) => ({
      x: lerp(-0.05, 1.05, u) * w,
      y: y + Math.sin(u * Math.PI * 3 + j * 1.1) * 3 * settled,
      // Wide and dim on purpose: 48 threads packed into a hairline would burn through the text.
      hw: g.beside ? 9 : 6,
      glow: 0.6,
    }));
  });

  return {
    lanes: [...warp, ...weft],
    fx: {
      intensity: g.beside ? 0.5 : 0.42,
      front: lerp(0.4, 1, smoothstep(0, 0.9, t)),
      pulses: 0.5,
      braid: 0.55,
      pluck: 0.85,
    },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
};
