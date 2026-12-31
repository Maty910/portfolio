import { lerp } from "../math";
import {
  buildLane,
  NO_HIGHLIGHT,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";

/**
 * Hero: one lane that owns every thread. The ribbon is wider than the viewport, so the threads
 * read as a loose field of parallel strings (pluckable), gently bunching and breathing.
 * `t` is "how far the hero has scrolled away": the field draws in slightly and calms down.
 */
export const heroLayout: ThreadLayout = (t: number, vp: Viewport): Skeleton => {
  const { w, h } = vp;
  // Narrow (portrait) screens get slower waves so the field does not fold into steep slopes.
  const k = Math.min(1, Math.max(0.4, (w / h) * 1.4));
  const lane = buildLane(0, 1, (u) => {
    const sway =
      Math.sin(u * Math.PI * 2.2 * k + 0.6) * 0.035 + Math.sin(u * Math.PI * 5.1 * k + 1.7) * 0.014;
    const bulge = 1 + Math.sin(u * Math.PI * 3.0 * k + 0.4) * 0.07;
    return {
      x: lerp(-0.06, 1.06, u) * w,
      y: h * (0.5 + sway * k * (1 - t * 0.5)),
      hw: h * 0.6 * bulge * (1 - t * 0.2),
      glow: 1,
    };
  });
  return {
    lanes: [lane],
    fx: { intensity: lerp(0.9, 0.7, t), front: 1, pulses: 0.55, braid: 0.12, pluck: 1 },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
};
