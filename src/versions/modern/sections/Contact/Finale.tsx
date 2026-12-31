import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import { getContent } from "../../../../content";
import { useLanguage } from "../../../../features/i18n";
import { REPLAY_INTRO_EVENT } from "../../engine/events";
import { finaleLayout } from "../../engine/layouts/contact";
import { useFrame, useThreadSection } from "../../engine/hooks";
import { progressOf } from "../../engine/scene";
import { strings } from "../../i18n";
import { getCommitCount } from "../../lib/buildInfo";
import { contactStrings } from "./strings";
import styles from "./Finale.module.css";

interface Reveal extends CSSProperties {
  "--at": number;
}

const at = (value: number): Reveal => ({ "--at": value });

const TYPEFACES = ["Anybody", "Instrument Sans", "Martian Mono"] as const;

function ArrowUp() {
  return (
    <svg className={styles.arrow} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 21V4M5 11l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/**
 * The last screen of the page and its footer: the knot lets go and the threads spread back into
 * the hero's field, so the end of the page is its beginning (the layout ends exactly on the hero's
 * first frame). "Back to the start" is the way back in; the colophon ties the credits to the idea.
 */
export function Finale() {
  const { lang } = useLanguage();
  const { profile } = getContent(lang);
  const t = contactStrings[lang].finale;
  const modern = strings[lang].footer;
  const ref = useRef<HTMLElement | null>(null);
  const sectionRef = useThreadSection({ id: "finale", layout: finaleLayout, progress: "enter" });
  const commits = getCommitCount();
  // Computed once per mount (the copyright year is never hard-coded).
  const [year] = useState(() => new Date().getFullYear());
  const lastT = useRef(-1);

  useFrame((frame) => {
    const el = ref.current;
    if (!el) return;
    const index = frame.sections.findIndex((s) => s.id === "finale");
    const progress = Math.round(progressOf(frame.scene, index) * 1000) / 1000;
    if (progress === lastT.current) return;
    lastT.current = progress;
    el.style.setProperty("--t", progress.toFixed(3));
  });

  return (
    <footer
      id="finale"
      ref={(node) => {
        ref.current = node;
        sectionRef(node);
      }}
      className={styles.finale}
      aria-label={t.label}
    >
      <div className={styles.inner}>
        <div className={`${styles.back} ${styles.fade}`} style={at(0.18)}>
          <a
            className={styles.backLink}
            href="#top"
            onClick={() => window.dispatchEvent(new Event(REPLAY_INTRO_EVENT))}
          >
            {/* The arrow rides the last line of the label, however it wraps. */}
            {t.back}
            {"\u00A0"}
            <ArrowUp />
          </a>
          <p className={styles.backHint}>{t.backHint}</p>
        </div>

        <div className={styles.colophon}>
          <h2 className={styles.srOnly}>{t.colophon}</h2>
          <dl className={styles.columns}>
            <div className={`${styles.column} ${styles.fade}`} style={at(0.36)}>
              <dt>{t.builtWith}</dt>
              <dd>
                <ul className={styles.stack}>
                  {t.stack.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <span>{t.engine}</span>
              </dd>
            </div>

            <div className={`${styles.column} ${styles.fade}`} style={at(0.46)}>
              <dt>{t.typefaces}</dt>
              <dd>
                <ul className={styles.stack}>
                  {TYPEFACES.map((face) => (
                    <li key={face}>{face}</li>
                  ))}
                </ul>
                <span>{t.typefaceNote}</span>
              </dd>
            </div>

            <div className={`${styles.column} ${styles.fade}`} style={at(0.56)}>
              <dt>{t.process}</dt>
              <dd>
                <a className={styles.process} href="#how">
                  {t.processLink}
                </a>
                {commits !== null ? (
                  <span className={styles.mono}>{modern.commits(commits)}</span>
                ) : null}
              </dd>
            </div>
          </dl>

          <p className={`${styles.legal} ${styles.fade}`} style={at(0.66)}>
            <span>{t.legal(year, profile.name)}</span>
            <span>{modern.made}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
