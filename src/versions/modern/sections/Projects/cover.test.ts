import { describe, expect, it } from "vite-plus/test";
import { getContent } from "../../../../content";
import {
  coverFor,
  curvePath,
  hashSlug,
  layerReach,
  ORB_RADIUS,
  ORB_SIZE,
  rng,
  type OrbArt,
  type OrbPath,
} from "./cover";

const COVERLESS = getContent("en")
  .projects.filter((p) => p.images.length === 0)
  .map((p) => p.slug);

const paths = (art: OrbArt): readonly OrbPath[] => art.layers.flatMap((l) => l.paths);

/** Every point and control point of the absolute path commands (beads use relative arcs). */
function points(d: string): ReadonlyArray<readonly [number, number]> {
  const out: Array<readonly [number, number]> = [];
  for (const [, command, body] of d.matchAll(/([MLCa])([^MLCaZ]*)/g)) {
    const n = body.trim().split(/\s+/).map(Number);
    if (command === "a") continue;
    for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]);
  }
  return out;
}

describe("rng / hash", () => {
  it("is deterministic and stays in [0, 1)", () => {
    const a = rng(hashSlug("hemogram"));
    const b = rng(hashSlug("hemogram"));
    for (let i = 0; i < 50; i += 1) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("different slugs hash differently", () => {
    expect(hashSlug("hemogram")).not.toBe(hashSlug("pantheon"));
  });
});

describe("coverFor", () => {
  it("is deterministic: same slug, same orb", () => {
    for (const slug of [...COVERLESS, "something-else"]) {
      expect(coverFor(slug)).toEqual(coverFor(slug));
    }
  });

  it("gives every cover-less project its own motif", () => {
    const motifs = COVERLESS.map((slug) => coverFor(slug).motif);
    expect(motifs).not.toContain("sphere");
    expect(new Set(motifs).size).toBe(COVERLESS.length);
    expect(coverFor("something-else").motif).toBe("sphere");
  });

  it("stays light: few layers, few paths, and it moves", () => {
    for (const slug of [...COVERLESS, "something-else"]) {
      const art = coverFor(slug);
      expect(art.layers.length).toBeGreaterThanOrEqual(2);
      expect(art.layers.length).toBeLessThanOrEqual(8);
      expect(paths(art).length).toBeLessThanOrEqual(24);
      expect(art.layers.some((l) => l.motion !== "none")).toBe(true);
    }
  });

  it("keeps every strand inside the circle it spins in", () => {
    const centre = ORB_SIZE / 2;
    for (const slug of [...COVERLESS, "something-else"]) {
      for (const path of paths(coverFor(slug))) {
        expect(path.d.length).toBeGreaterThan(0);
        expect(path.d).not.toMatch(/NaN|Infinity|undefined/);
        for (const [x, y] of points(path.d)) {
          expect(Math.hypot(x - centre, y - centre)).toBeLessThanOrEqual(ORB_RADIUS + 1);
        }
      }
    }
  });
});

describe("layerReach", () => {
  const strand = { tone: 0, width: 2, alpha: 1 } as const;

  it("covers the glow stroke and both arcs of a disc", () => {
    expect(layerReach([{ ...strand, d: "M200 200L250 190" }])).toBe(53);
    expect(layerReach([{ ...strand, glow: true, d: "M200 200L250 190" }])).toBe(57);
    const disc = "M280 200a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z";
    expect(layerReach([{ ...strand, fill: true, d: disc }])).toBe(102);
  });

  it("boxes every layer around its own paint, never short of it", () => {
    for (const slug of [...COVERLESS, "something-else"]) {
      for (const layer of coverFor(slug).layers) {
        for (const path of layer.paths) {
          for (const [x, y] of points(path.d)) {
            const out = Math.max(Math.abs(x - ORB_SIZE / 2), Math.abs(y - ORB_SIZE / 2));
            expect(layer.reach).toBeGreaterThan(out);
          }
        }
      }
    }
  });
});

describe("curvePath", () => {
  it("starts at the first sample and ends at the last, around the centre of the box", () => {
    const d = curvePath([
      [0, 0],
      [50, 25],
      [100, 50],
    ]);
    expect(d.startsWith("M200 200")).toBe(true);
    expect(d.endsWith("300 250")).toBe(true);
  });
});
