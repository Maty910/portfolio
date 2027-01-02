import { clamp, smoothingFactor } from "../../engine/math";

/**
 * Motion of the knot when "Copy email" is pressed (DESIGN.md: Contact).
 *
 *   0 → 260 ms   tighten, power4.out   (front-loaded: the knot snaps shut)
 *   260 → 960 ms release, soft elastic (a damped cosine that dips a little past rest, then settles)
 *
 * Pure functions of elapsed time: the section samples them once per frame and writes the result to
 * the layout's `tension`; nothing here touches the DOM or React state.
 */

export const ATTACK_MS = 260;
export const RELEASE_MS = 700;
export const COPY_TOTAL_MS = ATTACK_MS + RELEASE_MS;

const RELEASE_DECAY = 5.2;
const RELEASE_CYCLES = 1.15;

const powerOut4 = (p: number): number => 1 - (1 - p) ** 4;

/** Tension in [-~0.11, 1] at `elapsedMs` after the press. 0 outside the motion. */
export function tensionAt(elapsedMs: number): number {
  if (elapsedMs <= 0 || elapsedMs >= COPY_TOTAL_MS) return 0;
  if (elapsedMs <= ATTACK_MS) return powerOut4(elapsedMs / ATTACK_MS);
  const p = (elapsedMs - ATTACK_MS) / RELEASE_MS;
  return Math.exp(-RELEASE_DECAY * p) * Math.cos(2 * Math.PI * RELEASE_CYCLES * p);
}

const HOVER_TAU = 0.12;
const HOVER_MAX = 0.22;

/** Exponential approach used for the (fine-pointer) hover tug. Frame-rate independent. */
export function stepHover(current: number, target: number, dt: number): number {
  return current + (target - current) * smoothingFactor(dt, HOVER_TAU);
}

/** Copy motion plus the small hover tug, never beyond full tension. */
export function combineTension(copy: number, hover: number): number {
  return clamp(copy + HOVER_MAX * clamp(hover) * (1 - Math.max(copy, 0)), -0.3, 1);
}
