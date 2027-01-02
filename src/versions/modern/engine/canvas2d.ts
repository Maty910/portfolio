import type { EngineCore, FrameInfo } from "./core";
import { hash01, lerp } from "./math";
import {
  evalLane,
  evalThread,
  laneForSlot,
  layoutRevision,
  makeLanePoint,
  morphAmount,
  TONES,
  toneRgb,
  type Skeleton,
  type ThreadPoint,
} from "./threads/skeleton";
import { StringField, type Finger, type FingerGeometry } from "./threads/spring";
import { ThreadRaster, type Rgb } from "./threadRaster";

/**
 * No-WebGL2 fallback: the same layouts drawn with Canvas 2D. Deliberately cheap:
 * - redraws only when the scene actually changed, and at most ~30 times per second;
 * - no per-thread filters: the glow is a wider, low-alpha stroke under the thread;
 * - threads are written straight into a pixel buffer (see threadRaster.ts): `ctx.stroke()` is
 *   several times slower for vertical threads when there is no GPU;
 * - fewer threads on small / low-core devices, and a DPR capped at 1.
 * There is no per-frame DOM work at all: one opaque canvas, drawn imperatively.
 *
 * Pluck: the same wave-equation strings as the WebGL path (threads/spring.ts), one string per
 * thread with a node per drawn vertex. It only runs while a pointer is down/over a layout that
 * allows it, or while strings still ring; the plucked strings are re-stroked in cream.
 */

export interface Canvas2dHandle {
  destroy(): void;
}

const MIN_INTERVAL = 1000 / 30;
const STEPS = 44;
const NODES = STEPS + 1;
/**
 * Segments per stroke of a lane with `detail` (the hero): its long spiral arms show corners and its
 * glow steps read as blocks at `STEPS`.
 */
const DETAIL_STEPS = STEPS * 2;
/** Segments per stroke of a `Lane.smooth` lane; also the stride of the point buffers. */
const SMOOTH_STEPS = STEPS * 4;
const STRIDE = SMOOTH_STEPS + 1;
/** Upper bound of `Lane.detail`. */
const MAX_DETAIL = 3;
/** Knot glow is quantised to these levels (only for lanes that set `detail`). */
const GLOW_LEVELS = [0.24, 0.36, 0.5, 0.65, 0.8, 0.95, 1.1, 1.3, 1.5] as const;
const PLAIN_GLOW = 6;
/** Px left between two strokes of different glow levels. */
const JOINT_GAP = 1.6;

/** The nearest level: halfway between two of them is where one hands over to the next. */
const glowLevel = (glow: number): number => {
  let level = 0;
  while (
    level < GLOW_LEVELS.length - 1 &&
    glow >= (GLOW_LEVELS[level] + GLOW_LEVELS[level + 1]) / 2
  ) {
    level += 1;
  }
  return level;
};

/** Below this energy the strings are at rest and the simulation sleeps (matches the GL path). */
const SIM_SLEEP_ENERGY = 4;
/** Tone is quantised to this many steps so threads can share strokes. */
const TONE_BUCKETS = 24;
/** Cream: a string under tension reads as heat. */
const PLUCK_RGB: Rgb = [252, 249, 232];
const BG = "oklch(0.13 0.02 290)";

/** The page background as the browser itself converts it, so canvas and page match exactly. */
function backgroundRgb(): Rgb {
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!ctx) return [7, 6, 13];
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

export function threadsForDevice(mobile: boolean, cores: number): number {
  if (mobile || cores <= 4) return 16;
  return 28;
}

