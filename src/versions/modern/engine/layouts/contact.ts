import { clamp, lerp, smoothstep } from "../math";
import {
  buildLane,
  evalLane,
  makeLanePoint,
  NO_HIGHLIGHT,
  POINTS,
  TONES,
  type Lane,
  type Skeleton,
  type ThreadLayout,
  type Viewport,
} from "../threads/skeleton";
import { buildHero } from "./hero";

/**
 * Contact + finale.
 *
 * Contact: the whole field is drawn into ONE cable that ties a loop around the "@" of the email.
 * `t` (pinned scrub) converges the field (0 → .5) and ties the loop (.1 → .55). The copy button
 * tightens it through `tension` (see sections/Contact/knotMotion.ts).
 *
 * Finale: the page's last screen. The loop opens, the cable spreads back out and ends EXACTLY on
 * the hero's field, so the page is a loop: the last frame is the first frame.
 *
 * Geometry: the cable follows a prolate trochoid inside the loop (x = cx + cθ − R sinθ,
 * y = yTail − R(1 + cosθ), θ ∈ [−π, π]). It has a loop only while R > c, so the knot "forms" out
 * of a bump the moment R crosses c, and `tension` shrinks R: tying and tightening are one motion.
 */

export interface KnotAnchor {
  /** Centre of the "@" glyph in viewport px. */
  readonly x: number;
  readonly y: number;
  /** Height of the email's line box in px (the unit every proportion is derived from). */
  readonly size: number;
  /** The domain sits on a second line (phones): the cable runs above, the loop hangs down. */
  readonly stacked?: boolean;
}

export interface KnotInputs {
  /** Measured by the Contact section; null until fonts/layout settle (a centred default is used). */
  readonly anchor: KnotAnchor | null;
  /** 0 rest, 1 fully tightened; the elastic release dips slightly below 0. */
  readonly tension: number;
}

export interface MutableKnotInputs {
  anchor: KnotAnchor | null;
  tension: number;
}

/** Shared, mutable inputs for the registered layouts. Written by the Contact section only. */
export const knotState: MutableKnotInputs = { anchor: null, tension: 0 };

let revision = 0;

/**
 * Counts changes of the live inputs. Renderers cache skeletons by (scene, t, viewport); an engine
 * that reads `layout.revision()` into that key redraws the knot on tension changes while the
 * scroll is still (see sections/Contact/engine-revision.patch).
 */
export const knotRevision = (): number => revision;

const sameAnchor = (a: KnotAnchor | null, b: KnotAnchor | null): boolean =>
  a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.size === b.size);

export const setKnotAnchor = (anchor: KnotAnchor | null): void => {
  if (sameAnchor(knotState.anchor, anchor)) return;
  knotState.anchor = anchor;
  revision += 1;
};
export const setKnotTension = (tension: number): void => {
  if (knotState.tension === tension) return;
  knotState.tension = tension;
  revision += 1;
};

export function defaultKnotAnchor(vp: Viewport): KnotAnchor {
  return {
    x: vp.w * 0.5,
    y: vp.h * 0.5,
    size: clamp(vp.w * 0.09, 40, 150),
  };
}

const finite = (v: number, fallback: number): number => (Number.isFinite(v) ? v : fallback);

/** Resolves the anchor actually used: a broken measurement falls back per field, never draws NaN. */
export function contactGeometry(vp: Viewport, anchor: KnotAnchor | null): KnotAnchor {
  const base = defaultKnotAnchor(vp);
  if (!anchor) return base;
  const size = finite(anchor.size, base.size);
  return {
    x: finite(anchor.x, base.x),
    y: finite(anchor.y, base.y),
    size: size >= 8 ? size : base.size,
    stacked: anchor.stacked === true,
  };
}

// Knot budget (POINTS = 32): 6 left tail + 20 loop + 6 right tail (shared end knots).
const TAIL = 6;
const LOOP_FIRST = TAIL; // index of θ = −π
const LOOP_LAST = POINTS - 1 - TAIL; // index of θ = +π
const MARGIN = 80;

