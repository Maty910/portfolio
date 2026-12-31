import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider, useLanguage } from "./features/i18n";
import {
  localVersionStore,
  resolveVersion,
  VersionRoot,
  type VersionLoaders,
} from "./features/version-switch";
// Hashed asset URL of the 2027 display face (the hero name is the LCP element).
import anybodyUrl from "./versions/modern/design-system/fonts/anybody-latin-wdth.woff2?url";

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

/**
 * Warm the 2027 display font while the version chunk is still loading. Only when 2027 will actually
 * render (so /v/2026 never preloads something it will not use), and from here rather than from
 * index.html because only the bundler knows the hashed URL. The CSS @font-face resolves to the same
 * URL, so the preload is consumed by the hero name (fonts are CORS-fetched: `crossorigin` matters).
 */
function preloadDisplayFont(): void {
  const version = resolveVersion({
    pathname: window.location.pathname,
    search: window.location.search,
    stored: localVersionStore.read(),
  });
  document.documentElement.dataset.siteVersion = version;
  if (version !== "2027") return;
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "font";
  link.type = "font/woff2";
  link.crossOrigin = "anonymous";
  link.href = anybodyUrl;
  document.head.append(link);
}

preloadDisplayFont();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LanguageProvider>
      <Root />
    </LanguageProvider>
  </StrictMode>
);
