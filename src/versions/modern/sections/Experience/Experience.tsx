import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { computeDuration } from "../../../../application/duration";
import { getContent } from "../../../../content";
import type { Experience as Job, Locale } from "../../../../domain";
import { useLanguage } from "../../../../features/i18n";
import { KineticText } from "../../design-system/KineticText";
import { SectionHeading } from "../../design-system/primitives";
import { useEngine, useThreadSection } from "../../engine/hooks";
import {
  createMeasuredExperienceLayout,
  type ExperienceMetrics,
  type JobSpan,
} from "../../engine/layouts/experience";
import { strings } from "../../i18n";
import { experienceStrings, type ExperienceStrings } from "./strings";
import {
  currentYearMonth,
  dedupeFacts,
  findPromotion,
  formatYearMonth,
  monthsInclusive,
  sortByStartDesc,
  splitHighlights,
  splitPromotion,
  yearMarks,
} from "./timeline";
import styles from "./Experience.module.css";

/** Highlights shown at once; the rest sit behind a native disclosure. */
const MAX_SHOWN = 4;
/** Year graduations only fit on bars at least this many months long. */
const YEAR_LABELS_FROM_MONTHS = 12;

interface Vars extends CSSProperties {
  "--months"?: number;
  "--o"?: number;
}

/**
 * Reads the DOM geometry the thread layout needs. Runs on mount, on resize of the section and when
 * fonts settle: never per frame. All y values are relative to the section's top.
 */
function measure(section: HTMLElement): ExperienceMetrics | null {
  const rail = section.querySelector<HTMLElement>("[data-rail-mark]");
  const peel = section.querySelector<HTMLElement>("[data-peel-mark]");
  const now = section.querySelector<HTMLElement>("[data-now]");
  const items = section.querySelectorAll<HTMLElement>("[data-job]");
  if (!rail || !peel || !now || items.length === 0) return null;

  const base = section.getBoundingClientRect();
  const centerX = (el: HTMLElement): number => {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2;
  };
  const nowRect = now.getBoundingClientRect();

  const jobs: JobSpan[] = Array.from(items, (el) => {
    const r = el.getBoundingClientRect();
    const promo = el.querySelector<HTMLElement>("[data-promo]")?.getBoundingClientRect();
    return {
      top: r.top - base.top,
      bottom: r.bottom - base.top,
      live: el.dataset.live === "true",
      promoY: promo ? promo.top + promo.height / 2 - base.top : undefined,
    };
  });

  return {
    height: base.height,
    railX: centerX(rail),
    peelX: centerX(peel),
    nowY: nowRect.top + nowRect.height / 2 - base.top,
    jobs,
  };
}

