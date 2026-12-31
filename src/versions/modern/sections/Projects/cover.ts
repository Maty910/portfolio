/**
 * Thread-drawn cover for projects without screenshots. Deterministic from the slug: the same
 * project is always the same drawing, and no two covers on the page share a composition.
 * Pure: returns SVG path data; the component only paints it.
 */

export const COVER_W = 400;
export const COVER_H = 300;

export type CoverVariant = "braid" | "fan" | "knot" | "coil" | "weave";
export const COVER_VARIANTS: readonly CoverVariant[] = ["braid", "fan", "knot", "coil", "weave"];

export interface CoverStrand {
  readonly d: string;
  /** 0 violet, 1 indigo/lavender, 2 hot cream (one filament per cover). */
  readonly tone: 0 | 1 | 2;
  readonly width: number;
  /** 0..1 stagger for the draw-in. */
  readonly delay: number;
}

export interface CoverArt {
  readonly variant: CoverVariant;
  readonly strands: readonly CoverStrand[];
  /** Where the strands are tied, when the composition has a knot. */
  readonly knot: { readonly x: number; readonly y: number } | null;
}

/** FNV-1a, 32 bit. */
export function hashSlug(slug: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i += 1) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: tiny, good enough, fully deterministic. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = readonly [number, number];
type Curve = (u: number) => Pt;

const smooth = (x: number): number => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const r1 = (v: number): string => (Math.round(v * 10) / 10).toString();

/** Samples a curve and turns it into a smooth cubic path (Catmull-Rom to Bezier). */
export function curvePath(curve: Curve, samples = 14): string {
  const pts: Pt[] = [];
  for (let i = 0; i < samples; i += 1) pts.push(curve(i / (samples - 1)));
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d;
}

const M = 22; // margin kept clear inside the viewBox

function strandsFor(
  variant: CoverVariant,
  rand: () => number
): { curves: Curve[]; knot: Pt | null } {
  const cx = COVER_W / 2;
  const cy = COVER_H / 2;
  const n = 7 + Math.floor(rand() * 3);
  const curves: Curve[] = [];
  let knot: Pt | null = null;

  if (variant === "braid") {
    const freq = 1.25 + rand() * 0.9;
    const amp = 52 + rand() * 26;
    for (let i = 0; i < n; i += 1) {
      const phase = (i / n) * Math.PI * 2;
      const drift = (rand() - 0.5) * 16;
      curves.push((u) => [
        lerp(M, COVER_W - M, u),
        cy +
          drift +
          Math.sin(u * Math.PI * 2 * freq + phase) * amp * (0.55 + 0.45 * Math.sin(Math.PI * u)),
      ]);
    }
  } else if (variant === "fan") {
    const spread = 0.7 + rand() * 0.25;
    for (let i = 0; i < n; i += 1) {
      const k = i / (n - 1) - 0.5;
      const y0 = cy + k * 10;
      const y1 = cy + k * (COVER_H - 2 * M) * spread;
      const bend = (rand() - 0.5) * 36;
      curves.push((u) => [
        lerp(M, COVER_W - M, u),
        lerp(y0, y1, smooth(u)) + Math.sin(u * Math.PI) * bend,
      ]);
    }
  } else if (variant === "knot") {
    const kx = cx + (rand() - 0.5) * 70;
    const ky = cy + (rand() - 0.5) * 50;
    knot = [kx, ky];
    const order = Array.from({ length: n }, (_, i) => i).sort(() => rand() - 0.5);
    for (let i = 0; i < n; i += 1) {
      const a = lerp(M + 6, COVER_H - M - 6, i / (n - 1));
      const b = lerp(M + 6, COVER_H - M - 6, order[i] / (n - 1));
      curves.push((u) => {
        const x = lerp(M, COVER_W - M, u);
        const y = u < 0.5 ? lerp(a, ky, smooth(u * 2)) : lerp(ky, b, smooth(u * 2 - 1));
        return [x, y + Math.sin(u * 9 + i) * 3 * Math.sin(Math.PI * u)];
      });
    }
  } else if (variant === "coil") {
    const tilt = (rand() - 0.5) * 0.9;
    const turns = 1.1 + rand() * 0.5;
    for (let i = 0; i < n; i += 1) {
      const rx = 34 + i * 17;
      const ry = 24 + i * 11;
      const off = rand() * Math.PI * 2;
      curves.push((u) => {
        const a = off + u * Math.PI * 2 * turns;
        const x = Math.cos(a) * rx;
        const y = Math.sin(a) * ry;
        return [
          cx + x * Math.cos(tilt) - y * Math.sin(tilt),
          cy + x * Math.sin(tilt) + y * Math.cos(tilt),
        ];
      });
    }
  } else {
    const warp = Math.ceil(n / 2);
    const weft = n - warp;
    for (let i = 0; i < warp; i += 1) {
      const x0 = lerp(M + 30, COVER_W - M - 30, i / Math.max(warp - 1, 1));
      const ph = rand() * Math.PI * 2;
      curves.push((u) => [x0 + Math.sin(u * Math.PI * 3 + ph) * 12, lerp(M, COVER_H - M, u)]);
    }
    for (let i = 0; i < weft; i += 1) {
      const y0 = lerp(M + 30, COVER_H - M - 30, i / Math.max(weft - 1, 1));
      const ph = rand() * Math.PI * 2;
      curves.push((u) => [lerp(M, COVER_W - M, u), y0 + Math.sin(u * Math.PI * 3.5 + ph) * 12]);
    }
  }
  return { curves, knot };
}

export function coverFor(slug: string): CoverArt {
  const seed = hashSlug(slug);
  const rand = rng(seed);
  const variant = COVER_VARIANTS[Math.floor(rand() * COVER_VARIANTS.length)];
  const { curves, knot } = strandsFor(variant, rand);
  const hot = Math.floor(rand() * curves.length);
  const strands = curves.map((curve, i): CoverStrand => ({
    d: curvePath(curve),
    tone: i === hot ? 2 : i % 2 === 0 ? 0 : 1,
    width: i === hot ? 1.6 : 1.1 + rand() * 1.3,
    delay: (i / curves.length) * 0.55,
  }));
  return { variant, strands, knot: knot ? { x: knot[0], y: knot[1] } : null };
}
