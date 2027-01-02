import { useSyncExternalStore } from "react";
import type { Viewport } from "./threads/skeleton";

let cached: Viewport = { w: 1280, h: 800 };

function read(): Viewport {
  if (typeof window === "undefined") return cached;
  if (cached.w !== window.innerWidth || cached.h !== window.innerHeight) {
    cached = { w: window.innerWidth, h: window.innerHeight };
  }
  return cached;
}

function subscribe(onChange: () => void): () => void {
  let raf = 0;
  const handler = (): void => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      onChange();
    });
  };
  window.addEventListener("resize", handler, { passive: true });
  return () => {
    window.removeEventListener("resize", handler);
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Viewport size in css px; stable object identity until the size really changes. */
export function useViewport(): Viewport {
  return useSyncExternalStore(subscribe, read, () => cached);
}
