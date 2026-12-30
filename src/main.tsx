import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider, useLanguage } from "./features/i18n";
import { VersionRoot, type VersionLoaders } from "./features/version-switch";

// Stable module-level loaders: each version (and its CSS/vendors) is a lazy chunk.
const loaders: VersionLoaders = {
  "2027": () => import("./versions/modern"),
  "2026": () => import("./versions/classic"),
};

function Root() {
  const { t } = useLanguage();

  return (
    <VersionRoot
      loaders={loaders}
      labels={{ toClassic: t("versionSwitch.toClassic"), toModern: t("versionSwitch.toModern") }}
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LanguageProvider>
      <Root />
    </LanguageProvider>
  </StrictMode>
);
