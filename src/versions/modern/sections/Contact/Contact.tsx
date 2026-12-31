import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { getContent } from "../../../../content";
import { useLanguage } from "../../../../features/i18n";
import { KineticText } from "../../design-system/KineticText";
import {
  contactLayout,
  contactStaticLayout,
  setKnotAnchor,
  setKnotTension,
} from "../../engine/layouts/contact";
import { useEngine, useFrame, useReducedMotion, useThreadSection } from "../../engine/hooks";
import { progressOf } from "../../engine/scene";
import { browserCopyEnv, copyText, type CopyResult } from "./clipboard";
import { combineTension, COPY_TOTAL_MS, stepHover, tensionAt } from "./knotMotion";
import { revealTimes, splitEmail } from "./reveal";
import { contactStrings } from "./strings";
import { useLocalTime } from "./useLocalTime";
import styles from "./Contact.module.css";

type CopyState = "idle" | CopyResult;

interface Reveal extends CSSProperties {
  "--at": number;
}

const at = (value: number): Reveal => ({ "--at": value });

/** Mutable animation state: lives in a ref, never in React state (it changes every frame). */
interface KnotMotionState {
  copyStart: number;
  hover: number;
  hoverTarget: number;
  lastTension: number;
  lastT: number;
}

function Chars({ text, offset, times }: { text: string; offset: number; times: number[] }) {
  return (
    <>
      {Array.from(text).map((char, i) => (
        <span key={offset + i} className={styles.ch} style={at(times[offset + i])}>
          {char}
        </span>
      ))}
    </>
  );
}

