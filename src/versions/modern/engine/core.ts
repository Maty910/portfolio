import { clamp, smoothAsymmetric, smoothingFactor } from "./math";
import { computeScene, snapScene, type ProgressMode, type SceneState } from "./scene";
import type { SectionMetrics } from "./scene";
import type { ThreadLayout, Viewport } from "./threads/skeleton";

/**
 * Engine core: section registry, smoothed scroll/pointer state and ONE frame loop.
 * React-free on purpose; the React layer only registers sections and subscribes.
 *
 * The loop only runs while something moves: a subscriber asks for another frame, scroll is still
 * settling, or velocity has not decayed. Events (scroll, pointer, resize) wake it.
 */

export interface SectionRegistration {
  readonly id: string;
  readonly layout: ThreadLayout;
  /** Default "pinned". See ProgressMode. */
  readonly progress?: ProgressMode;
}

export interface RegisteredSection extends SectionRegistration {
  readonly element: HTMLElement;
}

export interface PointerState {
  x: number;
  y: number;
  /** px/s, smoothed. */
  vx: number;
  vy: number;
  /** Mouse: pointer inside the window. Touch: finger down. */
  active: boolean;
  type: "mouse" | "touch" | "pen";
}

export interface FrameInfo {
  /** Seconds since the previous frame, clamped to [1/240, 0.1]. */
  readonly dt: number;
  /** Seconds since the core started (monotonic, pauses while hidden). */
  readonly time: number;
  readonly scene: SceneState;
  readonly sections: readonly RegisteredSection[];
  /** Cached document-space geometry of `sections` (same order, measured on resize, never per frame). */
  readonly metrics: readonly SectionMetrics[];
  readonly viewport: Viewport;
  readonly scrollY: number;
  /** Signed scroll velocity, smoothed, normalised to roughly [-1, 1]. */
  readonly velocity: number;
  readonly pointer: Readonly<PointerState>;
  readonly reduced: boolean;
  /**
   * Bumps whenever `invalidate()` asked for a redraw (and every frame while an `invalidate({ forMs })`
   * window is open). Renderers fold it into their skeleton cache key.
   */
  readonly epoch: number;
}

/** Return true to request another frame. */
export type FrameCallback = (frame: FrameInfo) => boolean | void;

export interface EngineCore {
  register(registration: SectionRegistration, element: HTMLElement): () => void;
  subscribe(callback: FrameCallback): () => void;
  wake(): void;
  /**
   * Asks for the next frame to rebuild the skeletons even though scroll, viewport and every
   * layout's `revision()` are unchanged: for time-based, non-scroll animations. With `forMs` the
   * loop is kept alive and every frame in that window re-evaluates the layouts (tweens); without
   * it a single rebuilt frame is requested. Cheap to call repeatedly (it only extends the window).
   */
  invalidate(options?: { readonly forMs?: number }): void;
  measure(): void;
  readonly reducedMotion: boolean;
  getViewport(): Viewport;
  getSections(): readonly RegisteredSection[];
  destroy(): void;
}

const ATTACK_TAU = 0.025;
const RELEASE_TAU = 0.175;
const VELOCITY_SCALE = 1600;
const SCROLL_FOLLOW_TAU = 0.075;
/** Registry changes (a lazy section mounting) ease the scene blend over this long. */
const REGISTRY_EASE_SECONDS = 0.5;
const REGISTRY_EASE_TAU = 0.12;

export interface CoreOptions {
  readonly reducedMotion: boolean;
}

