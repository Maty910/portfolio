import { lerp } from "../math";
import { MAX_LANES, POINTS, type Highlight, type Skeleton } from "../threads/skeleton";

/** Layout texture is POINTS wide and 2 * MAX_LANES tall, RGBA32F. */
export const LAYOUT_TEX_WIDTH = POINTS;
export const LAYOUT_TEX_HEIGHT = MAX_LANES * 2;

export function createLayoutBuffer(): Float32Array {
  return new Float32Array(LAYOUT_TEX_WIDTH * LAYOUT_TEX_HEIGHT * 4);
}

/** Writes skeleton lanes into layout slot 0 (A) or 1 (B). Unused lanes are zeroed. */
export function packSkeleton(
  skeleton: Skeleton,
  slot: 0 | 1,
  texels: Float32Array,
  meta: Float32Array
): void {
  const lanes = Math.min(skeleton.lanes.length, MAX_LANES);
  for (let r = 0; r < MAX_LANES; r += 1) {
    const row = slot * MAX_LANES + r;
    const metaAt = row * 4;
    if (r >= lanes) {
      // slotStart > any slot: never selected.
      meta[metaAt] = 2;
      meta[metaAt + 1] = 3;
      meta[metaAt + 2] = 0;
      meta[metaAt + 3] = 0;
      texels.fill(0, row * LAYOUT_TEX_WIDTH * 4, (row + 1) * LAYOUT_TEX_WIDTH * 4);
      continue;
    }
    const lane = skeleton.lanes[r];
    meta[metaAt] = lane.slotStart;
    meta[metaAt + 1] = lane.slotEnd;
    // z = tone (-1: default per-thread violet/indigo mix), w = opacity.
    meta[metaAt + 2] = lane.tone === undefined ? -1 : Math.min(Math.max(lane.tone, 0), 1);
    meta[metaAt + 3] = Math.min(Math.max(lane.opacity ?? 1, 0), 1);
    for (let i = 0; i < POINTS; i += 1) {
      const knot = lane.knots[i];
      const at = (row * LAYOUT_TEX_WIDTH + i) * 4;
      texels[at] = knot.x;
      texels[at + 1] = knot.y;
      texels[at + 2] = knot.hw;
      texels[at + 3] = knot.glow;
    }
  }
}

/** Blends the two highlights of A and B into the single pair the fragment shader reads. */
export function blendHighlight(a: Highlight, b: Highlight, m: number): Highlight {
  // Position follows whichever side actually has strength, so a fading band does not slide.
  const wa = a.strength * (1 - m);
  const wb = b.strength * m;
  const total = wa + wb;
  const x = total > 1e-4 ? (a.x * wa + b.x * wb) / total : b.x;
  const hw = total > 1e-4 ? (a.hw * wa + b.hw * wb) / total : b.hw;
  const hue = total > 1e-4 ? (a.hue * wa + b.hue * wb) / total : b.hue;
  const axis = wa > wb ? a.axis : b.axis;
  return { x, hw, axis, strength: lerp(a.strength, b.strength, m), hue };
}
