import { easeInOutCubic, easeOutExpo, range } from "../math";

/**
 * Intro timeline (seconds). Total <= 1.6 s, never blocks content, skippable.
 *
 *   0.00 - 0.38  a single violet pulse line crosses the black screen   (front 0 -> 1)
 *   0.34 - 0.86  the line forks into the parallel field                 (spread 0 -> 1)
 *   0.70 - 1.20  threads crossing the name light up, left to right      (weave 0 -> 1)
 *   1.08         DOM text begins to take over (handoff)
 *   1.12 - 1.50  woven glow releases back into the field                (glyph 1 -> 0)
 */
export const INTRO_DURATION = 1.5;
export const INTRO_HANDOFF_AT = 1.08;

export interface IntroUniforms {
  /** Lateral spread of threads (0 = collapsed on one line). */
  readonly spread: number;
  /** Lit front along the thread (0..1). */
  readonly front: number;
  /** Sweep position of the weave (0..1). */
  readonly weave: number;
  /** How strongly glyph coverage lights up threads. */
  readonly glyph: number;
}

export const INTRO_DONE: IntroUniforms = { spread: 1, front: 1, weave: 1, glyph: 0 };

export function introAt(seconds: number): IntroUniforms {
  if (seconds >= INTRO_DURATION) return INTRO_DONE;
  const s = Math.max(seconds, 0);
  return {
    front: easeInOutCubic(range(0, 0.38, s)),
    spread: easeOutExpo(range(0.34, 0.86, s)),
    weave: range(0.7, 1.2, s),
    glyph: range(0.62, 0.86, s) * (1 - range(1.12, INTRO_DURATION, s)),
  };
}

/** Intro can be skipped: time fast-forwards instead of snapping, so nothing pops. */
export const SKIP_SPEED = 6;
