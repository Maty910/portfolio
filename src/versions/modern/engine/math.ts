/** Small, allocation-free math helpers shared by layouts, simulation and scene logic. */

export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 0 below `a`, 1 above `b`, smooth Hermite in between. Safe when a === b. */
export function smoothstep(a: number, b: number, x: number): number {
  if (a === b) return x < a ? 0 : 1;
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Linear remap of `x` from [a, b] to [0, 1], clamped. */
export const range = (a: number, b: number, x: number): number =>
  a === b ? (x < a ? 0 : 1) : clamp((x - a) / (b - a));

export const easeOutExpo = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** Deterministic hash in [0, 1) for stable per-thread randomness. */
export function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Frame-rate independent exponential smoothing factor.
 * `tau` is the time constant in seconds: after `tau` the value covered ~63% of the gap.
 */
export const smoothingFactor = (dt: number, tau: number): number =>
  tau <= 0 ? 1 : 1 - Math.exp(-dt / tau);

/**
 * Asymmetric smoothing (fast attack, slow release). Used for scroll velocity:
 * the field reacts at once and settles gently (attack ~25 ms, release ~175 ms).
 */
export function smoothAsymmetric(
  current: number,
  target: number,
  dt: number,
  attackTau: number,
  releaseTau: number
): number {
  const tau = Math.abs(target) > Math.abs(current) ? attackTau : releaseTau;
  return current + (target - current) * smoothingFactor(dt, tau);
}
