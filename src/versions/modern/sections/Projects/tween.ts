import { clamp } from "../../engine/math";

/**
 * Time tween for the "wind": a thread loops a thumbnail in ~540 ms, cubic-bezier(.2,.8,.2,1).
 * It is retargetable mid-flight (interruptible): the new tween starts from the CURRENT value and
 * lasts proportionally to the distance left, so flicking back and forth never jumps.
 */

export type Ease = (x: number) => number;

/** Same solver browsers use for `cubic-bezier()`: Newton with a bisection fallback. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (s: number): number => ((ax * s + bx) * s + cx) * s;
  const sampleY = (s: number): number => ((ay * s + by) * s + cy) * s;
  const slopeX = (s: number): number => (3 * ax * s + 2 * bx) * s + cx;

  return (x: number): number => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let s = x;
    for (let i = 0; i < 6; i += 1) {
      const err = sampleX(s) - x;
      if (Math.abs(err) < 1e-6) return sampleY(s);
      const slope = slopeX(s);
      if (Math.abs(slope) < 1e-6) break;
      s -= err / slope;
    }
    let lo = 0;
    let hi = 1;
    s = x;
    for (let i = 0; i < 24; i += 1) {
      const v = sampleX(s);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return sampleY(s);
  };
}

export const WIND_EASE: Ease = cubicBezier(0.2, 0.8, 0.2, 1);
export const WIND_SECONDS = 0.54;
const MIN_SECONDS = 0.18;

export interface Tween {
  /** Current value at `now` (seconds). */
  valueAt(now: number): number;
  /** Retarget at `now`. No-op when the target does not change. */
  setTarget(now: number, to: number): void;
  readonly target: number;
  /** True once the value has arrived at its target. */
  isSettled(now: number): boolean;
}

export function createTween(
  initial: number,
  seconds = WIND_SECONDS,
  ease: Ease = WIND_EASE
): Tween {
  let from = initial;
  let to = initial;
  let start = 0;
  let duration = 0;

  const valueAt = (now: number): number => {
    if (duration <= 0) return to;
    return from + (to - from) * ease(clamp((now - start) / duration));
  };

  return {
    valueAt,
    setTarget(now, next) {
      if (next === to) return;
      const current = valueAt(now);
      from = current;
      to = next;
      start = now;
      duration = Math.max(seconds * Math.abs(next - current), MIN_SECONDS);
    },
    get target() {
      return to;
    },
    isSettled(now) {
      return duration <= 0 || now - start >= duration - 1e-9;
    },
  };
}

/**
 * Whether an item is "wound" given where its thumbnail centre is in the viewport.
 * Hysteresis (one band) so a slow scroll right on the line does not make it flicker.
 */
export function windTarget(
  centerY: number,
  viewportH: number,
  focusLine: number,
  wasWound: boolean
): 0 | 1 {
  const line = viewportH * focusLine;
  const band = viewportH * 0.04;
  return centerY < (wasWound ? line + band : line) ? 1 : 0;
}
