import type { EngineCore, FrameInfo } from "./core";
import { hash01, lerp } from "./math";
import { evalThread, morphAmount, type Skeleton, type ThreadPoint } from "./threads/skeleton";

/**
 * No-WebGL2 fallback: the same layouts drawn with Canvas 2D. Deliberately cheap:
 * - redraws only when the scene actually changed, and at most ~30 times per second;
 * - no per-thread filters: the glow is a second, wider, low-alpha stroke;
 * - fewer threads on small / low-core devices, and a DPR capped at 1.25.
 * There is no per-frame DOM work at all: one opaque canvas, drawn imperatively.
 */

export interface Canvas2dHandle {
  destroy(): void;
}

const MIN_INTERVAL = 1000 / 30;
const STEPS = 36;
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

  let key = "";
  let drawnAt = 0;
  let w = 0;
  let h = 0;
  let dpr = 0;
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
    sa = a.layout(scene.tFrom, viewport);
    sb = scene.from === scene.to ? sa : b.layout(scene.tTo, viewport);
    const intensity = lerp(sa.fx.intensity, sb.fx.intensity, scene.blend);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Batched: two colour groups x (halo + core) = 4 stroke calls for the whole field.
    for (let group = 0; group < 2; group += 1) {
      const hue = group === 0 ? "124, 58, 237" : "99, 83, 242";
      ctx.beginPath();
      for (let i = group; i < count; i += 2) {
        const slot = (i + 0.5) / count;
        for (let s = 0; s <= STEPS; s += 1) {
          const u = s / STEPS;
          evalThread(sa, slot, u, pa);
          if (scene.blend > 0) {
            evalThread(sb, slot, u, pb);
            const m = morphAmount(scene.blend, u, jitter[i]);
            pa.x = lerp(pa.x, pb.x, m);
            pa.y = lerp(pa.y, pb.y, m);
          }
          if (s === 0) ctx.moveTo(pa.x, pa.y);
          else ctx.lineTo(pa.x, pa.y);
        }
      }
      ctx.strokeStyle = `rgba(${hue}, ${0.09 * intensity})`;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(${hue}, ${0.6 * intensity})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  };

  const frame = (f: FrameInfo): boolean => {
    if (f.sections.length === 0) return false;
    resize(f.viewport.w, f.viewport.h);
    const { scene } = f;
    const nextKey = `${scene.from}:${scene.to}:${scene.tFrom.toFixed(3)}:${scene.tTo.toFixed(3)}:${scene.blend.toFixed(3)}:${w}x${h}`;
    if (nextKey === key) return false;
    const now = performance.now();
    if (now - drawnAt < MIN_INTERVAL) return true; // try again next frame, capped to ~30 fps
    key = nextKey;
    drawnAt = now;
    draw(f);
    return false;
  };

  const unsubscribe = core.subscribe(frame);
  return {
    destroy() {
      unsubscribe();
    },
  };
}
