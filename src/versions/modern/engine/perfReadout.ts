/**
 * Frame-time readout, only loaded (as its own tiny chunk) when the URL has ?debug=perf.
 * Runs its own rAF sampler so it measures what the browser really presents, independent of the
 * engine's loop. Also exposes `window.__hilosPerf()` for scripted checks.
 */

export interface PerfStats {
  readonly n: number;
  readonly p50: number;
  readonly p90: number;
  readonly p99: number;
  readonly over20: number;
}

export function computeStats(frames: readonly number[]): PerfStats {
  const sorted = [...frames].sort((a, b) => a - b);
  const at = (p: number): number =>
    sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  return {
    n: sorted.length,
    p50: round(at(0.5)),
    p90: round(at(0.9)),
    p99: round(at(0.99)),
    over20: sorted.filter((x) => x > 20).length,
  };
}

const round = (n: number): number => Math.round(n * 10) / 10;

export function mountPerfReadout(mode: string): () => void {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText =
    "position:fixed;right:8px;bottom:8px;z-index:2147483001;padding:6px 8px;font:11px/1.3 ui-monospace,monospace;color:#fcf9e8;background:rgba(10,8,20,.85);border:1px solid #7c3aed;border-radius:4px;pointer-events:none;white-space:pre";
  document.body.appendChild(el);

  const frames: number[] = [];
  let last = performance.now();
  let raf = 0;
  let lastPaint = 0;
  const loop = (t: number): void => {
    frames.push(t - last);
    last = t;
    if (frames.length > 240) frames.shift();
    if (t - lastPaint > 500) {
      lastPaint = t;
      const s = computeStats(frames);
      el.textContent = `${mode}\np50 ${s.p50} ms  p90 ${s.p90} ms\np99 ${s.p99} ms  >20ms ${s.over20}/${s.n}`;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  (window as Window & { __hilosPerf?: () => PerfStats }).__hilosPerf = () => computeStats(frames);

  return () => {
    cancelAnimationFrame(raf);
    el.remove();
  };
}
