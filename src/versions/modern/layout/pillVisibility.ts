/**
 * When the global version pill (fixed, bottom-left) gets out of the reader's way.
 *
 * It must never sit on content or a CTA, on phones least of all. So it hides while the reader
 * scrolls down through the page and after a short rest, and shows at the top, at the very end,
 * on any upward scroll and always for keyboard focus (CSS).
 */

/** Visible this close to the top / bottom of the page (px). */
export const PILL_TOP_ZONE = 160;
export const PILL_END_ZONE = 260;
/** Scroll movement below this (px) is jitter, not a direction. */
export const PILL_DEAD_ZONE = 6;
/** The pill tucks away again after this long without scrolling (ms). */
export const PILL_REST_MS = 1600;

export interface PillState {
  readonly away: boolean;
  readonly lastY: number;
}

export function nextPillAway(prev: PillState, y: number, maxY: number): PillState {
  if (y < PILL_TOP_ZONE || y > maxY - PILL_END_ZONE) return { away: false, lastY: y };
  const delta = y - prev.lastY;
  if (delta > PILL_DEAD_ZONE) return { away: true, lastY: y };
  if (delta < -PILL_DEAD_ZONE) return { away: false, lastY: y };
  return { away: prev.away, lastY: prev.lastY };
}

/** At rest the pill tucks away unless the reader is at the top or the end of the page. */
export function restedPillAway(y: number, maxY: number): boolean {
  return !(y < PILL_TOP_ZONE || y > maxY - PILL_END_ZONE);
}
