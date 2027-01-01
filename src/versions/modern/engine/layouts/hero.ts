import { lerp, smoothstep } from "../math";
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
 * - `t` is "how far the hero has scrolled away": the vortex turns and unwinds into How I work.
 */

export const HERO_ARMS = 8;
/** Strokes per thread in the Canvas 2D fallback, which has far fewer threads than the GPU. */
const DETAIL = 3;
/** Glow left on a thread that runs behind text. */
const SHADE_FLOOR = 0.24;
const TURN = Math.PI * 2.1;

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
  return {
    // Phones stack the text in the lower two thirds, so the eye sits in the free top third.
    cx: w * (compact ? 0.66 : 0.8),
    cy: h * (compact ? 0.24 : 0.35),
    eye: Math.min(w, h) * 0.03,
    reach: Math.hypot(w, h) * (compact ? 0.78 : 0.72),
    squash: compact ? 1 : 0.84,
  };
}

/** Brightness multiplier at a point: dim over the text block (bottom-left), full elsewhere. */
export function heroShade(x: number, y: number, vp: Viewport): number {
  const { w, h } = vp;
  const compact = isCompact(vp);
  // The name is capped by the viewport height, so on short screens it is also narrower.
  const right = compact ? w * 1.25 : Math.min(w * 0.77, h * 1.3);
  const top = compact ? h * 0.34 : h * 0.22;
  const pastRight = smoothstep(right - w * 0.07, right + w * 0.07, x);
  const above = 1 - smoothstep(top - h * 0.07, top + h * 0.07, y);
  return lerp(SHADE_FLOOR, 1, Math.max(pastRight, above));
}

export const heroLayout: ThreadLayout = (t: number, vp: Viewport): Skeleton => {
  const { cx, cy, eye, reach, squash } = heroGeometry(vp);
  const spin = -t * 0.9;
  const turn = lerp(TURN, TURN * 0.6, t);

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
        return {
          x,
          y,
          hw: 1.5 + r * (arm % 2 === 0 ? 0.11 : 0.065) * twist,
          glow: heat * heroShade(x, y, vp),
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
};
