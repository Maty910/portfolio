import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefCallback,
} from "react";
import { useEngineContext } from "./context";
import type { EngineCore, FrameCallback, SectionRegistration } from "./core";
import type { RuntimeState, RuntimeStore } from "./runtime";

export function useEngine(): EngineCore | null {
  return useEngineContext().core;
}

export function useReducedMotion(): boolean {
  return useEngineContext().reducedMotion;
}

export function useRuntimeStore(): RuntimeStore {
  return useEngineContext().store;
}

export function useRuntime(): RuntimeState {
  const { store } = useEngineContext();
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/**
 * Registers a section with the engine. Returns a ref callback for the section's anchor element.
 * This is the whole "section registry contract": an id, a layout, a DOM anchor.
 */
export function useThreadSection(registration: SectionRegistration): RefCallback<HTMLElement> {
  const core = useEngine();
  const [element, setElement] = useState<HTMLElement | null>(null);
  const { id, layout, progress } = registration;

  useEffect(() => {
    if (!core || !element) return undefined;
    return core.register({ id, layout, progress }, element);
  }, [core, element, id, layout, progress]);

  return useCallback((node: HTMLElement | null) => setElement(node), []);
}

/** Subscribes to the shared frame loop. The callback may return true to keep the loop alive. */
export function useFrame(callback: FrameCallback): void {
  const core = useEngine();
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
  });
  useEffect(() => {
    if (!core) return undefined;
    return core.subscribe((frame) => ref.current(frame));
  }, [core]);
}

/**
 * Stable `invalidate` for time-based, non-scroll animations (see EngineCore.invalidate). Safe to
 * call before the engine exists (no-op) and every render.
 */
export function useInvalidate(): EngineCore["invalidate"] {
  const core = useEngine();
  return useCallback(
    (options) => {
      core?.invalidate(options);
    },
    [core]
  );
}
