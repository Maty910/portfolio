import { useEffect, useRef } from "react";
import { useEngine, useRuntime, useRuntimeStore } from "./hooks";
import { markIntroPlayed } from "./runtime";
import { REPLAY_INTRO_EVENT, SKIP_INTRO_EVENT } from "./events";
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
      if (idle) idle(() => resolve(), { timeout: 60 });
      else window.setTimeout(resolve, 0);
    });
  });
}

/** The weave mask reads the name's glyphs, so wait for the display font, but only briefly. */
const FONT_WAIT_MS = 350;

function fontsReady(): Promise<void> {
  const ready = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve();
  const cap = new Promise<void>((resolve) => window.setTimeout(resolve, FONT_WAIT_MS));
  return Promise.race([ready, cap]);
}

/** Hard stop: whatever goes wrong (slow chunk, stalled GPU), the page is never held back longer. */
const INTRO_FAILSAFE_MS = 2600;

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

    const failsafe = window.setTimeout(() => {
      const { intro } = store.get();
      if (intro === "pending") store.set({ intro: "done" });
      else if (intro === "playing" || intro === "handoff") handleRef.current?.skipIntro();
    }, INTRO_FAILSAFE_MS);

    // Fetch the WebGL chunk while the first frame paints; only the mount waits for the paint.
    const modules = Promise.all([import("./gl/renderer"), import("./gl/textMask")]);
    void modules.catch(() => undefined); // a failed chunk is handled where it is awaited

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
      let loaded: Awaited<typeof modules>;
      try {
        loaded = await modules;
      } catch {
        // The WebGL chunk did not load (offline blip, stale chunk after a deploy): draw the
        // threads with Canvas 2D instead of leaving the page without them.
        if (!cancelled) store.set({ gl: "off", intro: "done" });
        return;
      }
      const [{ mountThreads }, { readMaskLines }] = loaded;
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
      window.clearTimeout(failsafe);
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
      if (intro === "pending") {
        store.set({ intro: "done" });
        markIntroPlayed();
      }
      handleRef.current?.skipIntro();
    };
    const keys = (event: KeyboardEvent): void => {
      if (event.key === "Tab") return;
      skip();
    };
    window.addEventListener("pointerdown", skip, { passive: true });
    window.addEventListener("wheel", skip, { passive: true });
    // Only a real scroll away from the top skips (the tail of a smooth scroll back to the top, which
    // precedes a replay, must not).
    const scrolled = (): void => {
      if (window.scrollY > 8) skip();
    };
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("keydown", keys);
    window.addEventListener(SKIP_INTRO_EVENT, skip);
    return () => {
      window.removeEventListener(SKIP_INTRO_EVENT, skip);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("keydown", keys);
    };
  }, [store]);

  // "Back to top" can ask for the weave again: wait for the scroll to land, then replay.
  useEffect(() => {
    if (!core || core.reducedMotion) return undefined;
    let cleanup: (() => void) | null = null;
    const start = (): void => {
      if (store.get().intro !== "done" || !handleRef.current) return;
      store.set({ intro: "playing" });
      handleRef.current.replayIntro();
    };
    const replay = (): void => {
      cleanup?.();
      if (window.scrollY < 4) {
        start();
        return;
      }
      const finish = (): void => {
        cleanup?.();
        if (window.scrollY < 4) start();
      };
      const timer = window.setTimeout(finish, 1600);
      const onScroll = (): void => {
        if (window.scrollY < 4) finish();
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      cleanup = () => {
        window.clearTimeout(timer);
        window.removeEventListener("scroll", onScroll);
        cleanup = null;
      };
    };
    window.addEventListener(REPLAY_INTRO_EVENT, replay);
    return () => {
      window.removeEventListener(REPLAY_INTRO_EVENT, replay);
      cleanup?.();
    };
  }, [core, store]);

  return (
    <div className={styles.stage} aria-hidden="true">
      <canvas key={gl === "off" ? "2d" : "gl"} ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
