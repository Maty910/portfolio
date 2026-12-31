import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { resolveVersion } from "./resolveVersion";
import type { SiteVersion } from "./version";
import { buildVersionUrl } from "./versionUrl";
import { localVersionStore, type VersionStore } from "./versionStorage";

function readCurrent(store: VersionStore): SiteVersion {
  return resolveVersion({
    pathname: window.location.pathname,
    search: window.location.search,
    stored: store.read(),
  });
}

function canAnimate(): boolean {
  return (
    typeof document.startViewTransition === "function" &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches
  );
}

export function useSiteVersion(store: VersionStore = localVersionStore) {
  const [version, setVersion] = useState<SiteVersion>(() => readCurrent(store));

  useEffect(() => {
    document.documentElement.dataset.siteVersion = version;
  }, [version]);

  useEffect(() => {
    const onPopState = () => setVersion(readCurrent(store));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [store]);

  const switchTo = useCallback(
    (next: SiteVersion) => {
      if (next === version) return;
      store.write(next);
      window.history.pushState(null, "", buildVersionUrl(next, window.location));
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
