import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { resolveVersion } from "./resolveVersion";
import { isSiteVersion, type SiteVersion } from "./version";
import { buildVersionUrl } from "./versionUrl";
import { localVersionStore, type VersionStore } from "./versionStorage";

function readCurrent(store: VersionStore): SiteVersion {
  return resolveVersion({
    pathname: window.location.pathname,
    search: window.location.search,
    stored: store.read(),
  });
}

interface VersionHistoryState {
  siteVersion?: unknown;
}

function stateVersion(state: unknown): SiteVersion | null {
  const candidate = (state as VersionHistoryState | null)?.siteVersion;
  return isSiteVersion(candidate) ? candidate : null;
}

function withVersion(state: unknown, version: SiteVersion): Record<string, unknown> {
  const base = state && typeof state === "object" ? (state as Record<string, unknown>) : {};
  return { ...base, siteVersion: version };
}

/**
 * History navigation shows what that entry showed: the version stamped in `history.state`, else
 * whatever the URL says. Storage is deliberately ignored here (it is only for fresh loads and
 * would make Back from /v/2026 land on 2026 again).
 */
function readFromHistory(state: unknown): SiteVersion {
  return (
    stateVersion(state) ??
    resolveVersion({
      pathname: window.location.pathname,
      search: window.location.search,
      stored: null,
    })
  );
}

function canAnimate(): boolean {
  return (
    typeof document.startViewTransition === "function" &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches
  );
}

export function useSiteVersion(store: VersionStore = localVersionStore) {
  const [version, setVersion] = useState<SiteVersion>(() => readCurrent(store));

  // Layout effect: classic's CSS is scoped to html[data-site-version="2026"], so the attribute must
  // be in place before the browser paints the newly rendered version.
  useLayoutEffect(() => {
    document.documentElement.dataset.siteVersion = version;
  }, [version]);

  useEffect(() => {
    // Stamp the current entry so a bare "/" shown from storage is still "that version" via history.
    if (stateVersion(window.history.state) !== version) {
      window.history.replaceState(withVersion(window.history.state, version), "");
    }
  }, [version]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => setVersion(readFromHistory(event.state));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const switchTo = useCallback(
    (next: SiteVersion) => {
      if (next === version) return;
      store.write(next);
      window.history.pushState(
        withVersion(window.history.state, next),
        "",
        buildVersionUrl(next, window.location)
      );
      if (canAnimate()) {
        const transition = document.startViewTransition(() => {
          flushSync(() => setVersion(next));
        });
        // A second click while one is running skips the first (AbortError): not an error.
        const ignore = (): void => undefined;
        transition.ready.catch(ignore);
        transition.finished.catch(ignore);
      } else {
        setVersion(next);
      }
    },
    [store, version]
  );

  return { version, switchTo };
}
