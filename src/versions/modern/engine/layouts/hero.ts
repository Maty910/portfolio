import { lerp } from "../math";
import {
  buildLane,
  NO_HIGHLIGHT,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";

/** How much of the ribbon's local curvature radius a bend may use (1 = the ribbon would fold). */
const FOLD_SAFETY = 1.6;
const LANE_SPAN = 1.12;

/**
 * Largest centerline amplitude (px) that keeps a sine of `cycles` periods across the lane from
 * folding a ribbon of half-width `hw`. A ribbon creases wherever its centerline bends tighter than
 * its own half-width; that is what made the portrait hero look like crumpled paper.
 */
export function maxFoldFreeAmplitude(width: number, cycles: number, hw: number): number {
  const wavelength = (LANE_SPAN * width) / cycles;
  return (wavelength * wavelength) / (4 * Math.PI * Math.PI * FOLD_SAFETY * hw);
}

/**
 * Hero: one lane that owns every thread. The ribbon is wider than the viewport, so the threads
 * read as a loose field of parallel strings (pluckable), gently bunching and breathing.
 * `t` is "how far the hero has scrolled away": the field draws in slightly and calms down.
 *
 * The centerline's bends are capped per viewport (see maxFoldFreeAmplitude): wide screens keep the
 * full sway, portrait screens get a slow, calm S-curve instead of tight folds.
 */
export const heroLayout: ThreadLayout = (t: number, vp: Viewport): Skeleton => {
  const { w, h } = vp;
  const portrait = w < h * 0.8;
  // Narrow (portrait) screens get slower waves so the field does not fold into steep slopes.
  const k = Math.min(1, Math.max(0.4, (w / h) * 1.4));
  const hwBase = h * 0.6;
  const hwMax = hwBase * 1.07;
  const a1 = Math.min(h * 0.035, maxFoldFreeAmplitude(w, 1.1 * k, hwMax) * 0.65);
  const a2 = Math.min(h * 0.014, maxFoldFreeAmplitude(w, 2.55 * k, hwMax) * 0.35);
  const settle = 1 - t * 0.5;
  const lane = buildLane(0, 1, (u) => {
    const sway =
      Math.sin(u * Math.PI * 2.2 * k + 0.6) * a1 + Math.sin(u * Math.PI * 5.1 * k + 1.7) * a2;
    const bulge = 1 + Math.sin(u * Math.PI * 3.0 * k + 0.4) * (portrait ? 0.04 : 0.07);
    return {
      x: lerp(-0.06, 1.06, u) * w,
      y: h * 0.5 + sway * settle,
      hw: hwBase * bulge * (1 - t * 0.2),
      glow: 1,
    };
  });
  return {
    lanes: [lane],
    fx: {
      intensity: lerp(portrait ? 0.74 : 0.9, 0.7, t),
      front: 1,
      pulses: 0.55,
      braid: 0.12,
      pluck: 1,
    },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
};