interface KnotShape {
  /** 0 = straight cable, 1 = full loop. */
  readonly tie: number;
  /** 0 = whole field, 1 = thin cable. */
  readonly conv: number;
  /** −0.3..1: copy tension (negative = elastic overshoot). */
  readonly tension: number;
  /** Finale only: 0 tied → 1 wide open. */
  readonly loosen: number;
}

const easeOutQuad = (x: number): number => 1 - (1 - x) * (1 - x);

function knotLane(vp: Viewport, a: KnotAnchor, shape: KnotShape): Lane {
  const { w, h } = vp;
  const { tie, conv, loosen } = shape;
  const tension = clamp(shape.tension, -0.3, 1);
  const size = a.size;

  const pitch = size * 0.2 * (1 - 0.3 * tension); // c: the loop exists while R > c
  const full = size * 0.8;
  const radius = full * tie * (1 + loosen * 0.9) * (1 - 0.42 * tension);
  // Single line: the cable runs under the email and the loop rises around the "@".
  // Stacked: the cable runs above it and the loop hangs down, clear of the second line.
  const dir = a.stacked ? -1 : 1;
  const yTail = a.y + dir * radius;

  const xLeft = a.x - pitch * Math.PI;
  const xRight = a.x + pitch * Math.PI;

  const hwEdge = lerp(h * 0.5, h * 0.1, conv) * (1 + loosen * 1.2);
  const hwWanted =
    lerp(h * 0.28, Math.max(3, size * 0.055), conv) * (1 - 0.35 * tension) * (1 + loosen * 3);
  // A ribbon wider than the radius of the curve it follows folds into cones: the neck of the
  // field may only be as wide as the loop that is forming (a tight neck, then the loop grows).
  const hwKnot = Math.min(hwWanted, Math.max(radius, size * 0.1) * 0.55 * (1 + loosen * 8));
  const glowKnot = 1 + tie * 0.9 + Math.max(tension, 0) * 0.9;

  return buildLane(0, 1, (u) => {
    const i = Math.round(u * (POINTS - 1));
    let x: number;
    let y: number;
    // `away`: 0 inside the loop, 1 at the screen edge. Ribbon width follows it, not x, so the
    // width never depends on how far the loop happens to swing.
    let away = 0;
    if (i < LOOP_FIRST) {
      x = lerp(-MARGIN, xLeft, easeOutQuad(i / TAIL));
      y = yTail;
      away = 1 - i / TAIL;
    } else if (i > LOOP_LAST) {
      x = lerp(xRight, w + MARGIN, 1 - easeOutQuad(1 - (i - LOOP_LAST) / TAIL));
      y = yTail;
      away = (i - LOOP_LAST) / TAIL;
    } else {
      const theta = -Math.PI + (2 * Math.PI * (i - LOOP_FIRST)) / (LOOP_LAST - LOOP_FIRST);
      x = a.x + pitch * theta - radius * Math.sin(theta);
      y = yTail - dir * radius * (1 + Math.cos(theta));
    }
    const hw = lerp(hwKnot, hwEdge, Math.pow(away, 1.4));
    return { x, y, hw, glow: lerp(1, glowKnot, 1 - away) };
  });
}

function lerpLane(a: Lane, b: Lane, k: number): Lane {
  if (k <= 0) return a;
  return {
    slotStart: a.slotStart,
    slotEnd: a.slotEnd,
    knots: a.knots.map((p, i) => ({
      x: lerp(p.x, b.knots[i].x, k),
      y: lerp(p.y, b.knots[i].y, k),
      hw: lerp(p.hw, b.knots[i].hw, k),
      glow: lerp(p.glow, b.knots[i].glow, k),
    })),
  };
}

export interface ContactLayouts {
  readonly contact: ThreadLayout;
  /** Reduced motion: the tied knot, whatever the scroll progress (a composed static state). */
  readonly contactStatic: ThreadLayout;
  readonly finale: ThreadLayout;
}

/**
 * The strands of `lane` that own slots [start, end), as a lane of their own: threads keep exactly
 * the positions they had in the whole cable, so it can be split without anything moving.
 */
