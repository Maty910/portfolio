import { useCallback, useEffect, useState, type MouseEvent } from "react";
import type { SiteVersion } from "./version";
import { buildVersionUrl } from "./versionUrl";
import styles from "./VersionSwitch.module.css";

export interface VersionSwitchLabels {
  /** Shown while on 2027 (links to 2026). */
  toClassic: string;
  /** Shown while on 2026 (links to 2027). */
  toModern: string;
}

const DEFAULT_LABELS: VersionSwitchLabels = {
  toClassic: "2026 ↺ view previous version",
  toModern: "2027 → view new version",
};

export interface VersionSwitchProps {
  version: SiteVersion;
  onSwitch: (next: SiteVersion) => void;
  labels?: Partial<VersionSwitchLabels>;
}

export function VersionSwitch({ version, onSwitch, labels }: VersionSwitchProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const target: SiteVersion = version === "2027" ? "2026" : "2027";
  const label = target === "2026" ? text.toClassic : text.toModern;
  const compute = useCallback(() => buildVersionUrl(target, window.location), [target]);
  const [href, setHref] = useState(compute);
  // A new target (the version switched) recomputes during render, not in a cascading effect.
  const [hrefFor, setHrefFor] = useState(() => compute);
  if (hrefFor !== compute) {
    setHrefFor(() => compute);
    setHref(compute());
  }
  // The URL changes without re-rendering this component (pushState from ?project=, hash links),
  // so refresh right before the browser can read the href (hover, focus, touch, context menu).
  const refresh = useCallback(() => setHref(compute()), [compute]);

  useEffect(() => {
    window.addEventListener("popstate", refresh);
    window.addEventListener("hashchange", refresh);
    return () => {
      window.removeEventListener("popstate", refresh);
      window.removeEventListener("hashchange", refresh);
    };
  }, [refresh]);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    onSwitch(target);
  };

  return (
    <a
      className={styles.pill}
      href={href}
      onClick={handleClick}
      onPointerEnter={refresh}
      onPointerDown={refresh}
      onFocus={refresh}
      onContextMenu={refresh}
      data-version-switch={target}
    >
      {label}
    </a>
  );
}