function ExternalArrow() {
  return (
    <svg className={styles.arrow} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M3 9 9 3M4.5 3H9v4.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

/**
 * Contact: the whole thread field is drawn into a knot that ties itself around the "@" of the
 * email, which is a giant, real `mailto:` link. "Copy email" tightens the knot (260 ms, power4.out)
 * and releases it (700 ms, soft elastic). Everything the threads do is decorative; the content is
 * plain HTML and fully usable without any of the motion.
 */
export function Contact() {
  const { lang } = useLanguage();
  const { profile } = getContent(lang);
  const t = contactStrings[lang].contact;
  const core = useEngine();
  const reduced = useReducedMotion();
  const sectionRef = useThreadSection({
    id: "contact",
    // Reduced motion: the knot is simply tied, whatever the scroll position.
    layout: reduced ? contactStaticLayout : contactLayout,
    progress: "pinned",
  });
  const stageRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLAnchorElement>(null);
  const atRef = useRef<HTMLSpanElement>(null);
  const domainRef = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const motion = useRef<KnotMotionState>({
    copyStart: -1,
    hover: 0,
    hoverTarget: 0,
    lastTension: 0,
    lastT: -1,
  });
  const [copy, setCopy] = useState<CopyState>("idle");
  const time = useLocalTime(profile.utcOffset);

  const parts = splitEmail(profile.email);
  const times = useMemo(
    () => revealTimes(profile.email.length, parts.local.length),
    [profile.email, parts.local.length]
  );
  const linkedin = profile.socials.find((s) => s.network === "linkedin");
  const github = profile.socials.find((s) => s.network === "github");

  // Where the knot ties: the centre of the "@", in the stage's (= pinned viewport's) coordinates.
  // Measured on mount, on resize and when fonts land: never per frame.
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const mark = atRef.current;
    if (!stage || !mark) return;
    if (motion.current.copyStart >= 0) return; // the email is mid-squeeze: wait for rest
    const s = stage.getBoundingClientRect();
    const r = mark.getBoundingClientRect();
    if (r.height < 8) return;
    const domain = domainRef.current?.getBoundingClientRect();
    setKnotAnchor({
      x: r.left - s.left + r.width / 2,
      y: r.top - s.top + r.height / 2,
      size: r.height,
      // On phones the domain wraps to a second line (CSS container query).
      stacked: domain !== undefined && domain.top >= r.top + r.height * 0.5,
    });
    core?.wake();
  }, [core]);

  useLayoutEffect(() => {
    measure();
    const stage = stageRef.current;
    if (!stage) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    void document.fonts?.ready.then(measure);
    return () => {
      observer.disconnect();
      setKnotAnchor(null);
      setKnotTension(0);
    };
  }, [measure, lang]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // One CSS variable drives the reveal of everything (reversible, no triggers); the copy/hover
  // motion is sampled here once per frame and only while it is alive.
  useFrame((frame) => {
    const stage = stageRef.current;
    if (!stage) return false;
    const m = motion.current;

    const index = frame.sections.findIndex((s) => s.id === "contact");
    const progress = Math.round(progressOf(frame.scene, index) * 1000) / 1000;
    if (progress !== m.lastT) {
      m.lastT = progress;
      stage.style.setProperty("--t", progress.toFixed(3));
    }

    if (frame.reduced) return false;
    const now = performance.now();
    let copyTension = 0;
    if (m.copyStart >= 0) {
      const elapsed = now - m.copyStart;
      if (elapsed >= COPY_TOTAL_MS) m.copyStart = -1;
      else copyTension = tensionAt(elapsed);
    }
    m.hover = stepHover(m.hover, m.hoverTarget, frame.dt);
    if (Math.abs(m.hover - m.hoverTarget) < 0.002) m.hover = m.hoverTarget;
    const tension = combineTension(copyTension, m.hover);
    if (Math.abs(tension - m.lastTension) > 0.0005) {
      m.lastTension = tension;
      setKnotTension(tension);
      const email = emailRef.current;
      if (email) email.style.transform = `scale(${(1 - 0.018 * tension).toFixed(4)})`;
    }
    return m.copyStart >= 0 || m.hover !== m.hoverTarget;
  });

  const pull = (target: number) => (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse" || reduced) return;
    motion.current.hoverTarget = target;
    core?.wake();
  };

  const onCopy = (): void => {
    if (!reduced) {
      motion.current.copyStart = performance.now();
      core?.wake();
    }
    void copyText(
      profile.email,
      browserCopyEnv(() => emailRef.current)
    ).then((result) => {
      setCopy(result);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopy("idle"), result === "copied" ? 2400 : 7000);
    });
  };

  const status =
    copy === "copied"
      ? t.copiedStatus(profile.email)
      : copy === "selected"
        ? t.selectedStatus
        : copy === "failed"
          ? t.failedStatus(profile.email)
          : "";

  return (
    <section
      id="contact"
      ref={sectionRef}
      className={styles.contact}
      aria-labelledby="contact-title"
    >
      <div ref={stageRef} className={styles.stage}>
        <header className={styles.head}>
          <h2 id="contact-title" className={styles.title}>
            <KineticText>{t.title}</KineticText>
          </h2>
          <p className={`${styles.lead} ${styles.fade}`} style={at(0.08)}>
            {t.lead}
          </p>
        </header>

        <address className={styles.address}>
          <div className={styles.emailZone}>
            <a
              ref={emailRef}
              className={styles.email}
              href={`mailto:${profile.email}`}
              aria-label={t.emailLink(profile.email)}
              onPointerEnter={pull(1)}
              onPointerLeave={pull(0)}
            >
              <span className={styles.local} aria-hidden="true">
                <Chars text={parts.local} offset={0} times={times} />
                <span ref={atRef} className={styles.atMark}>
                  <Chars text={parts.at} offset={parts.local.length} times={times} />
                </span>
              </span>
              <span ref={domainRef} className={styles.domain} aria-hidden="true">
                <Chars text={parts.domain} offset={parts.local.length + 1} times={times} />
              </span>
            </a>
          </div>

          <div className={styles.details}>
            <div className={`${styles.actions} ${styles.fade}`} style={at(0.42)}>
              <button
                type="button"
                className={styles.copy}
                onClick={onCopy}
                onPointerEnter={pull(1)}
                onPointerLeave={pull(0)}
              >
                <span className={styles.copyLabel}>
                  <span data-on={copy !== "copied"}>{t.copy}</span>
                  <span data-on={copy === "copied"}>{t.copied}</span>
                </span>
                <span className={styles.bead} aria-hidden="true" />
              </button>
              <p className={styles.status} role="status" aria-live="polite" data-kind={copy}>
                {status}
              </p>
            </div>

            <ul
              className={`${styles.links} ${styles.fade}`}
              style={at(0.47)}
              aria-label={t.linksLabel}
            >
              {linkedin ? (
                <li>
                  <a
                    className={styles.link}
                    href={linkedin.url}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {t.linkedin}
                    <ExternalArrow />
                    <span className={styles.srOnly}> ({t.newTab})</span>
                  </a>
                </li>
              ) : null}
              {github ? (
                <li>
                  <a
                    className={styles.link}
                    href={github.url}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {t.github}
                    <ExternalArrow />
                    <span className={styles.srOnly}> ({t.newTab})</span>
                  </a>
                </li>
              ) : null}
              <li>
                <a className={styles.link} href={encodeURI(profile.cv)} download>
                  {t.cv}
                </a>
              </li>
            </ul>

            <dl
              className={`${styles.facts} ${styles.fade}`}
              style={at(0.52)}
              aria-label={t.factsLabel}
            >
              <div>
                <dt>{t.where}</dt>
                <dd>{profile.location}</dd>
              </div>
              <div>
                <dt>{t.localTime}</dt>
                <dd className={styles.clock}>
                  <time dateTime={time}>{time}</time> <span className={styles.utc}>{t.utc}</span>
                </dd>
              </div>
              <div>
                <dt>{t.status}</dt>
                <dd className={styles.available}>
                  <span className={styles.live} aria-hidden="true" />
                  {profile.availability}
                </dd>
              </div>
            </dl>
          </div>
        </address>
      </div>
    </section>
  );
}
