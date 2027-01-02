import { lerp, smoothstep } from "../math";
import { howIsVertical, howVertical, howVerticalY } from "./howIWork";
import {
  buildLane,
  isCompact,
  NO_HIGHLIGHT,
  slotRanges,
  TONES,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";

/**
 * Hero: THE VORTEX. Eight threads of execution spiral in from beyond the screen and wind into
 * one hollow eye, up and to the right of the name: everything converges on a single knot.
 *
 * - Each arm is a logarithmic-like spiral: wide and loose outside, tight and bright at the eye.
 *   The pulses travel along the arms, so comets keep falling into the centre.
 * - The ribbons twist (their half-width breathes along the arm), which reads as silk turning in
 *   depth rather than as parallel rules.
 * - Where an arm passes behind the text its glow drops (see `heroShade`), so it stays faint under
 *   the name and CTAs and still lights up during the intro weave.
 * - `t` is "how far the hero has scrolled away": the vortex turns and unwinds into How I work. On
 *   portrait phones it unwinds all the way into How I work's vertical trunk, one strand per arm in
 *   a fixed left-to-right order, so the morph reads as threads straightening instead of a knot.
 */

export const HERO_ARMS = 8;
/** Strokes per thread in the Canvas 2D fallback, which has far fewer threads than the GPU. */
const DETAIL = 3;
/** Glow left on a thread that runs behind text. */
const SHADE_FLOOR = 0.24;
const TURN = Math.PI * 2.1;
/** Gap between the unwound strands on portrait phones (they meet How I work's trunk). */
const STRAND_GAP = 5;
/** Left-to-right order of the unwound strands: the order the arms already leave the eye in. */
const STRAND_RANK = Array.from({ length: HERO_ARMS }, (_, arm) => arm)
  .sort(
    (a, b) =>
      Math.cos((a / HERO_ARMS) * Math.PI * 2 + 0.1) - Math.cos((b / HERO_ARMS) * Math.PI * 2 + 0.1)
  )
  .reduce<number[]>((ranks, arm, rank) => {
    ranks[arm] = rank;
    return ranks;
  }, []);

/** Screens shorter than this put the name right across the vortex (compact viewports only). */
export const SHORT_PHONE_H = 740;
/** How far around the name's box the threads recover their full brightness (px). */
const NAME_FALLOFF = 36;

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The name's box at rest (section px), measured by `<Hero>`. */
export const heroStore: { name: Box | null } = { name: null };

/** Cream arms are the highlights of the spiral; the rest alternate violet and indigo. */
const ARM_TONES = [
  TONES.cream * 0.9,
  TONES.violet,
  TONES.indigo,
  TONES.violet,
  TONES.cream * 0.9,
  TONES.indigo,
  TONES.violet,
  TONES.indigo,
] as const;

export interface HeroGeometry {
  /** Centre of the eye. */
  readonly cx: number;
  readonly cy: number;
  /** Radius of the hollow eye and of the outermost point of an arm. */
  readonly eye: number;
  readonly reach: number;
  /** Vertical squash: a slightly tilted disc on wide screens. */
  readonly squash: number;
}

export function heroGeometry(vp: Viewport): HeroGeometry {
  const { w, h } = vp;
  const compact = isCompact(vp);
  // Between tablet and small laptop (squarer screens) the name spans most of the width: the eye
  // moves right, and a little up, to clear it.
  const snug = compact ? 0 : (1 - smoothstep(1.38, 1.55, w / h)) * (1 - smoothstep(1200, 1360, w));
  return {
    // Phones stack the text in the lower two thirds, so the eye sits in the free top third.
    cx: w * (compact ? 0.66 : lerp(0.8, 0.93, snug)),
    cy: h * (compact ? 0.24 : lerp(0.35, 0.29, snug)),
    eye: Math.min(w, h) * 0.03,
    reach: Math.hypot(w, h) * (compact ? 0.78 : 0.72),
    squash: compact ? 1 : 0.84,
  };
}

/**
 * Brightness multiplier at a point: dim over the text block (bottom-left), full elsewhere. On short
 * phones the name rises into the vortex, so its measured box dims the threads behind it too.
 */
export function heroShade(x: number, y: number, vp: Viewport, name: Box | null = null): number {
  const { w, h } = vp;
  const compact = isCompact(vp);
  // The name is capped by the viewport height, so on short screens it is also narrower.
  const right = compact ? w * 1.25 : Math.min(w * 0.77, h * 1.3);
  const top = compact ? h * 0.34 : h * 0.22;
  const pastRight = smoothstep(right - w * 0.07, right + w * 0.07, x);
  const above = 1 - smoothstep(top - h * 0.07, top + h * 0.07, y);
  const block = lerp(SHADE_FLOOR, 1, Math.max(pastRight, above));
  if (!name || !compact || h >= SHORT_PHONE_H) return block;
  const dx = Math.max(name.left - x, 0, x - name.right);
  const dy = Math.max(name.top - y, 0, y - name.bottom);
  return Math.min(block, lerp(SHADE_FLOOR, 1, smoothstep(0, NAME_FALLOFF, Math.hypot(dx, dy))));
}

export function buildHero(t: number, vp: Viewport, name: Box | null): Skeleton {
  const { cx, cy, eye, reach, squash } = heroGeometry(vp);
  const spin = -t * 0.9;
  // Portrait phones: 0 = the vortex, 1 = fully unwound into the trunk of How I work.
  const trunk = howIsVertical(vp) ? howVertical(vp) : null;
  const unwind = trunk ? smoothstep(0, 0.6, t) : 0;
  const turn = lerp(TURN, TURN * 0.6, t) * (1 - unwind);

  const lanes = slotRanges(HERO_ARMS).map(([from, to], arm) =>
    buildLane(
      from,
      to,
      (u) => {
        const r = eye + reach * Math.pow(1 - u, 1.8);
        const angle = (arm / HERO_ARMS) * Math.PI * 2 + u * turn + spin;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r * squash;
        const twist = 0.25 + 0.75 * Math.abs(Math.cos(u * Math.PI * 2.2 + arm * 0.9));
        const heat = 1 + smoothstep(0.55, 1, u) * 0.9;
        const hw = 1.5 + r * (arm % 2 === 0 ? 0.11 : 0.065) * twist;
        const glow = heat * heroShade(x, y, vp, name);
        if (!trunk || unwind === 0) return { x, y, hw, glow };
        const strand = (STRAND_RANK[arm] - (HERO_ARMS - 1) / 2) * STRAND_GAP;
        return {
          x: lerp(x, trunk.cx + strand, unwind),
          y: lerp(y, howVerticalY(trunk, u), unwind),
          // The ribbons narrow ahead of the move, so the sheared bends never fold.
          hw: lerp(hw, 2, 1 - (1 - unwind) ** 3),
          glow: lerp(glow, 1, unwind),
        };
      },
      { tone: ARM_TONES[arm], detail: DETAIL }
    )
  );

  return {
    lanes,
    fx: {
      intensity: lerp(isCompact(vp) ? 0.9 : 1, 0.7, t),
      front: 1,
      pulses: 0.9,
      braid: 0,
      pluck: 1,
    },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
}

export const heroLayout: ThreadLayout = (t: number, vp: Viewport): Skeleton =>
  buildHero(t, vp, heroStore.name);
