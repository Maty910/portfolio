import { describe, expect, it } from "vite-plus/test";
import { coverage, ThreadRaster, type Rgb, type StrokeStyle } from "./threadRaster";

const BG: Rgb = [8, 6, 14];
const style = (color: Rgb, over: Partial<StrokeStyle> = {}): StrokeStyle => ({
  color,
  core: 0.5,
  coreWidth: 1,
  halo: 0,
  haloWidth: 0,
  ...over,
});
const at = (r: ThreadRaster, x: number, y: number): number[] => [
  ...r.pixels.slice((y * r.width + x) * 4, (y * r.width + x) * 4 + 4),
];

describe("coverage", () => {
  it("is full at the centre, falls with the distance and never exceeds the stroke width", () => {
    expect(coverage(0, 5)).toBe(1);
    expect(coverage(2.5, 5)).toBeCloseTo(0.5);
    expect(coverage(3, 5)).toBe(0);
    expect(coverage(0, 0.4)).toBeCloseTo(0.4);
  });
});

describe("ThreadRaster", () => {
  it("starts as the opaque background and returns to it on clear", () => {
    const r = new ThreadRaster(16, 16, 1, BG);
    expect(at(r, 3, 3)).toEqual([8, 6, 14, 255]);
    r.begin(style([100, 100, 100]));
    r.segment(0, 3.5, 16, 3.5);
    expect(at(r, 3, 3)).toEqual([58, 56, 64, 255]);
    r.clear();
    expect(at(r, 3, 3)).toEqual([8, 6, 14, 255]);
  });

  it("draws the same picture vertically and horizontally", () => {
    const look = style([120, 60, 240], { halo: 0.1, haloWidth: 5, coreWidth: 1.1 });
    const a = new ThreadRaster(20, 20, 1, BG);
    a.begin(look);
    a.segment(4.3, 9.2, 15, 11.7);
    const b = new ThreadRaster(20, 20, 1, BG);
    b.begin(look);
    b.segment(9.2, 4.3, 11.7, 15);
    for (let y = 0; y < 20; y += 1) {
      for (let x = 0; x < 20; x += 1) expect(at(a, x, y)).toEqual(at(b, y, x));
    }
  });

  it("unions overlaps inside a group and adds groups up", () => {
    const r = new ThreadRaster(16, 16, 1, BG);
    r.begin(style([100, 100, 100]));
    r.segment(0, 8.5, 16, 8.5);
    r.segment(8.5, 0, 8.5, 16);
    expect(at(r, 8, 8)).toEqual(at(r, 2, 8));
    r.begin(style([100, 0, 0]));
    r.segment(8.5, 0, 8.5, 16);
    expect(at(r, 8, 8)).toEqual([108, 56, 64, 255]);
  });

  it("saturates instead of wrapping around", () => {
    const r = new ThreadRaster(8, 8, 1, BG);
    for (let i = 0; i < 300; i += 1) {
      r.begin(style([255, 255, 255]));
      r.segment(0, 4.5, 8, 4.5);
    }
    expect(at(r, 4, 4)).toEqual([255, 255, 255, 255]);
  });

  it("clips segments that leave the canvas and ignores the ones outside", () => {
    const r = new ThreadRaster(8, 8, 1, BG);
    const clean = r.pixels.slice();
    r.begin(style([200, 200, 200]));
    r.segment(-50, -50, -20, 90);
    r.segment(40, 2, 90, 2);
    expect(r.pixels).toEqual(clean);
    r.segment(4.5, -500, 4.5, 500);
    for (let y = 0; y < 8; y += 1) {
      expect(at(r, 4, y)).toEqual([108, 106, 114, 255]);
      expect(at(r, 2, y)).toEqual([8, 6, 14, 255]);
    }
  });

  it("scales coordinates and widths with the device pixel ratio", () => {
    const r = new ThreadRaster(8, 8, 0.5, BG);
    r.begin(style([200, 200, 200], { coreWidth: 2 }));
    r.segment(0, 9, 16, 9);
    expect(at(r, 4, 4)).toEqual([108, 106, 114, 255]);
    expect(at(r, 4, 3)).toEqual([8, 6, 14, 255]);
  });
});