export function createEngineCore({ reducedMotion }: CoreOptions): EngineCore {
  const entries = new Map<string, RegisteredSection>();
  let sorted: RegisteredSection[] = [];
  let metrics: SectionMetrics[] = [];
  const subscribers = new Set<FrameCallback>();
  const pointer: PointerState = { x: -1e4, y: -1e4, vx: 0, vy: 0, active: false, type: "mouse" };

  let viewport: Viewport = { w: window.innerWidth, h: window.innerHeight };
  let targetY = window.scrollY;
  let smoothY = targetY;
  let prevTargetY = targetY;
  let velocity = 0;
  let time = 0;
  let last = 0;
  let raf = 0;
  let lastPointerAt = 0;
  let destroyed = false;
  // Sections that register after mount (lazy chunks) re-measure once per frame, not once each.
  let dirty = false;
  // After the registry changes the blend eases for a moment so threads never pop.
  let shownBlend = 0;
  let easeUntil = 0;
  // `invalidate()` state: a counter renderers key their caches on, and an optional keep-alive window.
  let epoch = 0;
  let invalidateUntil = 0;

  const measure = (): void => {
    viewport = { w: window.innerWidth, h: window.innerHeight };
    const scrollY = window.scrollY;
    const measured = [...entries.values()]
      .map((section) => {
        const rect = section.element.getBoundingClientRect();
        return { section, top: rect.top + scrollY, height: rect.height };
      })
      .sort((a, b) => a.top - b.top);
    sorted = measured.map((m) => m.section);
    metrics = measured.map((m) => ({
      id: m.section.id,
      top: m.top,
      height: m.height,
      progress: m.section.progress ?? "pinned",
    }));
  };

  const sceneNow = (dt: number): SceneState => {
    const raw = computeScene(metrics, smoothY, viewport.h);
    const scene = reducedMotion ? snapScene(raw) : raw;
    if (reducedMotion || time >= easeUntil) {
      shownBlend = scene.blend;
      return scene;
    }
    shownBlend += (scene.blend - shownBlend) * smoothingFactor(dt, REGISTRY_EASE_TAU);
    if (Math.abs(scene.blend - shownBlend) < 0.002) shownBlend = scene.blend;
    return { ...scene, blend: shownBlend };
  };

  const tick = (now: number): void => {
    raf = 0;
    if (destroyed) return;
    const seconds = now / 1000;
    const dt = clamp(last ? seconds - last : 1 / 60, 1 / 240, 0.1);
    last = seconds;
    time += dt;

    if (dirty) {
      dirty = false;
      measure();
      easeUntil = time + REGISTRY_EASE_SECONDS;
    }

    targetY = window.scrollY;
    const rawVelocity = (targetY - prevTargetY) / dt;
    prevTargetY = targetY;
    velocity = reducedMotion
      ? 0
      : smoothAsymmetric(
          velocity,
          clamp(rawVelocity / VELOCITY_SCALE, -1, 1),
          dt,
          ATTACK_TAU,
          RELEASE_TAU
        );
    smoothY = reducedMotion
      ? targetY
      : smoothY + (targetY - smoothY) * smoothingFactor(dt, SCROLL_FOLLOW_TAU);
    if (Math.abs(targetY - smoothY) < 0.05) smoothY = targetY;

    // Pointer velocity decays when no move events arrive.
    if (now - lastPointerAt > 60) {
      const k = smoothingFactor(dt, 0.08);
      pointer.vx -= pointer.vx * k;
      pointer.vy -= pointer.vy * k;
    }

    const frame: FrameInfo = {
      dt,
      time,
      scene: sceneNow(dt),
      sections: sorted,
      metrics,
      viewport,
      scrollY: smoothY,
      velocity,
      pointer,
      reduced: reducedMotion,
      epoch,
    };

    let again =
      Math.abs(targetY - smoothY) > 0.05 || Math.abs(velocity) > 0.002 || time < easeUntil;
    if (time < invalidateUntil) {
      epoch += 1; // the next frame re-evaluates the layouts again
      again = true;
    }
    for (const callback of subscribers) {
      if (callback(frame) === true) again = true;
    }
    if (again) schedule();
  };

  const schedule = (): void => {
    if (raf || destroyed || document.hidden) return;
    raf = requestAnimationFrame(tick);
  };

  const wake = (): void => schedule();

  const onScroll = (): void => schedule();
  const onResize = (): void => {
    measure();
    schedule();
  };
  const onVisibility = (): void => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else {
      last = 0;
      schedule();
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    const now = performance.now();
    const dt = Math.max((now - lastPointerAt) / 1000, 1 / 240);
    const first = lastPointerAt === 0 || !pointer.active;
    if (!first) {
      const k = 0.5;
      pointer.vx += ((event.clientX - pointer.x) / dt - pointer.vx) * k;
      pointer.vy += ((event.clientY - pointer.y) / dt - pointer.vy) * k;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.type =
      event.pointerType === "touch" || event.pointerType === "pen" ? event.pointerType : "mouse";
    pointer.active = true;
    lastPointerAt = now;
    schedule();
  };
  const onPointerLeave = (): void => {
    pointer.active = false;
    schedule();
  };
  const onPointerUp = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse") {
      pointer.active = false;
      schedule();
    }
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
  }

  const resizeObserver = new ResizeObserver(() => {
    measure();
    schedule();
  });

  const fonts = document.fonts;
  void fonts?.ready.then(() => {
    if (destroyed) return;
    measure();
    schedule();
  });

  return {
    register(registration, element) {
      entries.set(registration.id, { ...registration, element });
      resizeObserver.observe(element);
      // Measured at the start of the next frame (see `dirty`): many lazy sections can mount in one
      // commit without N forced layouts, and the first frame that draws them already knows them.
      dirty = true;
      schedule();
      return () => {
        const current = entries.get(registration.id);
        if (current?.element === element) entries.delete(registration.id);
        resizeObserver.unobserve(element);
        dirty = true;
        schedule();
      };
    },
    subscribe(callback) {
      subscribers.add(callback);
      schedule();
      return () => {
        subscribers.delete(callback);
      };
    },
    wake,
    invalidate(options) {
      epoch += 1;
      if (options?.forMs) invalidateUntil = Math.max(invalidateUntil, time + options.forMs / 1000);
      schedule();
    },
    measure,
    reducedMotion,
    getViewport: () => viewport,
    getSections: () => sorted,
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      resizeObserver.disconnect();
      subscribers.clear();
    },
  };
}