function sliceLane(lane: Lane, start: number, end: number): Lane {
  const point = makeLanePoint();
  const shift = start + end - 1;
  return {
    slotStart: start,
    slotEnd: end,
    knots: lane.knots.map((k, i) => {
      evalLane(lane, i / (POINTS - 1), point);
      const len = Math.hypot(point.tx, point.ty) || 1;
      return {
        x: k.x - (point.ty / len) * shift * k.hw,
        y: k.y + (point.tx / len) * shift * k.hw,
        hw: k.hw * (end - start),
        glow: k.glow,
      };
    }),
  };
}

/** The default violet-to-indigo mix, on average: where a lane's tone starts blending from. */
const MIXED_TONE = TONES.indigo / 2;

/** Builds both layouts over an input source (a function, so the layouts always read live values). */
export function createContactLayouts(source: () => KnotInputs): ContactLayouts {
  const contact: ThreadLayout = (t, vp): Skeleton => {
    const { anchor, tension } = source();
    const a = contactGeometry(vp, anchor);
    const conv = smoothstep(0, 0.5, t);
    const tie = smoothstep(0.1, 0.55, t);
    const tight = clamp(tension, -0.3, 1);
    const lane = knotLane(vp, a, { tie, conv, tension: tight, loosen: 0 });
    return {
      lanes: [lane],
      fx: {
        intensity: clamp(lerp(0.5, 0.62, tie) + Math.max(tight, 0) * 0.16),
        front: 1,
        pulses: 0.6,
        braid: lerp(0.3, 1, tie),
        pluck: 0.9,
      },
      highlights: [
        {
          x: a.x,
          hw: a.size * 1.5,
          strength: clamp(tie * 0.35 + Math.max(tight, 0) * 0.45),
          hue: 0,
        },
        NO_HIGHLIGHT,
      ],
    };
  };

  const finale: ThreadLayout = (t, vp): Skeleton => {
    const { anchor } = source();
    const a = contactGeometry(vp, anchor);
    const loosen = smoothstep(0, 0.6, t);
    const settle = smoothstep(0.3, 0.95, t);
    const knot = knotLane(vp, a, { tie: 1, conv: 1 - loosen * 0.4, tension: 0, loosen });
    const hero = buildHero(0, vp, null);
    return {
      // The single cable parts into the hero's arms and winds back into the vortex.
      lanes: hero.lanes.map((arm): Lane => {
        const strand = sliceLane(knot, arm.slotStart, arm.slotEnd);
        if (settle <= 0) return strand;
        return {
          ...lerpLane(strand, arm, settle),
          tone: lerp(MIXED_TONE, arm.tone ?? MIXED_TONE, settle),
          detail: settle > 0.5 ? arm.detail : undefined,
        };
      }),
      fx: {
        intensity: lerp(0.62, 0.78, settle),
        front: 1,
        pulses: lerp(0.6, hero.fx.pulses, settle),
        braid: lerp(1, hero.fx.braid, settle),
        pluck: lerp(0.9, 1, settle),
      },
      highlights: [
        {
          x: a.x,
          hw: a.size * 1.5,
          strength: 0.35 * (1 - loosen),
          hue: 0,
        },
        NO_HIGHLIGHT,
      ],
    };
  };

  const contactStatic: ThreadLayout = (_t, vp) => contact(1, vp);

  return { contact, contactStatic, finale };
}

const layouts = createContactLayouts(() => knotState);

/** Registered by `<Contact>` (progress "pinned"). */
export const contactLayout: ThreadLayout = Object.assign(layouts.contact, {
  revision: knotRevision,
});
/** Registered instead of `contactLayout` when the visitor prefers reduced motion. */
export const contactStaticLayout: ThreadLayout = Object.assign(layouts.contactStatic, {
  revision: knotRevision,
});
/** Registered by `<Finale>` (progress "enter"). */
export const finaleLayout: ThreadLayout = Object.assign(layouts.finale, {
  revision: knotRevision,
});
