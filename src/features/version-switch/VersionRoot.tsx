import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from "react";
import type { SiteVersion } from "./version";
import { ChunkBoundary } from "./ChunkBoundary";
import { useSiteVersion } from "./useSiteVersion";
import { VersionSwitch, type VersionSwitchLabels } from "./VersionSwitch";

export type VersionLoaders = Record<SiteVersion, () => Promise<{ default: ComponentType }>>;

export interface VersionRootProps {
  loaders: VersionLoaders;
  labels?: Partial<VersionSwitchLabels>;
}

// Module-level cache keyed by loader so each version is lazily created once.
const lazyCache = new WeakMap<VersionLoaders[SiteVersion], LazyExoticComponent<ComponentType>>();

function getLazy(loader: VersionLoaders[SiteVersion]) {
  let component = lazyCache.get(loader);
  if (!component) {
    component = lazy(loader);
    lazyCache.set(loader, component);
  }
  return component;
}

function Fallback() {
  return (
    <div
      aria-hidden="true"
      style={{
        minHeight: "100vh",
        background: "var(--vs-fallback-bg, Canvas)",
      }}
    />
  );
}

export function VersionRoot({ loaders, labels }: VersionRootProps) {
  const { version, switchTo } = useSiteVersion();
  // Stable identity: lazy components are cached at module level (see getLazy).
  // oxlint-disable-next-line react/static-components
  const Active = getLazy(loaders[version]);

  return (
    <>
      <ChunkBoundary key={version} fallback={<Fallback />} reloadOnce>
        <Suspense fallback={<Fallback />}>
          {/* oxlint-disable-next-line react/static-components */}
          <Active />
        </Suspense>
      </ChunkBoundary>
      <VersionSwitch version={version} onSwitch={switchTo} labels={labels} />
    </>
  );
}
