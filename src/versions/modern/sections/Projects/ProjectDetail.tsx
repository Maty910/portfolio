import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
} from "react";
import { useLanguage } from "../../../../features/i18n";
import type { Project } from "../../../../domain";
import { projectsStore } from "../../engine/layouts/projects";
import { useEngine } from "../../engine/hooks";
import { Cover } from "./Cover";
import { dimPage, flushFadeBack, trapTab } from "./dialog";
import { ProjectLinks, Stack } from "./ProjectItem";
import { projectsStrings } from "./strings";
import { coverImage, displayFor, displayName, metaLine } from "./viewModel";
import itemStyles from "./ProjectItem.module.css";
import styles from "./ProjectDetail.module.css";

export interface ProjectDetailProps {
  readonly project: Project;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly root: HTMLElement;
  /** Called after the lane anchors were measured, so the thread is redrawn along them. */
  readonly onAnchors: () => void;
  /** The link that opened the layer; focus goes back to it on close. */
  readonly originRef: MutableRefObject<HTMLElement | null>;
  readonly reducedMotion: boolean;
}

interface IndexStyle extends CSSProperties {
  "--i": number;
}
const at = (i: number): IndexStyle => ({ "--i": i });

/**
 * The project's thread forks from the list into three lanes (context / decisions / outcome). This
 * is an HTML layer over the same canvas: the page behind fades, the thread stays. Real dialog:
 * labelled, Esc closes, Tab is trapped, focus returns to where it came from.
 */
export function ProjectDetail({
  project,
  open,
  onClose,
  root,
  onAnchors,
  originRef,
  reducedMotion,
}: ProjectDetailProps) {
  const { lang } = useLanguage();
  const t = projectsStrings[lang];
  const engine = useEngine();
  const layerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [entered, setEntered] = useState(false);
  const display = displayFor(project);
  const name = displayName(display);
  const image = coverImage(project);
  const official = project.title.trim().toLowerCase() !== name.toLowerCase();
  const gallery = project.images.slice(1);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Where the three lanes are: measured from the lane rows, so the threads run along them.
  const measure = useCallback(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    // offsetTop ignores the entry transform, so the lanes are placed where the rows will rest.
    const base = sheet.getBoundingClientRect().top;
    const rows = Array.from(sheet.querySelectorAll<HTMLElement>("[data-lane]")).map(
      (el) => base + el.offsetTop
    );
    const rail = root.querySelector<HTMLElement>("[data-rail]")?.getBoundingClientRect().left;
    if (rows.length === 3 && rail !== undefined) {
      projectsStore.detail = { rows: [rows[0], rows[1], rows[2]], railX: rail };
      onAnchors();
      engine?.wake();
    }
  }, [engine, root, onAnchors]);

  useLayoutEffect(() => {
    measure();
    const sheet = sheetRef.current;
    if (!sheet) return undefined;
    const ro = new ResizeObserver(() => measure());
    ro.observe(sheet);
    window.addEventListener("resize", measure, { passive: true });
    void document.fonts?.ready.then(measure);
    // Phones: each lane sits beside its section, so the anchors follow the dialog's own scroll.
    const scroller = sheet.parentElement;
    const onScroll = (): void => {
      if (window.matchMedia("(max-width: 759px)").matches) measure();
    };
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller?.removeEventListener("scroll", onScroll);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, lang]);

  useEffect(
    () => () => {
      projectsStore.detail = null;
    },
    []
  );

  // Dialog behaviour while open.
  useEffect(() => {
    const layer = layerRef.current;
    if (!open || !layer) return undefined;
    const stage = root.querySelector("canvas");
    const originEl = originRef.current;
    const restore = dimPage(root, layer, stage ? [stage] : [], reducedMotion ? 1 : 280);
    layer.focus({ preventScroll: true });
    const previousTitle = document.title;
    document.title = `${name} · ${t.detail.titleSuffix}`;

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        onClose();
        return;
      }
      trapTab(event, layer);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      document.title = previousTitle;
      restore();
      const target =
        originEl && document.contains(originEl)
          ? originEl
          : root.querySelector<HTMLElement>(`a[data-slug="${project.slug}"]`);
      target?.focus({ preventScroll: true });
    };
  }, [open, root, onClose, originRef, project.slug, name, t.detail.titleSuffix, reducedMotion]);

  // Declared AFTER the dialog effect on purpose: on unmount React runs a component's cleanups in
  // order, so this one runs after `restore()` and ends the fade-back timers it just started. They
  // would otherwise outlive the section (e.g. switching to 2026 with a project open).
  useEffect(() => () => flushFadeBack(root), [root]);

  const state = !open ? "closing" : entered ? "open" : "opening";

  return (
    <div
      ref={layerRef}
      className={styles.layer}
      data-state={state}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <div className={styles.scroller}>
        <div ref={sheetRef} className={styles.sheet}>
          <header className={styles.top}>
            <div className={styles.heading} style={at(0)}>
              <h2
                id={titleId}
                className={styles.title}
                style={{ "--wide-em": display.wideEm } as CSSProperties}
              >
                {display.lines.map((line, i) => (
                  <span key={line} className={styles.line}>
                    {line}
                    {i < display.lines.length - 1 ? " " : ""}
                  </span>
                ))}
              </h2>
              {official ? <p className={styles.official}>{project.title}</p> : null}
              <p className={styles.summary}>{project.summary}</p>
              <p className={itemStyles.meta}>{metaLine(project, t)}</p>
              <Stack items={project.technologies} />
            </div>
            <div className={`${itemStyles.media} ${styles.cover}`} style={at(1)}>
              {image ? (
                <img
                  src={image.src}
                  width={image.width}
                  height={image.height}
                  alt={t.shot(project.title)}
                  decoding="async"
                />
              ) : (
                <Cover slug={project.slug} />
              )}
            </div>
          </header>

          <div className={styles.lanes}>
            <section
              className={styles.lane}
              data-lane="context"
              aria-labelledby={`${titleId}-c`}
              style={at(2)}
            >
              <h3 id={`${titleId}-c`} className={styles.laneLabel}>
                {t.detail.context}
              </h3>
              <p className={styles.body}>{project.description}</p>
            </section>

            <section
              className={styles.lane}
              data-lane="decisions"
              aria-labelledby={`${titleId}-d`}
              style={at(3)}
            >
              <h3 id={`${titleId}-d`} className={styles.laneLabel}>
                {t.detail.decisions}
              </h3>
              <ul className={styles.decisions}>
                {project.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </section>

            <section
              className={styles.lane}
              data-lane="outcome"
              aria-labelledby={`${titleId}-o`}
              style={at(4)}
            >
              <h3 id={`${titleId}-o`} className={styles.laneLabel}>
                {t.detail.outcome}
              </h3>
              <div className={styles.outcome}>
                <p className={itemStyles.meta}>{metaLine(project, t)}</p>
                <ProjectLinks project={project} t={t} />
              </div>
            </section>
          </div>

          {gallery.length > 0 ? (
            <ul className={styles.gallery} aria-label={t.detail.gallery} style={at(5)}>
              {gallery.map((img) => (
                <li key={img.src}>
                  <img
                    src={img.src}
                    width={img.width}
                    height={img.height}
                    alt={t.shot(project.title)}
                    loading="lazy"
                    decoding="async"
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <button type="button" className={styles.close} onClick={onClose}>
        <span>{t.detail.close}</span>
        <span className={styles.x} aria-hidden="true" />
      </button>
    </div>
  );
}
