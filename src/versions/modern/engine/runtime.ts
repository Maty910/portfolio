/**
 * Tiny observable store for the engine's coarse state (not per-frame data).
 * `gl`: whether the WebGL canvas is live, still loading, or unavailable (SVG fallback).
 * `intro`: where the hero intro is, so the DOM can hand off and reveal.
 */

export type GlStatus = "pending" | "on" | "off";
export type IntroPhase = "off" | "pending" | "playing" | "handoff" | "done";

export interface RuntimeState {
  readonly gl: GlStatus;
  readonly intro: IntroPhase;
}

export interface RuntimeStore {
  readonly get: () => RuntimeState;
  readonly set: (patch: Partial<RuntimeState>) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createRuntimeStore(initial: RuntimeState): RuntimeStore {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(patch) {
      const next = { ...state, ...patch };
      if (next.gl === state.gl && next.intro === state.intro) return;
      state = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const INTRO_KEY = "hilos:intro-played";

/** Whether the intro should play: first visit of the session, motion allowed, not disabled by URL. */
export function shouldPlayIntro(reducedMotion: boolean): boolean {
  if (reducedMotion) return false;
  try {
    if (new URLSearchParams(window.location.search).get("intro") === "0") return false;
    return sessionStorage.getItem(INTRO_KEY) === null;
  } catch {
    return true;
  }
}

export function markIntroPlayed(): void {
  try {
    sessionStorage.setItem(INTRO_KEY, "1");
  } catch {
    /* storage can be blocked; the intro just replays */
  }
}
