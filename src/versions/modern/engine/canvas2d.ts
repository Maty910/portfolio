import type { EngineCore, FrameInfo } from "./core";
import { hash01, lerp } from "./math";
import {
  evalThread,
  laneForSlot,
  layoutRevision,
  morphAmount,
  TONES,
  toneRgb,
  type Skeleton,
  type ThreadPoint,
} from "./threads/skeleton";
import { StringField, type Finger, type FingerGeometry } from "./threads/spring";

/**
 * No-WebGL2 fallback: the same layouts drawn with Canvas 2D. Deliberately cheap:
 * - redraws only when the scene actually changed, and at most ~30 times per second;
 * - no per-thread filters: the glow is a second, wider, low-alpha stroke;
 * - fewer threads on small / low-core devices, and a DPR capped at 1.25.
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
const STEPS = 36;
const NODES = STEPS + 1;
/** Below this energy the strings are at rest and the simulation sleeps (matches the GL path). */
const SIM_SLEEP_ENERGY = 4;
/** Tone is quantised to this many steps so threads can share strokes. */
const TONE_BUCKETS = 24;
const BG = "oklch(0.13 0.02 290)";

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
  const batches = new Map<number, number[]>();
  const threadOpacity = new Float32Array(count);
  let sa: Skeleton | null = null;
  let sb: Skeleton | null = null;
  const pa: ThreadPoint = { x: 0, y: 0 };
  const pb: ThreadPoint = { x: 0, y: 0 };

  const resize = (vw: number, vh: number): void => {
    const nextDpr = Math.min(window.devicePixelRatio || 1, dprCap);
    if (vw === w && vh === h && nextDpr === dpr) return;
    w = vw;
    h = vh;
    dpr = nextDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    key = "";
  };

  const draw = (f: FrameInfo): void => {
    const { scene, sections, viewport } = f;
    const a = sections[scene.from];
    const b = sections[scene.to];
    const skA = a.layout(scene.tFrom, viewport);
    const skB = scene.from === scene.to ? skA : b.layout(scene.tTo, viewport);
    sa = skA;
    sb = skB;
    const intensity = lerp(skA.fx.intensity, skB.fx.intensity, scene.blend);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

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
      const bucket = Math.round(tone * TONE_BUCKETS) * 16 + Math.round(opacity * 8);
      let list = batches.get(bucket);
      if (!list) {
        list = [];
        batches.set(bucket, list);
      }
      list.push(i);
    }

    // Batched by (tone, opacity): the default field is two groups x (halo + core) = 4 strokes.
    batches.forEach((list, bucket) => {
      if (list.length === 0) return;
      const tone = Math.floor(bucket / 16) / TONE_BUCKETS;
      const opacity = (bucket % 16) / 8;
      const [r, g, bl] = toneRgb(tone);
      const hue = `${Math.round(r)}, ${Math.round(g)}, ${Math.round(bl)}`;
      ctx.beginPath();
      for (const i of list) {
        const slot = (i + 0.5) / count;
        for (let s = 0; s <= STEPS; s += 1) {
          const u = s / STEPS;
          evalThread(skA, slot, u, pa);
          if (scene.blend > 0) {
            evalThread(skB, slot, u, pb);
            const m = morphAmount(scene.blend, u, jitter[i]);
            pa.x = lerp(pa.x, pb.x, m);
            pa.y = lerp(pa.y, pb.y, m);
          }
          if (simAwake) pa.y += sim.y[i * NODES + s] * pluckAmount;
          if (s === 0) ctx.moveTo(pa.x, pa.y);
          else ctx.lineTo(pa.x, pa.y);
        }
      }
      ctx.strokeStyle = `rgba(${hue}, ${0.09 * intensity * opacity})`;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(${hue}, ${0.6 * intensity * opacity})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    });

    if (simAwake) drawPlucked(intensity, scene.blend);
  };

  /** Re-strokes the strings that are ringing in cream: tension reads as heat, like the GL path. */
  const drawPlucked = (intensity: number, blend: number): void => {
    if (!sa || !sb) return;
    for (let i = 0; i < count; i += 1) {
      if (threadOpacity[i] < 0.004) continue;
      let peak = 0;
      const row = i * NODES;
      for (let s = 0; s < NODES; s += 1) peak = Math.max(peak, Math.abs(sim.y[row + s]));
      if (peak < 2) continue;
      const slot = (i + 0.5) / count;
      ctx.beginPath();
      for (let s = 0; s <= STEPS; s += 1) {
        const u = s / STEPS;
        evalThread(sa, slot, u, pa);
        if (blend > 0) {
          evalThread(sb, slot, u, pb);
          const m = morphAmount(blend, u, jitter[i]);
          pa.x = lerp(pa.x, pb.x, m);
          pa.y = lerp(pa.y, pb.y, m);
        }
        pa.y += sim.y[row + s] * pluckAmount;
        if (s === 0) ctx.moveTo(pa.x, pa.y);
        else ctx.lineTo(pa.x, pa.y);
      }
      ctx.strokeStyle = `rgba(252, 249, 232, ${Math.min(0.85, peak * 0.02) * intensity * threadOpacity[i]})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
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
