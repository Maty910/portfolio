import { describe, expect, it } from "vite-plus/test";
import { COVER_H, COVER_VARIANTS, COVER_W, coverFor, curvePath, hashSlug, rng } from "./cover";

const COVERLESS = ["hemogram", "pantheon", "odin-voice", "kipubank-v3"] as const;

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
  it("is deterministic: same slug, same drawing", () => {
    expect(coverFor("hemogram")).toEqual(coverFor("hemogram"));
  });

  it("gives every cover-less project its own composition", () => {
    const variants = COVERLESS.map((slug) => coverFor(slug).variant);
    expect(new Set(variants).size).toBe(COVERLESS.length);
    const paths = new Set(COVERLESS.map((slug) => coverFor(slug).strands[0].d));
    expect(paths.size).toBe(COVERLESS.length);
  });

  it("never draws an empty box: every composition has strands, valid paths, one hot filament", () => {
    for (const slug of [...COVERLESS, "a", "b", "c", "d", "e", "f", "g", "h"]) {
      const art = coverFor(slug);
      expect(COVER_VARIANTS).toContain(art.variant);
      expect(art.strands.length).toBeGreaterThanOrEqual(7);
      expect(art.strands.filter((s) => s.tone === 2)).toHaveLength(1);
      for (const s of art.strands) {
        expect(s.d).toMatch(/^M-?[\d.]+ -?[\d.]+(C(-?[\d.]+ ){5}-?[\d.]+)+$/);
        expect(s.delay).toBeGreaterThanOrEqual(0);
        expect(s.delay).toBeLessThan(1);
      }
    }
  });

  it("keeps the drawing inside the box (with a little slack for bends)", () => {
    for (const slug of COVERLESS) {
      for (const s of coverFor(slug).strands) {
        const nums = (s.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
        for (let i = 0; i < nums.length; i += 2) {
          expect(nums[i]).toBeGreaterThan(-60);
          expect(nums[i]).toBeLessThan(COVER_W + 60);
          expect(nums[i + 1]).toBeGreaterThan(-60);
          expect(nums[i + 1]).toBeLessThan(COVER_H + 60);
        }
      }
    }
  });

  it("covers every variant across a handful of slugs", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i += 1) seen.add(coverFor(`slug-${i}`).variant);
    expect(seen.size).toBe(COVER_VARIANTS.length);
  });
});

describe("curvePath", () => {
  it("starts at the first sample and ends at the last", () => {
    const d = curvePath((u) => [u * 100, u * 50], 5);
    expect(d.startsWith("M0 0")).toBe(true);
    expect(d.endsWith("100 50")).toBe(true);
  });
});
