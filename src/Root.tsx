import { useLanguage } from "./features/i18n";
import { VersionRoot, type VersionLoaders } from "./features/version-switch";

// Stable module-level loaders: each version (and its CSS/vendors) is a lazy chunk.
const loaders: VersionLoaders = {
  "2027": () => import("./versions/modern"),
  "2026": () => import("./versions/classic"),
};

/** The app: the active site version, with the version switch labelled in the current language. */
export function Root() {
  const { t } = useLanguage();

  return (
    <VersionRoot
      loaders={loaders}
      labels={{ toClassic: t("versionSwitch.toClassic"), toModern: t("versionSwitch.toModern") }}
    />
  );
}
