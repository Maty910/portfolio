import { clamp, lerp, smoothstep } from "../math";
import {
  buildLane,
  isCompact,
  MAX_LANES,
  slotRanges,
  TONES,
  type Lane,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";

/**
 * Experience: the timeline IS a braid.
 *
 * Time runs DOWN the page: the present is at the top, the past below. The thread field is a
 * rope hanging in the left margin. Every job is one lane (a ribbon of threads):
 *
 * - above "now" every live job is one merged cable (the present is a single point);
 * - below it the cable unravels into a weave of distinct strands;
 * - next to its own card a job's strand peels out of the rope towards the tape column, thicker
 *   and brighter, then returns to the rope;
 * - a job ends where it started: its start is a tight, bright knot after which the strand is gone
 *   (a job that already ended also ties off at its top end, so strands come and go like relays);
 * - a promotion changes the strand itself (thicker, brighter) from that point towards the present.
 *
 * The canvas is fixed to the viewport, the page scrolls. So the braid is described in DOCUMENT
 * space (section-relative px) and every frame samples the window the viewport shows. Lag is only
 * ever vertical (the engine follows scroll with tau 75 ms), and the strands are vertical.
 */

export interface JobSpan {
  /** Section-relative top / bottom of the job's card. */
  readonly top: number;
  readonly bottom: number;
  /** Still running: the strand reaches the present. */
  readonly live: boolean;
  /** Section-relative y of a promotion on this strand; thicker and brighter above it. */
  readonly promoY?: number;
}

export interface ExperienceMetrics {
  /** Section height in px; defines how `t` maps to the scrolled distance. */
  readonly height: number;
  /** Viewport x of the rope's axis and of the tape column the strands peel towards. */
  readonly railX: number;
  readonly peelX: number;
  /** Section-relative y of the "now" knot where the live strands merge. */
  readonly nowY: number;
  /** In DOM order: most recent first. One lane each (capped at the engine limit). */
  readonly jobs: readonly JobSpan[];
}

export interface LaneState {
  /** Viewport x. */
  readonly x: number;
  readonly hw: number;
  readonly glow: number;
  /** 0 = in the rope, 1 = peeled out beside its card. */
  readonly peel: number;
  /** 0..1: does this strand exist at this point of the page at all. */
  readonly present: number;
}

// --- tuning (px unless noted) -------------------------------------------------------------
const WAVE = 210; // weave wavelength along the page
const UNRAVEL = 150; // distance below "now" over which the cable unravels
const RAMP = 56; // a strand fades in/out over this length at its ends
const KNOT_PAD = 14; // the knot sits beside the "since" row, this far above the card bottom
const CAP_PAD = 36; // a finished job's top end sits beside its name, this far below the card top
const READING_LINE = 0.66; // of viewport height: where the thread is lit up to
const BAND_STRENGTH = 0.12;
/**
 * Brightness of a strand where it does not exist but the rest of its lane does (the Canvas 2D
 * fallback ignores glow, and the band, pulses and lit head add light regardless), so there it stays
 * a dim part of the rope. A lane that exists nowhere in the window is hidden with `Lane.opacity`.
 */
const FLOOR = 0.14;

interface Look {
  readonly weave: number;
  readonly hwRope: number;
  readonly hwPeel: number;
}

const lookFor = (vp: Viewport): Look =>
  isCompact(vp) ? { weave: 6.5, hwRope: 3.2, hwPeel: 4.6 } : { weave: 15, hwRope: 7, hwPeel: 11 };

const bump = (distance: number, sigma: number): number => Math.exp(-((distance / sigma) ** 2));

// --- geometry shared with the DOM ---------------------------------------------------------

/** Rope and tape columns for a viewport; the DOM uses the same numbers (see Experience.module.css). */
export function railGeometry(vp: Viewport): { railX: number; peelX: number } {
  const gutter = clamp(0.6 * 16 + 0.03 * vp.w, 20, 72);
  if (isCompact(vp)) {
    const railX = gutter - 4;
    return { railX, peelX: railX + 14 };
  }
  const rail = clamp(vp.w * 0.06, 64, 112);
  return { railX: gutter + rail / 2, peelX: gutter + rail + 44 };
}

/** Plausible metrics before the section has been measured (first frame, tests). */
export function fallbackMetrics(vp: Viewport): ExperienceMetrics {
  const { railX, peelX } = railGeometry(vp);
  const nowY = Math.max(vp.h * 0.4, 280);
  const heights = [0.74, 0.72, 0.8].map((k) => Math.max(vp.h * k, 420));
  const gap = 72;
  let y = nowY + 90;
  const jobs: JobSpan[] = heights.map((h, i) => {
    const job: JobSpan = { top: y, bottom: y + h, live: i !== 1 };
    y += h + gap;
    return job;
  });
  return { height: y + 120, railX, peelX, nowY, jobs };
}

/**
 * Document offset (px, section-relative) of the TOP of the viewport for a "track" progress `t`:
 * negative while the section is still entering (t = -1 is a viewport above its top, so the rope
 * is described over the page it hangs from), then 0 -> its own scroll distance.
 */
export function scrollOffset(t: number, m: ExperienceMetrics, vp: Viewport): number {
  if (t < 0) return Math.max(t, -1) * vp.h;
  const span = m.height > vp.h + 1 ? m.height - vp.h : m.height;
  return clamp(t) * span;
}

/**
 * One tone per job, in DOM order (most recent first), matching the card accents in
 * Experience.module.css: violet, lavender (between indigo and cream), indigo. Never ember: ember
 * means "checkpoint" in this design. Cycles if there are more than three jobs.
 */
const JOB_TONES: readonly number[] = [TONES.violet, (TONES.indigo + TONES.cream) / 2, TONES.indigo];
export const jobTone = (k: number): number => JOB_TONES[k % JOB_TONES.length];

// --- one strand, at one document position -------------------------------------------------

export function laneState(k: number, d: number, vp: Viewport, m: ExperienceMetrics): LaneState {
  const job = m.jobs[k];
  const n = Math.min(m.jobs.length, MAX_LANES);
  const look = lookFor(vp);

  // Weave: distinct strands, phase-shifted so they cross in turn; merged above "now".
  const unravel = smoothstep(m.nowY, m.nowY + UNRAVEL, d);
  const weaveX =
    m.railX + look.weave * unravel * Math.sin((d / WAVE) * Math.PI * 2 + (k / n) * Math.PI * 2);

  // Existence: a live job reaches the present; a finished one ties off below its own top.
  // Fully lit AT the knot / cap, gone just beyond it.
  const startD = job.bottom - KNOT_PAD;
  const endD = job.top + CAP_PAD;
  const rise = job.live ? 1 : smoothstep(endD - RAMP * 0.8, endD, d);
  const fall = 1 - smoothstep(startD, startD + RAMP * 0.8, d);
  const present = rise * fall;

  // Peel: out of the rope as its own card arrives, and it stays beside the card until its knot.
  // A strand that does not exist is parked in the rope (see FLOOR), never next to another card.
  const peel = smoothstep(job.top + 6, job.top + 150, d) * present;
  const x = lerp(weaveX, m.peelX, peel);

  // Start = knot (tight and bright). A finished job's end = a small bright cap.
  const knot = bump(d - startD, 34);
  const cap = job.live ? 0 : bump(d - endD, 26);

  let hw = lerp(look.hwRope, look.hwPeel, peel);
  hw *= 1 - 0.62 * knot - 0.5 * cap;
  let glow = 1 + 0.28 * peel + 1.5 * knot + 0.7 * cap;
  // Merged cable above "now": the present is the brightest part of the rope.
  glow += 0.4 * (1 - unravel) * (job.live ? 1 : 0);

  if (job.promoY !== undefined) {
    const after = 1 - smoothstep(job.promoY - 46, job.promoY + 46, d);
    hw *= 1 + 0.85 * after;
    glow *= 1 + 0.9 * after;
  }

  return {
    x,
    hw: Math.max(hw, 0.4),
    glow: glow * (FLOOR + (1 - FLOOR) * present),
    peel,
    present,
  };
}

// --- the layout ---------------------------------------------------------------------------

export function createExperienceLayout(read: () => ExperienceMetrics | null): ThreadLayout {
  return (t: number, vp: Viewport): Skeleton => {
    const m = read() ?? fallbackMetrics(vp);
    const count = Math.max(1, Math.min(m.jobs.length, MAX_LANES));
    const s = scrollOffset(t, m, vp);
    const y0 = -0.05 * vp.h;
    const y1 = 1.05 * vp.h;

    const lanes: Lane[] = slotRanges(count).map(([a, b], k) => {
      let seen = 0;
      const lane = buildLane(
        a,
        b,
        (u) => {
          const y = lerp(y0, y1, u);
          const st = laneState(k, s + y, vp, m);
          seen = Math.max(seen, st.present);
          return { x: st.x, y, hw: st.hw, glow: st.glow };
        },
        { tone: jobTone(k) }
      );
      // A strand that exists nowhere in the window is not drawn at all (no dim parking).
      return { ...lane, opacity: smoothstep(0.02, 0.3, seen) };
    });

    // Lit up to the reading line; everything once the end of the section is in view.
    const remaining = m.height - (s + vp.h);
    const tail = 1 - smoothstep(0, vp.h * 0.5, remaining);
    const line = (READING_LINE * vp.h - y0) / (y1 - y0);
    const front = lerp(line, 1, tail);

    const compact = isCompact(vp);
    return {
      lanes,
      fx: { intensity: 0.74, front: clamp(front), pulses: 0.4, braid: 0.8, pluck: 0.7 },
      highlights: [
        {
          x: m.peelX,
          hw: compact ? 7 : 16,
          strength: compact ? BAND_STRENGTH * 0.6 : BAND_STRENGTH,
          hue: 0,
        },
        { x: 0, hw: 1, strength: 0, hue: 0 },
      ],
    };
  };
}

export interface MeasuredExperienceLayout {
  readonly layout: ThreadLayout;
  /** Feed the metrics measured from the DOM (null goes back to the analytic ones). */
  readonly setMetrics: (metrics: ExperienceMetrics | null) => void;
}

/** A layout plus the slot the section writes its DOM measurements into (never read per render). */
export function createMeasuredExperienceLayout(): MeasuredExperienceLayout {
  let current: ExperienceMetrics | null = null;
  return {
    layout: createExperienceLayout(() => current),
    setMetrics: (metrics) => {
      current = metrics;
    },
  };
}

/** Default registration: analytic metrics. The section swaps in its measured metrics. */
export const experienceLayout: ThreadLayout = createExperienceLayout(() => null);
