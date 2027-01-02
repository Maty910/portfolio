/**
 * Spring physics for DOM-adjacent motion (scroll follow, press feedback, number settles).
 * Semi-implicit (symplectic) Euler with sub-stepping: stable for any frame time we clamp to.
 */

export interface SpringParams {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
}

/** Mirrors `--spring-snappy` / `--spring-soft` in design-system/tokens.css. */
export const SPRING_SNAPPY: SpringParams = { stiffness: 260, damping: 26, mass: 1 };
export const SPRING_SOFT: SpringParams = { stiffness: 120, damping: 18, mass: 1 };
/** Critically damped: c = 2 * sqrt(k * m). Follows scroll with no overshoot. */
export const SPRING_FOLLOW: SpringParams = { stiffness: 140, damping: 2 * Math.sqrt(140), mass: 1 };

export interface SpringState {
  value: number;
  velocity: number;
}

const MAX_STEP = 1 / 120;
const MAX_FRAME = 0.1;

/** Advances a spring toward `target`. `dt` is clamped, so a tab restore cannot explode it. */
export function stepSpring(
  state: SpringState,
  target: number,
  dt: number,
  params: SpringParams
): SpringState {
  let remaining = Math.min(Math.max(dt, 0), MAX_FRAME);
  let { value, velocity } = state;
  while (remaining > 0) {
    const h = Math.min(remaining, MAX_STEP);
    const force = params.stiffness * (target - value) - params.damping * velocity;
    velocity += (force / params.mass) * h;
    value += velocity * h;
    remaining -= h;
  }
  return { value, velocity };
}

/** True when a spring has visually stopped (used to let the frame loop go idle). */
export const isSettled = (state: SpringState, target: number, epsilon = 0.0005): boolean =>
  Math.abs(state.value - target) < epsilon && Math.abs(state.velocity) < epsilon;
