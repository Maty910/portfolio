/**
 * Thread orbs: the cover of a project without screenshots. Each one is a few layers of strands
 * whose motif says what the project is, deterministic from the slug. Pure: returns SVG path data
 * and how each layer moves; the component and CSS only paint and animate it.
 *
 * Everything is drawn around the centre of a square view box and stays inside `ORB_RADIUS`, so a
 * layer can spin freely without leaving the box and the thread can wrap the orb as a circle.
 */

export const ORB_SIZE = 400;
export const ORB_RADIUS = 196;
const C = ORB_SIZE / 2;
const TAU = Math.PI * 2;

/** lens: Hemogram, agents: Pantheon, voice: odin-voice, vault: KipuBank, sphere: anything else. */
export type OrbMotif = "lens" | "agents" | "voice" | "vault" | "sphere";

/** 0 violet, 1 lavender, 2 hot cream, 3 indigo. */
export type OrbTone = 0 | 1 | 2 | 3;

export interface OrbPath {
  readonly d: string;
  readonly tone: OrbTone;
  readonly width: number;
  readonly alpha: number;
  /** Painted twice: a wide faint stroke under the thin one (the only glow there is). */
  readonly glow?: boolean;
  /** A solid shape (beads) instead of a strand. */
  readonly fill?: boolean;
}

/** spin: in its own plane. flip: around the vertical axis. talk: breathing. echo: ripple out. */
export type OrbMotion = "spin" | "tick" | "flip" | "talk" | "echo" | "none";

export interface OrbLayer {
  readonly paths: readonly OrbPath[];
  readonly motion: OrbMotion;
  /** Seconds per cycle; negative runs backwards. */
  readonly period: number;
  /** Seconds the cycle is already into when it starts. */
  readonly offset?: number;
  /** Tilt of the plane the layer lives in, degrees: [around x, around z]. */
  readonly tilt?: readonly [number, number];
  /** How the layer sits while the item is unwound: extra scale and rotation (degrees). */
  readonly loose: readonly [number, number];
}

/** A layer plus the half side of the smallest centred square (view units) that holds its paint. */
export interface SizedLayer extends OrbLayer {
  readonly reach: number;
}

