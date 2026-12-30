import type { MouseEvent } from "react";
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

export function VersionSwitch({
  version,
  onSwitch,
  labels,
}: VersionSwitchProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const target: SiteVersion = version === "2027" ? "2026" : "2027";
  const label = target === "2026" ? text.toClassic : text.toModern;
  const href = buildVersionUrl(target, window.location);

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
      data-version-switch={target}
    >
      {label}
    </a>
  );
}
