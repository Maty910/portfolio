import { useEffect, useState } from "react";
import {
  createLazyGate,
  idsForLocation,
  lazyTargetOfHref,
  type LazyGate,
  type LazyId,
} from "./lazyGate";
import { loaders } from "./lazySections";

const PREFETCH_ORDER: readonly LazyId[] = ["projects", "experience", "skills", "contact", "finale"];

type IdleHost = {
  requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

/** Runs `task` when the browser is idle (or soon after, where `requestIdleCallback` is missing). */
function whenIdle(task: () => void, timeout: number): () => void {
  const host = window as unknown as IdleHost;
  if (host.requestIdleCallback) {
    const handle = host.requestIdleCallback(task, { timeout });
    return () => host.cancelIdleCallback?.(handle);
  }
  const handle = window.setTimeout(task, Math.min(timeout, 1500));
  return () => window.clearTimeout(handle);
}

/**
 * Brings the page to `id` once everything above it (and it) is real. Anchors resolve to the
 * placeholders first, which are sized like the real sections; this just makes the landing exact.
 */
function alignWhenSettled(
  gate: LazyGate,
  needed: readonly LazyId[],
  id: string,
  behavior: ScrollBehavior
): void {
  let done = false;
  const check = (): void => {
    if (done || !needed.every((n) => gate.isSettled(n))) return;
    done = true;
    off();
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.scrollY;
      if (Math.abs(top - window.scrollY) < 2) return;
      window.scrollTo({ top, behavior });
    });
  };
  const off = gate.subscribe(check);
  check();
}

/**
 * The lazy-section gate for the page: arms whatever the URL targets, fetches and renders every
 * chunk one after another when the browser is idle (and all at once on the first Tab), and arms
 * (and re-aligns to) a section when an in-page link points at it.
 */
export function useLazyGate(): LazyGate {
  const [gate] = useState<LazyGate>(() => {
    const created = createLazyGate();
    created.arm(idsForLocation(window.location.search, window.location.hash));
    return created;
  });

  useEffect(() => {
    // A hash on load: land exactly once the real sections are in place.
    const initial = idsForLocation("", window.location.hash);
    if (initial.length > 0) {
      alignWhenSettled(gate, initial, window.location.hash.slice(1), "instant");
    }

    const goTo = (id: LazyId, behavior: ScrollBehavior): void => {
      const needed = idsForLocation("", `#${id}`);
      if (needed.every((n) => gate.isSettled(n))) return; // already real: the browser lands exactly
      gate.arm(needed);
      alignWhenSettled(gate, needed, id, behavior);
    };
    const onClick = (event: MouseEvent): void => {
      const link = (event.target as Element | null)?.closest?.("a[href^='#']");
      const id = lazyTargetOfHref(link?.getAttribute("href") ?? null);
      if (id) goTo(id, "smooth");
    };
    const onHash = (): void => {
      const id = lazyTargetOfHref(window.location.hash);
      if (id) goTo(id, "instant");
    };
    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHash);

    // Fetch each chunk, then render it, one at a time while the browser has nothing better to do.
    // Rendering on idle (not only on approach) keeps the whole page in the DOM within moments of
    // load: crawlers and screen readers never scroll, and Tab must find every control.
    let cancelled = false;
    let cancelIdle = (): void => {};
    const queue = [...PREFETCH_ORDER];
    const next = (): void => {
      const id = queue.shift();
      if (cancelled || !id) return;
      void loaders[id]().then(
        () => {
          if (cancelled) return;
          cancelIdle = whenIdle(() => {
            gate.arm([id]);
            next();
          }, 1200);
        },
        () => undefined
      );
    };
    cancelIdle = whenIdle(next, 2500);

    // Keyboard users: do not make them wait for the idle chain to reach the controls below.
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Tab") return;
      window.removeEventListener("keydown", onKey);
      gate.armAll();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelled = true;
      cancelIdle();
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("keydown", onKey);
    };
  }, [gate]);

  return gate;
}
