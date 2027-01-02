import { useCallback, useEffect, useRef, useState } from "react";
import { buildProjectUrl, readProjectSlug } from "./route";

export interface ProjectRoute {
  /** Slug currently in the URL (null = list). */
  readonly slug: string | null;
  /** True when the page was opened straight on a project URL (no list interaction before). */
  readonly direct: boolean;
  readonly open: (slug: string) => void;
  readonly close: () => void;
}

const STATE_KEY = "hilosProject";

/**
 * `?project=<slug>` <-> state. Opening pushes a history entry (so Back closes), closing goes back
 * when we pushed it, or rewrites the URL when the page was loaded on a project link.
 */
export function useProjectRoute(known: readonly string[]): ProjectRoute {
  const [slug, setSlug] = useState<string | null>(() =>
    readProjectSlug(window.location.search, known)
  );
  const [direct, setDirect] = useState(() => slug !== null);
  const knownRef = useRef(known);
  useEffect(() => {
    knownRef.current = known;
  });

  useEffect(() => {
    const onPop = (): void => setSlug(readProjectSlug(window.location.search, knownRef.current));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const open = useCallback((next: string) => {
    setDirect(false);
    window.history.pushState({ [STATE_KEY]: true }, "", buildProjectUrl(window.location, next));
    setSlug(next);
  }, []);

  const close = useCallback(() => {
    const pushed = (window.history.state as Record<string, unknown> | null)?.[STATE_KEY] === true;
    if (pushed) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", buildProjectUrl(window.location, null));
    setSlug(null);
  }, []);

  return { slug, direct, open, close };
}
