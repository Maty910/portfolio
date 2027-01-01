/**
 * Software rasteriser for the Canvas 2D fallback. Pure: pixels in, pixels out, no DOM.
 *
 * Why not `ctx.stroke()`: without a GPU, Skia blends a path one short span per scanline, so long
 * VERTICAL threads (the Projects spool: a rail plus loops) cost ~20 ms per draw, against ~3 ms for
 * the horizontal ones. Writing the pixels here costs about the same in every direction.
 *
 * The picture matches additive strokes: threads of one `begin()` group form a union (overlaps do
 * not accumulate) and groups add up, like `stroke()` with the "lighter" blend. That works in a
 * single pass because a thread's ink only falls with the distance to its centre, so the union of
 * strokes is the MAX of their inks: a pixel is topped up whenever the same group brings more.
 */

export type Rgb = readonly [number, number, number];

export interface StrokeStyle {
  readonly color: Rgb;
  /** Opacity of the thin bright line and its width in css px. */
  readonly core: number;
  readonly coreWidth: number;
  /** Opacity of the wide soft line under it (0 = none) and its width in css px. */
  readonly halo: number;
  readonly haloWidth: number;
}

/** Distances are looked up in steps of 1/32 px. */
const STEPS_PER_PX = 32;
const MAX_GROUPS = 255;

/** How much of a pixel whose centre is `d` px away a stroke of `width` px covers (0..1). */
export const coverage = (d: number, width: number): number =>
  Math.min(1, width, Math.max(0, width / 2 + 0.5 - d));

export class ThreadRaster {
  /** RGBA, ready for `new ImageData(pixels, width, height)`. */
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
  private readonly words: Uint32Array;
  private readonly background: number;
  /** Per pixel: the last group that inked it (high byte) and how much (low byte). */
  private readonly ink: Uint16Array;
  private group = 0;
  private reach = 0;
  private inkAt = new Uint8Array(0);
  private readonly red = new Uint8Array(256);
  private readonly green = new Uint8Array(256);
  private readonly blue = new Uint8Array(256);

  readonly width: number;
  readonly height: number;
  /** Device pixels per css px: coordinates and widths are given in css px. */
  private readonly scale: number;

  constructor(width: number, height: number, scale: number, background: Rgb) {
    this.width = width;
    this.height = height;
    this.scale = scale;
    this.pixels = new Uint8ClampedArray(width * height * 4);
    this.words = new Uint32Array(this.pixels.buffer);
    this.ink = new Uint16Array(width * height);
    // Packed through a byte view so it is right on any endianness.
    this.background = new Uint32Array(new Uint8Array([...background, 255]).buffer)[0];
    this.clear();
  }

  clear(): void {
    this.words.fill(this.background);
    this.ink.fill(0);
    this.group = 0;
  }

  /** Starts a group: the segments that follow share this style and never accumulate. */
  begin(style: StrokeStyle): void {
    if (this.group === MAX_GROUPS) {
      this.ink.fill(0);
      this.group = 0;
    }
    this.group += 1;
    const coreWidth = style.coreWidth * this.scale;
    const haloWidth = style.haloWidth * this.scale;
    this.reach = Math.max(coreWidth, style.halo > 0 ? haloWidth : 0) / 2 + 0.5;

    const peak = Math.max(style.core + style.halo, 1e-6);
    this.inkAt = new Uint8Array(Math.ceil(this.reach * STEPS_PER_PX) + 2);
    for (let i = 0; i < this.inkAt.length; i += 1) {
      const d = i / STEPS_PER_PX;
      const alpha = style.core * coverage(d, coreWidth) + style.halo * coverage(d, haloWidth);
      this.inkAt[i] = Math.round((alpha / peak) * 255);
    }
    for (let v = 0; v < 256; v += 1) {
      const alpha = Math.min(1, (v / 255) * peak);
      this.red[v] = Math.round(style.color[0] * alpha);
      this.green[v] = Math.round(style.color[1] * alpha);
      this.blue[v] = Math.round(style.color[2] * alpha);
    }
  }

  /** Inks one round-capped segment; consecutive segments therefore join round. */
  segment(ax: number, ay: number, bx: number, by: number): void {
    const { width, height, scale, reach, pixels, ink, inkAt, red, green, blue } = this;
    // Pixel centres sit at +0.5.
    const x0 = ax * scale - 0.5;
    const y0 = ay * scale - 0.5;
    const dx = (bx - ax) * scale;
    const dy = (by - ay) * scale;
    const length = Math.hypot(dx, dy);
    const ux = length > 0 ? dx / length : 1;
    const uy = length > 0 ? dy / length : 0;
    const tag = this.group << 8;

    const left = Math.min(x0, x0 + dx) - reach;
    const right = Math.max(x0, x0 + dx) + reach;
    const top = Math.max(0, Math.ceil(Math.min(y0, y0 + dy) - reach));
    const bottom = Math.min(height - 1, Math.floor(Math.max(y0, y0 + dy) + reach));
    if (right < 0 || left > width - 1) return;
    // Half the horizontal slice of the (infinite) stroke; flat segments are bounded by their box.
    const half = reach / Math.max(Math.abs(uy), 1e-6);

    for (let y = top; y <= bottom; y += 1) {
      const ry = y - y0;
      const centre = x0 + (ry * ux) / (Math.abs(uy) < 1e-6 ? 1e-6 : uy);
      const from = Math.max(0, Math.ceil(Math.max(left, centre - half)));
      const to = Math.min(width - 1, Math.floor(Math.min(right, centre + half)));
      const row = y * width;
      for (let x = from; x <= to; x += 1) {
        const rx = x - x0;
        const along = rx * ux + ry * uy;
        let d: number;
        if (along < 0) d = Math.sqrt(rx * rx + ry * ry);
        else if (along > length) d = Math.sqrt((rx - dx) ** 2 + (ry - dy) ** 2);
        else d = Math.abs(rx * uy - ry * ux);
        if (d >= reach) continue;

        const value = inkAt[(d * STEPS_PER_PX + 0.5) | 0];
        const at = row + x;
        const held = ink[at];
        const before = held >> 8 === this.group ? held & 255 : 0;
        if (value <= before) continue;
        ink[at] = tag | value;
        const p = at * 4;
        pixels[p] += red[value] - red[before];
        pixels[p + 1] += green[value] - green[before];
        pixels[p + 2] += blue[value] - blue[before];
      }
    }
  }
}
