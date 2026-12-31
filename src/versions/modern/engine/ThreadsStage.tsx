import { useEffect, useRef } from "react";
import { useEngine, useRuntime, useRuntimeStore } from "./hooks";
import { markIntroPlayed } from "./runtime";
import { SKIP_INTRO_EVENT } from "./events";
import type { ThreadsHandle } from "./gl/renderer";
import { mountCanvas2d, type Canvas2dHandle } from "./canvas2d";
import styles from "./ThreadsStage.module.css";

export interface ThreadsStageProps {
  /** Returns the DOM elements of the name lines (for the intro weave mask). */
  readonly getNameLines: () => HTMLElement[];
}

/** Resolves once the first frame is on screen, so WebGL setup never delays first paint. */
function afterFirstPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      const idle = (window as Window & { requestIdleCallback?: typeof requestIdleCallback })
        .requestIdleCallback;
      if (idle) idle(() => resolve(), { timeout: 250 });
      else window.setTimeout(resolve, 0);
    });
  });
}

function fontsReady(): Promise<void> {
  const ready = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve();
  const cap = new Promise<void>((resolve) => window.setTimeout(resolve, 700));
  return Promise.race([ready, cap]);
}

/**
 * The single fixed canvas behind the whole page. Loads the WebGL engine as its own chunk after
 * first paint; falls back to an SVG rendering of the same layouts when WebGL2 is unavailable.
 */
export function ThreadsStage({ getNameLines }: ThreadsStageProps) {
  const core = useEngine();
  const store = useRuntimeStore();
  const { gl } = useRuntime();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<ThreadsHandle | null>(null);
  const handle2d = useRef<Canvas2dHandle | null>(null);
  const perfCleanup = useRef<(() => void) | null>(null);
  const linesRef = useRef(getNameLines);
  useEffect(() => {
    linesRef.current = getNameLines;
  });

  // Dev/verification flags: ?gl=0 forces the 2D fallback, ?debug=perf shows a frame-time readout.
  const flags = useRef(new URLSearchParams(window.location.search));

  useEffect(() => {
    if (!core) return undefined;
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    void (async () => {
      await afterFirstPaint();
      if (cancelled) return;
      if (flags.current.get("debug") === "perf") {
        const { mountPerfReadout } = await import("./perfReadout");
        if (!cancelled)
          perfCleanup.current = mountPerfReadout(flags.current.get("gl") === "0" ? "2d" : "gl");
      }
      if (flags.current.get("gl") === "0") {
        store.set({ gl: "off", intro: "done" });
        return;
      }
      const [{ mountThreads }, { readMaskLines }] = await Promise.all([
        import("./gl/renderer"),
        import("./gl/textMask"),
      ]);
      await fontsReady();
      if (cancelled) return;
      const playIntro = store.get().intro === "pending";
      const handle = mountThreads({
        core,
        canvas,
        intro: playIntro,
        getMaskLines: () => readMaskLines(linesRef.current()),
        onHandoff: () => store.set({ intro: "handoff" }),
        onIntroDone: () => store.set({ intro: "done" }),
        onFallback: () => store.set({ gl: "off", intro: "done" }),
      });
      if (!handle) {
        store.set({ gl: "off", intro: "done" });
        return;
      }
      handleRef.current = handle;
      store.set({ gl: "on", intro: playIntro ? "playing" : store.get().intro });
      if (playIntro) markIntroPlayed();
    })();

    return () => {
      cancelled = true;
      perfCleanup.current?.();
      perfCleanup.current = null;
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, [core, store]);

  // WebGL2 unavailable (or forced off): a fresh canvas gets the cheap Canvas 2D renderer.
  useEffect(() => {
    if (!core || gl !== "off") return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const handle = mountCanvas2d(core, canvas);
    handle2d.current = handle;
    return () => {
      handle?.destroy();
      handle2d.current = null;
    };
  }, [core, gl]);

  // Skip the intro on any deliberate input. Never blocks: it only fast-forwards.
  useEffect(() => {
    const skip = (): void => {
      const { intro } = store.get();
      if (intro === "pending") store.set({ intro: "done" });
      handleRef.current?.skipIntro();
    };
    const keys = (event: KeyboardEvent): void => {
      if (event.key === "Tab") return;
      skip();
    };
    window.addEventListener("pointerdown", skip, { passive: true });
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("keydown", keys);
    window.addEventListener(SKIP_INTRO_EVENT, skip);
    return () => {
      window.removeEventListener(SKIP_INTRO_EVENT, skip);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("keydown", keys);
    };
  }, [store]);

  return (
    <div className={styles.stage} aria-hidden="true">
      <canvas key={gl === "off" ? "2d" : "gl"} ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
