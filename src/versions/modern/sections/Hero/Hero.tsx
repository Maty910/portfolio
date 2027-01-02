import { useCallback, useLayoutEffect, useRef, type MutableRefObject } from "react";
import { getProfile } from "../../../../content/profile";
import { useLanguage } from "../../../../features/i18n";
import { ThreadLink } from "../../design-system/primitives";
import { heroLayout } from "../../engine/layouts";
import { heroStore } from "../../engine/layouts/hero";
import { useInvalidate, useRuntime, useThreadSection } from "../../engine/hooks";
import { strings } from "../../i18n";
import { SKIP_INTRO_EVENT } from "../../engine/events";
import styles from "./Hero.module.css";

export interface HeroProps {
  /** Filled with the name line elements; the engine reads them for the intro weave mask. */
  readonly nameLines: MutableRefObject<HTMLElement[]>;
}

export function Hero({ nameLines }: HeroProps) {
  const { lang } = useLanguage();
  const profile = getProfile(lang);
  const t = strings[lang];
  const { intro } = useRuntime();
  const sectionRef = useThreadSection({ id: "top", layout: heroLayout, progress: "exit" });
  const words = profile.name.split(" ");
  const section = useRef<HTMLElement | null>(null);
  const setSection = useCallback(
    (node: HTMLElement | null) => {
      section.current = node;
      sectionRef(node);
    },
    [sectionRef]
  );
  const invalidate = useInvalidate();

  // Where the name sits, so short phones can dim the threads behind it (see `heroShade`).
  useLayoutEffect(() => {
    const el = section.current;
    if (!el) return undefined;
    const measure = (): void => {
      const lines = nameLines.current.map((line) => line.getBoundingClientRect());
      if (lines.length === 0) return;
      const base = el.getBoundingClientRect().top;
      heroStore.name = {
        left: Math.min(...lines.map((r) => r.left)),
        top: Math.min(...lines.map((r) => r.top)) - base,
        right: Math.max(...lines.map((r) => r.right)),
        bottom: Math.max(...lines.map((r) => r.bottom)) - base,
      };
      invalidate();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    void document.fonts?.ready.then(measure);
    return () => {
      ro.disconnect();
      heroStore.name = null;
    };
  }, [nameLines, invalidate, lang]);
  const playing = intro === "pending" || intro === "playing";

  return (
    <section id="top" ref={setSection} className={styles.hero} data-intro={intro}>
      <div className={styles.inner}>
        <h1 className={styles.name}>
          {words.map((word, i) => (
            <span
              key={word}
              className={styles.line}
              ref={(node) => {
                if (node) nameLines.current[i] = node;
              }}
            >
              {word}
            </span>
          ))}
        </h1>

        <div className={styles.meta}>
          <p
            className={`${styles.role} ${styles.reveal}`}
            style={{ "--i": 0 } as React.CSSProperties}
          >
            {profile.role}
          </p>
          <p
            className={`${styles.tagline} ${styles.reveal}`}
            style={{ "--i": 1 } as React.CSSProperties}
          >
            {profile.tagline}
          </p>
        </div>

        <div className={styles.actions}>
          <div className={`${styles.reveal}`} style={{ "--i": 2 } as React.CSSProperties}>
            <ThreadLink variant="primary" href="#projects">
              {t.hero.projects}
            </ThreadLink>
          </div>
          <div className={`${styles.reveal}`} style={{ "--i": 3 } as React.CSSProperties}>
            <ThreadLink href={encodeURI(profile.cv)} download>
              {t.hero.cv}
            </ThreadLink>
          </div>
          <div className={`${styles.reveal}`} style={{ "--i": 4 } as React.CSSProperties}>
            <ThreadLink href="#contact">{t.hero.contact}</ThreadLink>
          </div>
          <p
            className={`${styles.availability} ${styles.reveal}`}
            style={{ "--i": 5 } as React.CSSProperties}
          >
            <span className={styles.live} aria-hidden="true" />
            {profile.availability}
          </p>
        </div>
      </div>

      {playing ? (
        <button
          type="button"
          className={styles.skip}
          onClick={() => window.dispatchEvent(new Event(SKIP_INTRO_EVENT))}
        >
          {t.skipIntro}
        </button>
      ) : null}
    </section>
  );
}