export function mountCanvas2d(core: EngineCore, canvas: HTMLCanvasElement): Canvas2dHandle | null {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;

  const mobile = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760;
  const count = threadsForDevice(mobile, navigator.hardwareConcurrency || 4);
  const dprCap = 1;
  const jitter = Array.from({ length: count }, (_, i) => hash01(((i + 0.5) / count) * 311.7));

  const sim = new StringField({ strings: count, nodes: NODES });
  const restX = new Float32Array(count * NODES);
  const restY = new Float32Array(count * NODES);
  const finger: { -readonly [K in keyof Finger]: Finger[K] } = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    active: false,
  };
  const geometry: FingerGeometry = {
    restX: (i, j) => restX[i * NODES + j],
    restY: (i, j) => restY[i * NODES + j],
    radius: 90,
  };
  let simAwake = false;
  let pluckAmount = 0;

  let key = "";
  let drawnAt = 0;
  let w = 0;
  let h = 0;
  let dpr = 0;
  const background = backgroundRgb();
  let raster: ThreadRaster | null = null;
  let image: ImageData | null = null;
  const batches = new Map<number, number[]>();
  const threadOpacity = new Float32Array(count);
  let sa: Skeleton | null = null;
  let sb: Skeleton | null = null;
  const pa: ThreadPoint = { x: 0, y: 0 };
  const pb: ThreadPoint = { x: 0, y: 0 };
  // Points of one batch, traced once and stroked once per glow level.
  const pointX = new Float32Array(count * MAX_DETAIL * STRIDE);
  const pointY = new Float32Array(count * MAX_DETAIL * STRIDE);
  const pointGlow = new Uint8Array(count * MAX_DETAIL * STRIDE);
  const pointSteps = new Uint8Array(count * MAX_DETAIL);
  const lanePoint = makeLanePoint();

  const resize = (vw: number, vh: number): void => {
    const nextDpr = Math.min(window.devicePixelRatio || 1, dprCap);
    if (vw === w && vh === h && nextDpr === dpr) return;
    w = vw;
    h = vh;
    dpr = nextDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    raster = new ThreadRaster(canvas.width, canvas.height, dpr, background);
    image = new ImageData(raster.pixels, raster.width, raster.height);
    key = "";
  };

  /**
   * Writes the polyline of one stroke of thread `i` into slot `k` of the point buffers. `offset` moves
   * the stroke inside the thread's own slot, which is how `Lane.detail` thickens a lane.
   */
  const trace = (a: Skeleton, b: Skeleton, blend: number, i: number, offset: number, k: number) => {
    const slot = (i + 0.5 + offset) / count;
    const la = laneForSlot(a, slot);
    const lb = laneForSlot(b, slot);
    const steps =
      la.smooth || lb.smooth ? SMOOTH_STEPS : la.detail || lb.detail ? DETAIL_STEPS : STEPS;
    const at = k * STRIDE;
    pointSteps[k] = steps;
    for (let s = 0; s <= steps; s += 1) {
      const u = s / steps;
      const m = blend > 0 ? morphAmount(blend, u, jitter[i]) : 0;
      evalThread(a, slot, u, pa);
      if (blend > 0) {
        evalThread(b, slot, u, pb);
        pa.x = lerp(pa.x, pb.x, m);
        pa.y = lerp(pa.y, pb.y, m);
      }
      if (simAwake) {
        const node = u * STEPS;
        const j = Math.min(Math.floor(node), STEPS - 1);
        const row = i * NODES + j;
        pa.y += lerp(sim.y[row], sim.y[row + 1], node - j) * pluckAmount;
      }
      pointX[at + s] = pa.x;
      pointY[at + s] = pa.y;
      const ga = la.detail ? evalLane(la, u, lanePoint).glow : 1;
      const gb = lb.detail ? evalLane(lb, u, lanePoint).glow : 1;
      pointGlow[at + s] = la.detail || lb.detail ? glowLevel(lerp(ga, gb, m)) : PLAIN_GLOW;
    }
  };

  /** Strokes the segments of the traced polylines that sit at glow `level` (-1 = all of them). */
  const ink = (out: ThreadRaster, strokes: number, level: number): void => {
    for (let k = 0; k < strokes; k += 1) {
      const at = k * STRIDE;
      for (let s = 1; s <= pointSteps[k]; s += 1) {
        const p = at + s;
        if (level >= 0 && pointGlow[p] !== level) continue;
        let x = pointX[p - 1];
        let y = pointY[p - 1];
        // Two glow levels add up where they meet: pull back the cap so the joint does not glint.
        if (level >= 0 && s > 1 && pointGlow[p - 1] !== level) {
          const dx = pointX[p] - x;
          const dy = pointY[p] - y;
          const k = Math.min(0.5, JOINT_GAP / (Math.hypot(dx, dy) || 1));
          x += dx * k;
          y += dy * k;
        }
        out.segment(x, y, pointX[p], pointY[p]);
      }
    }
  };

  const draw = (f: FrameInfo): void => {
    if (!raster || !image || raster.width === 0 || raster.height === 0) return;
    const out = raster;
    const { scene, sections, viewport } = f;
    const a = sections[scene.from];
    const b = sections[scene.to];
    const skA = a.layout(scene.tFrom, viewport);
    const skB = scene.from === scene.to ? skA : b.layout(scene.tTo, viewport);
    sa = skA;
    sb = skB;
    const intensity = lerp(skA.fx.intensity, skB.fx.intensity, scene.blend);

    out.clear();

    // Per-thread look: lane tone / opacity (blended like the GL path), default = violet/indigo.
    batches.forEach((list) => {
      list.length = 0;
    });
    for (let i = 0; i < count; i += 1) {
      const slot = (i + 0.5) / count;
      const base = i % 2 === 0 ? TONES.violet : TONES.indigo;
      const la = laneForSlot(skA, slot);
      const lb = skA === skB ? la : laneForSlot(skB, slot);
      const tone = lerp(la.tone ?? base, lb.tone ?? base, scene.blend);
      const opacity = lerp(la.opacity ?? 1, lb.opacity ?? 1, scene.blend);
      threadOpacity[i] = opacity;
      if (opacity < 0.004) continue; // a hidden lane draws nothing
      const detail = Math.min(MAX_DETAIL, (scene.blend < 0.5 ? la : lb).detail ?? 1);
      const bucket = (Math.round(tone * TONE_BUCKETS) * 16 + Math.round(opacity * 8)) * 4 + detail;
      let list = batches.get(bucket);
      if (!list) {
        list = [];
        batches.set(bucket, list);
      }
      list.push(i);
    }

    // Batched by (tone, opacity): overlaps inside a batch do not accumulate, batches add up.
    batches.forEach((list, bucket) => {
      if (list.length === 0) return;
      const detail = bucket % 4;
      const look = Math.floor(bucket / 4);
      const tone = Math.floor(look / 16) / TONE_BUCKETS;
      const opacity = (look % 16) / 8;
      let strokes = 0;
      for (const i of list) {
        for (let d = 0; d < detail; d += 1) {
          trace(skA, skB, scene.blend, i, (d + 0.5) / detail - 0.5, strokes);
          strokes += 1;
        }
      }
      let used = 0;
      for (let k = 0; k < strokes; k += 1) {
        for (let s = 0; s <= pointSteps[k]; s += 1) used |= 1 << pointGlow[k * STRIDE + s];
      }
      GLOW_LEVELS.forEach((glow, level) => {
        if ((used & (1 << level)) === 0) return;
        const gain = (level === PLAIN_GLOW ? 1 : glow) * intensity * opacity;
        out.begin({
          color: toneRgb(tone),
          core: Math.min(1, 0.6 * gain),
          coreWidth: 1.1,
          halo: 0.09 * gain,
          haloWidth: 5,
        });
        ink(out, strokes, level);
      });
    });

    if (simAwake) drawPlucked(out, intensity, scene.blend);
    ctx.putImageData(image, 0, 0);
  };

  /** Re-strokes the strings that are ringing in cream: tension reads as heat, like the GL path. */
  const drawPlucked = (out: ThreadRaster, intensity: number, blend: number): void => {
    if (!sa || !sb) return;
    for (let i = 0; i < count; i += 1) {
      if (threadOpacity[i] < 0.004) continue;
      let peak = 0;
      const row = i * NODES;
      for (let s = 0; s < NODES; s += 1) peak = Math.max(peak, Math.abs(sim.y[row + s]));
      if (peak < 2) continue;
      out.begin({
        color: PLUCK_RGB,
        core: Math.min(0.85, peak * 0.02) * intensity * threadOpacity[i],
        coreWidth: 1.2,
        halo: 0,
        haloWidth: 0,
      });
      trace(sa, sb, blend, i, 0, 0);
      ink(out, 1, -1);
    }
  };

  /**
   * Advances the strings for this frame. Returns true while they need more frames
   * (a finger is on them or they still ring).
   */
  const stepPluck = (f: FrameInfo): boolean => {
    const p = f.pointer;
    const wasAwake = simAwake;
    const canPluck = p.active && !f.reduced;
    if (!canPluck && !simAwake) return false;

    const { scene, sections, viewport } = f;
    const a = sections[scene.from].layout(scene.tFrom, viewport);
    const b = scene.from === scene.to ? a : sections[scene.to].layout(scene.tTo, viewport);
    pluckAmount = lerp(a.fx.pluck, b.fx.pluck, scene.blend);
    finger.x = p.x;
    finger.y = p.y;
    finger.vx = p.vx;
    finger.vy = p.vy;
    // A resting mouse does not hold a string: only a moving pointer (or a finger) plucks. This keeps
    // the fallback idle (zero work) while the cursor just sits over the page.
    const moving = Math.hypot(p.vx, p.vy) > 30;
    finger.active = canPluck && pluckAmount > 0.05 && (moving || p.type !== "mouse");

    if (finger.active) {
      for (let i = 0; i < count; i += 1) {
        const slot = (i + 0.5) / count;
        for (let j = 0; j < NODES; j += 1) {
          const u = j / (NODES - 1);
          evalThread(a, slot, u, pa);
          evalThread(b, slot, u, pb);
          const m = morphAmount(scene.blend, u, jitter[i]);
          restX[i * NODES + j] = lerp(pa.x, pb.x, m);
          restY[i * NODES + j] = lerp(pa.y, pb.y, m);
        }
      }
    }
    const energy = sim.step(f.dt, finger.active ? finger : null, finger.active ? geometry : null);
    simAwake = finger.active || energy > SIM_SLEEP_ENERGY;
    if (!simAwake) {
      sim.reset();
      // One last draw so the strings settle onto their rest position.
      if (wasAwake) key = "";
    }
    return simAwake;
  };

  const frame = (f: FrameInfo): boolean => {
    if (f.sections.length === 0) return false;
    resize(f.viewport.w, f.viewport.h);
    const { scene } = f;
    const ringing = stepPluck(f);
    const nextKey = `${scene.from}:${scene.to}:${scene.tFrom.toFixed(3)}:${scene.tTo.toFixed(3)}:${scene.blend.toFixed(3)}:${w}x${h}:${layoutRevision(f.sections[scene.from].layout)}:${layoutRevision(f.sections[scene.to].layout)}:${f.epoch}`;
    if (!ringing && nextKey === key) return false;
    const now = performance.now();
    if (now - drawnAt < MIN_INTERVAL) return true; // try again next frame, capped to ~30 fps
    key = nextKey;
    drawnAt = now;
    draw(f);
    return ringing;
  };

  const unsubscribe = core.subscribe(frame);
  return {
    destroy() {
      unsubscribe();
    },
  };
}