export function Experience() {
  const { lang } = useLanguage();
  const x = experienceStrings[lang];
  const title = strings[lang].experience.title;
  const core = useEngine();
  const jobs = useMemo(() => sortByStartDesc(getContent(lang).experience), [lang]);
  const [now] = useState(() => new Date());

  const sectionEl = useRef<HTMLElement | null>(null);
  const [measured] = useState(createMeasuredExperienceLayout);
  const register = useThreadSection({
    id: "experience",
    layout: measured.layout,
    progress: "track",
  });
  const setSection = useCallback(
    (node: HTMLElement | null) => {
      sectionEl.current = node;
      register(node);
    },
    [register]
  );

  useEffect(() => {
    const section = sectionEl.current;
    if (!section) return undefined;
    const read = (): void => {
      measured.setMetrics(measure(section));
      core?.wake();
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(section);
    void document.fonts?.ready.then(read);
    return () => {
      observer.disconnect();
      measured.setMetrics(null);
    };
  }, [core, measured, jobs]);

  const running = jobs.filter((job) => job.end === null);

  return (
    <section
      id="experience"
      ref={setSection}
      className={styles.experience}
      aria-labelledby="experience-title"
    >
      <span className={styles.railMark} data-rail-mark aria-hidden="true" />
      <span className={styles.peelMark} data-peel-mark aria-hidden="true" />

      <header className={`${styles.row} ${styles.head}`}>
        <div className={styles.headBody}>
          <SectionHeading id="experience-title">{title}</SectionHeading>
          <p className={styles.lead}>{x.lead}</p>
        </div>
      </header>

      <div className={`${styles.row} ${styles.nowRow}`} data-now>
        <span className={styles.nowBead} aria-hidden="true" />
        <p className={styles.nowText}>
          <span className={styles.nowWord}>{x.now}</span>
          <span className={styles.nowRunning}>{x.running}</span>
          <span className={styles.nowJobs}>
            {running.map((job) => (
              <a key={job.id} href={`#job-${job.id}`} className={styles.nowJob}>
                {job.company}
              </a>
            ))}
          </span>
        </p>
      </div>

      <ol className={styles.jobs} aria-label={x.listLabel}>
        {jobs.map((job) => (
          <li key={job.id} className={`${styles.row} ${styles.item}`}>
            <JobCard job={job} lang={lang} x={x} now={now} />
          </li>
        ))}
      </ol>
    </section>
  );
}

interface JobCardProps {
  readonly job: Job;
  readonly lang: Locale;
  readonly x: ExperienceStrings;
  readonly now: Date;
}

function JobCard({ job, lang, x, now }: JobCardProps) {
  const live = job.end === null;
  const months = monthsInclusive(job.start, job.end, now);
  const duration = computeDuration(
    formatYearMonth(job.start, "en"),
    job.end ? formatYearMonth(job.end, "en") : "Present",
    lang,
    x.duration
  );
  const promotion = findPromotion(job);
  const { shown, hidden } = splitHighlights(job.highlights, MAX_SHOWN);
  const marks = months >= YEAR_LABELS_FROM_MONTHS ? yearMarks(job.start, months) : [];

  const renderHighlight = (text: string, index: number) => {
    if (promotion?.highlight === index) {
      const { lead, rest } = splitPromotion(text);
      return (
        <li key={index} className={styles.promo} data-promo>
          <p className={styles.promoLead}>{lead || text}</p>
          {lead ? <p className={styles.promoRest}>{rest}</p> : null}
        </li>
      );
    }
    return (
      <li key={index} className={styles.highlight}>
        {text}
      </li>
    );
  };

  return (
    <article
      id={`job-${job.id}`}
      className={styles.job}
      aria-label={job.company}
      data-job={job.id}
      data-live={live}
    >
      <h3 className={styles.company}>
        <KineticText>
          {job.companyUrl ? (
            <a
              href={job.companyUrl}
              target="_blank"
              rel="noreferrer"
              className={styles.companyLink}
            >
              {job.company}
              <span className={styles.sr}> ({x.opensNewTab})</span>
            </a>
          ) : (
            job.company
          )}
        </KineticText>
      </h3>
      <p className={styles.role}>{job.position}</p>

      <p className={styles.when}>
        <time dateTime={job.start} className={styles.date}>
          {formatYearMonth(job.start, lang)}
        </time>
        <span className={styles.sr}> {x.to} </span>
        <span
          className={styles.span}
          data-live={live}
          style={{ "--months": months } as Vars}
          aria-hidden="true"
        >
          {marks.map((mark) => (
            <span key={mark.year} className={styles.year} style={{ "--o": mark.offset } as Vars}>
              {mark.year}
            </span>
          ))}
          <span className={styles.end} />
        </span>
        <time dateTime={job.end ?? currentYearMonth(now)} className={styles.date}>
          {job.end ? formatYearMonth(job.end, lang) : x.present}
        </time>
        <span className={styles.duration}>{duration}</span>
      </p>

      <ul className={styles.facts}>
        {dedupeFacts([
          x.employment[job.employmentType],
          x.workMode[job.workMode],
          job.location,
        ]).map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>

      <p className={styles.summary}>{job.summary}</p>

      <ul className={styles.highlights}>{shown.map((text, i) => renderHighlight(text, i))}</ul>
      {hidden.length > 0 ? (
        <details className={styles.more}>
          <summary className={styles.moreSummary}>
            <span className={styles.moreClosed}>{x.more(hidden.length)}</span>
            <span className={styles.moreOpen}>{x.less}</span>
          </summary>
          <ul className={styles.highlights}>
            {hidden.map((text, i) => renderHighlight(text, shown.length + i))}
          </ul>
        </details>
      ) : null}

      <ul className={styles.tech}>
        {job.technologies.map((tech) => (
          <li key={tech}>{tech}</li>
        ))}
      </ul>

      <p className={styles.since} aria-hidden="true">
        {x.since} {formatYearMonth(job.start, lang)}
      </p>
    </article>
  );
}