export interface OrbArt {
  readonly motif: OrbMotif;
  readonly layers: readonly SizedLayer[];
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

// ---------------------------------------------------------------------------------------------
// Geometry (centred on 0,0; `path` moves it to the middle of the box)
// ---------------------------------------------------------------------------------------------

type Pt = readonly [number, number];
type P3 = readonly [number, number, number];

const r1 = (v: number): string => (Math.round(v * 10) / 10).toString();

/** A smooth cubic path through the points (Catmull-Rom to Bezier). */
export function curvePath(points: readonly Pt[]): string {
  const pts = points.map(([x, y]): Pt => [x + C, y + C]);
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

const sample = <T>(n: number, fn: (u: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => fn(i / (n - 1)));

const polar = (r: number, a: number): Pt => [r * Math.cos(a), r * Math.sin(a)];

const arc = (r: number, from = 0, to = TAU, n = 25, cx = 0, cy = 0): string =>
  curvePath(
    sample(n, (u): Pt => {
      const [x, y] = polar(r, from + (to - from) * u);
      return [x + cx, y + cy];
    })
  );

/** A solid disc as two half arcs. */
const disc = (cx: number, cy: number, r: number): string =>
  `M${r1(C + cx - r)} ${r1(C + cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;

/** Splits a 3D strand into the parts in front of the picture plane and behind it. */
function byDepth(strand: readonly P3[]): { front: string; back: string } {
  let front = "";
  let back = "";
  let run: Pt[] = [];
  let near = strand[0][2] >= 0;
  const flush = (): void => {
    if (run.length < 2) return;
    if (near) front += curvePath(run);
    else back += curvePath(run);
  };
  for (const [x, y, z] of strand) {
    run.push([x, y]);
    if (z >= 0 !== near) {
      flush();
      run = [[x, y]];
      near = z >= 0;
    }
  }
  flush();
  return { front, back };
}

/** A ball of `count` great circles at random orientations, as front and back strands. */
function ball(rand: () => number, radius: number, count: number, cx = 0, cy = 0) {
  let front = "";
  let back = "";
  for (let i = 0; i < count; i += 1) {
    const tilt = rand() * Math.PI;
    const roll = rand() * Math.PI;
    const r = radius * (0.9 + rand() * 0.1);
    const parts = byDepth(
      sample(29, (u): P3 => {
        const x = r * Math.cos(u * TAU);
        const y = r * Math.sin(u * TAU) * Math.cos(tilt);
        const z = r * Math.sin(u * TAU) * Math.sin(tilt);
        return [
          cx + x * Math.cos(roll) - y * Math.sin(roll),
          cy + x * Math.sin(roll) + y * Math.cos(roll),
          z,
        ];
      })
    );
    front += parts.front;
    back += parts.back;
  }
  return { front, back };
}

// ---------------------------------------------------------------------------------------------
// Motifs
// ---------------------------------------------------------------------------------------------

/**
 * Hemogram: a read-only lens. A blood cell / iris woven as a torus, a reading arc that sweeps it,
 * and three cells in orbit (OpenCode, Engram, Obsidian).
 */
function lens(rand: () => number): OrbLayer[] {
  const torus = (strands: number, wraps: number, big: number, tube: number, phase: number) => {
    let front = "";
    let back = "";
    for (let i = 0; i < strands; i += 1) {
      const v0 = phase + (i / strands) * TAU;
      const parts = byDepth(
        sample(46, (u): P3 => {
          const a = u * TAU;
          const v = v0 + a * wraps;
          return [...polar(big + tube * Math.cos(v), a), Math.sin(v)];
        })
      );
      front += parts.front;
      back += parts.back;
    }
    return { front, back };
  };
  const iris = torus(15, 3, 108, 55, rand());
  const inner = torus(7, -5, 74, 22, rand());

  const cells = [0, 1, 2].map((k): OrbLayer => {
    const at = rand() * TAU;
    const [x, y] = polar(178, at);
    return {
      paths: [
        { d: arc(178, 0, TAU, 41), tone: 1, width: 1, alpha: 0.3 },
        { d: arc(178, at - 1.1, at, 17), tone: 1, width: 2.4, alpha: 0.85, glow: true },
        { d: disc(x, y, 12), tone: 2, width: 0, alpha: 1, fill: true },
        { d: arc(17, 0, TAU, 17, x, y), tone: 0, width: 3, alpha: 0.8 },
      ],
      motion: "spin",
      period: 9 + k * 3.5,
      tilt: [66, -58 + k * 60],
      loose: [0.16, (k - 1) * 70],
    };
  });

  return [
    {
      paths: [
        { d: iris.back, tone: 3, width: 1.4, alpha: 0.5 },
        { d: iris.front, tone: 0, width: 1.9, alpha: 0.95, glow: true },
      ],
      motion: "spin",
      period: 46,
      loose: [0.22, -120],
    },
    {
      paths: [
        { d: inner.back, tone: 3, width: 1.2, alpha: 0.6 },
        { d: inner.front, tone: 1, width: 1.3, alpha: 0.9 },
      ],
      motion: "spin",
      period: -28,
      loose: [0.5, 160],
    },
    {
      paths: [
        { d: arc(172, -0.9, 0.35), tone: 2, width: 3.2, alpha: 1, glow: true },
        { d: arc(182, -0.6, 0.35), tone: 1, width: 1.2, alpha: 0.8 },
        { d: arc(172, Math.PI - 0.4, Math.PI + 0.2), tone: 1, width: 1.6, alpha: 0.6 },
      ],
      motion: "spin",
      period: 6.5,
      loose: [0.1, -200],
    },
    {
      paths: [
        { d: arc(46), tone: 0, width: 5, alpha: 0.9, glow: true },
        { d: arc(36), tone: 1, width: 1, alpha: 0.5 },
        { d: disc(0, 0, 20), tone: 2, width: 0, alpha: 1, fill: true },
        { d: disc(6, -6, 4.5), tone: 3, width: 0, alpha: 1, fill: true },
        { d: disc(0, 0, 32), tone: 0, width: 0, alpha: 0.28, fill: true },
      ],
      motion: "talk",
      period: 5,
      loose: [-0.5, 0],
    },
    ...cells,
  ];
}

/**
 * Pantheon: one orchestrator, five implementers on braided leashes, and a reviewer on its own
 * orbit.
 */
function agents(rand: () => number): OrbLayer[] {
  const core = ball(rand, 66, 19);
  let spokes = "";
  let sats = "";
  let satsBack = "";
  let seeds = "";
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + 0.35;
    for (const side of [1, -1]) {
      spokes += curvePath(
        sample(17, (u): Pt => {
          const r = 60 + u * 92;
          const sway = side * Math.sin(u * Math.PI * 2.5) * 9 + Math.sin(u * Math.PI) * 16;
          return polar(r, a + sway / r);
        })
      );
    }
    const [x, y] = polar(164, a);
    const small = ball(rand, 30, 9, x, y);
    sats += small.front;
    satsBack += small.back;
    seeds += disc(x, y, 9);
  }
  const [hx, hy] = polar(178, rand() * TAU);
  const reviewer = ball(rand, 13, 6, hx, hy);

  return [
    {
      paths: [
        { d: arc(164, 0, TAU, 41), tone: 3, width: 1, alpha: 0.65 },
        { d: spokes, tone: 0, width: 1.9, alpha: 0.9, glow: true },
        { d: satsBack, tone: 3, width: 1, alpha: 0.7 },
        { d: sats, tone: 1, width: 1.6, alpha: 1, glow: true },
        { d: seeds, tone: 2, width: 0, alpha: 1, fill: true },
      ],
      motion: "spin",
      period: 26,
      tilt: [52, -14],
      loose: [0.24, -130],
    },
    {
      paths: [
        { d: core.back, tone: 3, width: 1.2, alpha: 0.6 },
        { d: core.front, tone: 0, width: 1.9, alpha: 0.95, glow: true },
      ],
      motion: "spin",
      period: -22,
      loose: [0.7, 140],
    },
    {
      paths: [
        { d: disc(0, 0, 18), tone: 2, width: 0, alpha: 1, fill: true },
        { d: disc(0, 0, 32), tone: 2, width: 0, alpha: 0.18, fill: true },
      ],
      motion: "talk",
      period: 4.2,
      loose: [-0.5, 0],
    },
    {
      paths: [
        { d: arc(178, 0, TAU, 41), tone: 1, width: 1, alpha: 0.35 },
        { d: reviewer.front + reviewer.back, tone: 2, width: 1, alpha: 0.9, glow: true },
        { d: disc(hx, hy, 4), tone: 2, width: 0, alpha: 1, fill: true },
      ],
      motion: "spin",
      period: -11,
      tilt: [68, 48],
      loose: [0.12, 110],
    },
  ];
}

/** odin-voice: a ring of speech, the waveform wrapped into a circle, rippling outwards. */
function voice(rand: () => number): OrbLayer[] {
  const wave = (count: number, base: number, amp: number, freq: number): string => {
    const bursts = sample(4, () => [rand() * TAU, 0.35 + rand() * 0.5] as const);
    let d = "";
    for (let i = 0; i < count; i += 1) {
      const phase = (i / count) * Math.PI * 1.6;
      const gain = 0.35 + (0.65 * (i + 1)) / count;
      d += curvePath(
        sample(181, (u): Pt => {
          const a = u * TAU;
          let env = 0.14;
          for (const [at, w] of bursts) {
            const gap = Math.atan2(Math.sin(a - at), Math.cos(a - at));
            env += Math.exp(-((gap / w) ** 2));
          }
          return polar(base + amp * gain * Math.min(env, 1) * Math.sin(a * freq + phase), a);
        })
      );
    }
    return d;
  };
  let bars = "";
  for (let i = 0; i < 56; i += 1) {
    const a = (i / 56) * TAU;
    const h = 5 + rand() ** 2 * 28;
    const [x0, y0] = polar(54, a);
    const [x1, y1] = polar(54 + h, a);
    bars += `M${r1(C + x0)} ${r1(C + y0)}L${r1(C + x1)} ${r1(C + y1)}`;
  }
  const echo = (offset: number): OrbLayer => ({
    paths: [{ d: arc(192, 0, TAU, 41), tone: 1, width: 1.6, alpha: 0.75 }],
    motion: "echo",
    period: 3.6,
    offset,
    loose: [-0.2, 0],
  });

  return [
    echo(0),
    echo(1.2),
    echo(2.4),
    {
      paths: [{ d: wave(5, 128, 58, 19), tone: 0, width: 1.5, alpha: 0.85, glow: true }],
      motion: "spin",
      period: 20,
      loose: [0.18, -150],
    },
    {
      paths: [{ d: wave(3, 127, 40, 27), tone: 1, width: 1.1, alpha: 0.85 }],
      motion: "spin",
      period: -14,
      loose: [0.32, 170],
    },
    {
      paths: [
        { d: wave(1, 126, 50, 13), tone: 2, width: 2, alpha: 1, glow: true },
        { d: bars, tone: 3, width: 4, alpha: 0.95 },
      ],
      motion: "talk",
      period: 2.6,
      loose: [-0.3, 90],
    },
    {
      paths: [
        { d: arc(40), tone: 0, width: 2.5, alpha: 0.9, glow: true },
        { d: disc(0, 0, 13), tone: 2, width: 0, alpha: 1, fill: true },
        { d: disc(0, 0, 25), tone: 0, width: 0, alpha: 0.35, fill: true },
      ],
      motion: "talk",
      period: 1.9,
      loose: [-0.5, 0],
    },
  ];
}

/**
 * KipuBankV3: an Ethereum vault. A woven octahedron turning inside a combination dial, two tokens
 * swapping on crossed orbits.
 */
function vault(rand: () => number): OrbLayer[] {
  const top: Pt = [0, -124];
  const bottom: Pt = [0, 124];
  const left: Pt = [-86, 0];
  const right: Pt = [86, 0];
  const front: Pt = [0, 38];
  const rear: Pt = [0, -38];
  const edge = (a: Pt, b: Pt): string => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    let d = "";
    for (const side of [-1, 0, 1]) {
      const sag = side * (4 + rand() * 6);
      d += curvePath(
        sample(9, (u): Pt => {
          const off = Math.sin(u * Math.PI) * sag;
          return [a[0] + (b[0] - a[0]) * u + nx * off, a[1] + (b[1] - a[1]) * u + ny * off];
        })
      );
    }
    return d;
  };
  const near = [top, bottom, front].flatMap((p) =>
    p === front ? [edge(left, front), edge(front, right)] : [edge(p, front)]
  );
  const rim = [edge(top, left), edge(top, right), edge(bottom, left), edge(bottom, right)];
  const far = [edge(left, rear), edge(rear, right), edge(top, rear), edge(bottom, rear)];

  const corner = ([x, y]: Pt): string => `${r1(C + x)} ${r1(C + y)}`;
  const faces = `M${[top, right, bottom, left].map(corner).join("L")}Z`;

  let ticks = "";
  let majors = "";
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * TAU;
    const major = i % 9 === 0;
    const [x0, y0] = polar(major ? 141 : 150, a);
    const [x1, y1] = polar(163, a);
    const line = `M${r1(C + x0)} ${r1(C + y0)}L${r1(C + x1)} ${r1(C + y1)}`;
    if (major) majors += line;
    else ticks += line;
  }
  const token = (k: 0 | 1): OrbLayer => {
    const [x, y] = polar(176, k * Math.PI);
    return {
      paths: [
        { d: arc(176, 0, TAU, 41), tone: k === 0 ? 0 : 3, width: 1.2, alpha: 0.6 },
        {
          d: arc(176, k * Math.PI - 1.5, k * Math.PI, 17),
          tone: 1,
          width: 2.6,
          alpha: 0.9,
          glow: true,
        },
        { d: disc(x, y, 12), tone: k === 0 ? 2 : 1, width: 0, alpha: 1, fill: true },
        { d: arc(18, 0, TAU, 17, x, y), tone: 0, width: 2, alpha: 0.9 },
      ],
      motion: "spin",
      period: k === 0 ? 7 : -7,
      tilt: [68, k === 0 ? 34 : -34],
      loose: [0.14, k === 0 ? -90 : 90],
    };
  };

  return [
    {
      paths: [
        { d: ticks, tone: 3, width: 1.6, alpha: 0.9 },
        { d: majors, tone: 2, width: 2.4, alpha: 0.9 },
        { d: arc(169, 0, TAU, 41), tone: 0, width: 1.2, alpha: 0.8 },
      ],
      motion: "tick",
      period: 14,
      loose: [0.18, -160],
    },
    {
      paths: [
        { d: arc(132, 0, TAU, 41), tone: 1, width: 1, alpha: 0.45 },
        { d: arc(132, 0.2, 1.5, 13) + arc(132, 3.4, 4.7, 13), tone: 0, width: 4, alpha: 0.75 },
      ],
      motion: "tick",
      period: -9,
      loose: [0.36, 200],
    },
    {
      paths: [
        { d: faces, tone: 0, width: 0, alpha: 0.2, fill: true },
        { d: rim.join(""), tone: 0, width: 3, alpha: 1, glow: true },
        { d: near.join(""), tone: 1, width: 2.3, alpha: 1, glow: true },
        {
          d: disc(top[0], top[1], 5) + disc(bottom[0], bottom[1], 5),
          tone: 2,
          width: 0,
          alpha: 1,
          fill: true,
        },
      ],
      motion: "flip",
      period: 12,
      loose: [0.5, 0],
    },
    {
      paths: [
        { d: rim.join(""), tone: 0, width: 2.4, alpha: 0.9, glow: true },
        { d: far.join(""), tone: 3, width: 1.4, alpha: 0.8 },
      ],
      motion: "flip",
      period: 12,
      offset: 3,
      loose: [0.5, 0],
    },
    {
      paths: [
        { d: disc(0, 0, 13), tone: 2, width: 0, alpha: 1, fill: true },
        { d: disc(0, 0, 26), tone: 0, width: 0, alpha: 0.35, fill: true },
      ],
      motion: "talk",
      period: 4,
      loose: [-0.5, 0],
    },
    token(0),
    token(1),
  ];
}

function sphere(rand: () => number): OrbLayer[] {
  const outer = ball(rand, 160, 18);
  const inner = ball(rand, 76, 9);
  return [
    {
      paths: [
        { d: outer.back, tone: 3, width: 1.1, alpha: 0.45 },
        { d: outer.front, tone: 0, width: 1.5, alpha: 0.9, glow: true },
      ],
      motion: "spin",
      period: 40,
      loose: [0.22, -110],
    },
    {
      paths: [
        { d: inner.back + inner.front, tone: 1, width: 1.1, alpha: 0.8 },
        { d: disc(0, 0, 11), tone: 2, width: 0, alpha: 1, fill: true },
      ],
      motion: "spin",
      period: -24,
      loose: [0.6, 140],
    },
  ];
}

/**
 * Each layer is its own compositor texture, blended every frame it is on screen, so its box is only
 * as large as what it paints. Reads the commands this file writes: absolute `M C L`, and the two
 * relative arcs of a disc. Control points make it err on the large side.
 */
export function layerReach(paths: readonly OrbPath[]): number {
  let reach = 0;
  const see = (x: number, y: number, pad: number): void => {
    reach = Math.max(reach, Math.abs(x - C) + pad, Math.abs(y - C) + pad);
  };
  for (const path of paths) {
    // Half the widest stroke: the glow pass is five times the strand.
    const pad = path.fill ? 0 : (path.width * (path.glow ? 5 : 1)) / 2;
    let x = 0;
    let y = 0;
    for (const [, command, body] of path.d.matchAll(/([MCLa])([^MCLaZ]*)/g)) {
      const n = body.trim().split(/\s+/).map(Number);
      if (command === "a") {
        const [r, , , , , dx] = n;
        see(x + dx / 2, y, r + pad);
        x += dx;
        continue;
      }
      for (let i = 0; i < n.length; i += 2) {
        x = n[i];
        y = n[i + 1];
        see(x, y, pad);
      }
    }
  }
  // Room for antialiasing.
  return Math.ceil(reach) + 2;
}

const MOTIFS: Readonly<Record<OrbMotif, (rand: () => number) => OrbLayer[]>> = {
  lens,
  agents,
  voice,
  vault,
  sphere,
};

const BY_SLUG: Readonly<Record<string, OrbMotif>> = {
  hemogram: "lens",
  pantheon: "agents",
  "odin-voice": "voice",
  "kipubank-v3": "vault",
};

export function coverFor(slug: string): OrbArt {
  const motif = BY_SLUG[slug] ?? "sphere";
  const layers = MOTIFS[motif](rng(hashSlug(slug)));
  return { motif, layers: layers.map((layer) => ({ ...layer, reach: layerReach(layer.paths) })) };
}
