import { lerp, smoothstep } from "../math";
import {
  buildLane,
  isCompact,
  NO_HIGHLIGHT,
  slotRanges,
  type Skeleton,
  type ThreadLayout,
} from "../threads/skeleton";

/**
 * Placeholder layouts for the sections that are NOT part of this slice. They exist so the page
 * morphs coherently end to end, and as worked examples of the contract. Replace each one when
 * that section is built (see DESIGN.md, "Per-section plan").
 */

/** Projects: three loose strands swaying at different phases (the "loom" before the cloth). */
export const projectsLayout: ThreadLayout = (t, vp): Skeleton => {
  const { w, h } = vp;
  const lanes = slotRanges(3).map(([a, b], k) =>
    buildLane(a, b, (u) => ({
      x: lerp(-0.05, 1.05, u) * w,
      y: h * (0.5 + (k - 1) * 0.2 + Math.sin(u * Math.PI * 2 + k * 1.9 + t * 3) * 0.05),
      hw: h * 0.085,
    }))
  );
  return {
    lanes,
    fx: { intensity: 0.5, front: 1, pulses: 0.35, braid: 0.35, pluck: 0.8 },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
};

/** Experience: one braided rope hanging down the left margin, like a timeline. */
export const experienceLayout: ThreadLayout = (t, vp): Skeleton => {
  const { w, h } = vp;
  const x = isCompact(vp) ? Math.max(18, w * 0.045) : w * 0.07;
  const lane = buildLane(0, 1, (u) => ({
    x: x + Math.sin(u * Math.PI * 3 + t * 2) * 5,
    y: lerp(-0.05, 1.05, u) * h,
    hw: 11,
  }));
  return {
    lanes: [lane],
    fx: { intensity: 0.62, front: 1, pulses: 0.5, braid: 1, pluck: 0.6 },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
};

/** Education + Skills: two ribbons that cross once, the warp and the weft of a loom. */
export const skillsLayout: ThreadLayout = (t, vp): Skeleton => {
  const { w, h } = vp;
  const lanes = slotRanges(2).map(([a, b], k) =>
    buildLane(a, b, (u) => {
      const s = smoothstep(0.15, 0.85, u);
      const y = k === 0 ? lerp(0.28, 0.72, s) : lerp(0.72, 0.28, s);
      return {
        x: lerp(-0.05, 1.05, u) * w,
        y: h * (y + Math.sin(u * 6 + t * 2) * 0.01),
        hw: h * 0.1,
      };
    })
  );
  return {
    lanes,
    fx: { intensity: 0.5, front: 1, pulses: 0.4, braid: 0.6, pluck: 0.8 },
    highlights: [NO_HIGHLIGHT, NO_HIGHLIGHT],
  };
};

/** Contact: the whole field is drawn into a single knot at the centre as you arrive. */
export const contactLayout: ThreadLayout = (t, vp): Skeleton => {
  const { w, h } = vp;
  const tight = smoothstep(0.0, 1.0, t);
  const lane = buildLane(0, 1, (u) => {
    const d = Math.abs(u - 0.5) * 2;
    return {
      x: lerp(-0.05, 1.05, u) * w,
      y: h * (0.55 + Math.sin(u * 5) * 0.012),
      hw: lerp(h * 0.5, 4 + d ** 1.6 * h * 0.34, tight),
      glow: 1 + (1 - d) * tight * 0.8,
    };
  });
  return {
    lanes: [lane],
    fx: { intensity: lerp(0.5, 0.75, tight), front: 1, pulses: 0.6, braid: 0.3, pluck: 0.9 },
    highlights: [{ x: w * 0.5, hw: w * 0.08, strength: tight * 0.8, hue: 0 }, NO_HIGHLIGHT],
  };
};
