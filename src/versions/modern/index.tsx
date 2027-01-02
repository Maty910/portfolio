import { useEffect, useRef } from "react";
import { useLanguage } from "../../features/i18n";
import "./design-system/fonts.css";
import "./design-system/tokens.css";
import "./design-system/globals.css";
import { ThreadsStage } from "./engine/ThreadsStage";
import { EngineProvider } from "./engine/EngineProvider";
import { strings } from "./i18n";
import { DeferredSection } from "./layout/DeferredSection";
import { LazySections } from "./layout/lazySections";
import { Nav } from "./layout/Nav";
import { useLazyGate } from "./layout/useLazyGate";
import { useVersionPillVisibility } from "./layout/useVersionPillVisibility";
import { Hero } from "./sections/Hero/Hero";
import { HowIWork } from "./sections/HowIWork/HowIWork";
import styles from "./modern.module.css";

/** The browser chrome follows the page: HILOS is always dark, whatever the OS scheme. */
function useThemeColor(): void {
  useEffect(() => {
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const previous = metas.map((meta) => meta.content);
    for (const meta of metas) meta.content = "#07050f";
    return () =>
      metas.forEach((meta, i) => {
        meta.content = previous[i];
      });
  }, []);
}

/** Themes the global version pill (rendered by VersionRoot) while this version is mounted. */
function useVersionPillTheme(): void {
  useEffect(() => {
    const root = document.documentElement;
    const vars: ReadonlyArray<readonly [string, string]> = [
      ["--vs-bg", "oklch(0.17 0.03 290 / 0.92)"],
      ["--vs-fg", "oklch(0.98 0.023 98)"],
      ["--vs-border", "oklch(0.541 0.247 293 / 0.75)"],
      ["--vs-fallback-bg", "oklch(0.13 0.02 290)"],
    ];
    const previous = vars.map(([name]) => root.style.getPropertyValue(name));
    for (const [name, value] of vars) root.style.setProperty(name, value);
    root.dataset.hilos = "";
    return () => {
      vars.forEach(([name], i) => {
        if (previous[i]) root.style.setProperty(name, previous[i]);
        else root.style.removeProperty(name);
      });
      delete root.dataset.hilos;
    };
  }, []);
}

function Page() {
  const { lang } = useLanguage();
  const t = strings[lang];
  const nameLines = useRef<HTMLElement[]>([]);
  const gate = useLazyGate();
  useVersionPillTheme();
  useThemeColor();
  useVersionPillVisibility();

  return (
    <div className={`hilos ${styles.root}`}>
      <a className={styles.skip} href="#main">
        {t.skip}
      </a>
      <ThreadsStage getNameLines={() => nameLines.current} />
      <Nav />
      <main id="main">
        <Hero nameLines={nameLines} />
        <HowIWork />
        <DeferredSection id="projects" gate={gate} Section={LazySections.projects} />
        <DeferredSection id="experience" gate={gate} Section={LazySections.experience} />
        <DeferredSection id="skills" gate={gate} Section={LazySections.skills} />
        <DeferredSection id="contact" gate={gate} Section={LazySections.contact} />
      </main>
      <DeferredSection id="finale" gate={gate} Section={LazySections.finale} />
    </div>
  );
}

export default function ModernApp() {
  return (
    <EngineProvider>
      <Page />
    </EngineProvider>
  );
}
