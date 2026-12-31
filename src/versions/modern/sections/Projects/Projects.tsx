import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { getContent } from "../../../../content";
import { useLanguage } from "../../../../features/i18n";
import { SectionHeading } from "../../design-system/primitives";
import { FOCUS_LINE, projectsLayout, projectsStore } from "../../engine/layouts/projects";
import { useEngine, useFrame, useReducedMotion, useThreadSection } from "../../engine/hooks";
import { measureProjects } from "./measure";
import { ProjectDetail } from "./ProjectDetail";
import { ProjectFeature, ProjectRow } from "./ProjectItem";
import { projectsStrings } from "./strings";
import { createTween, cubicBezier, windTarget, type Tween } from "./tween";
import { useProjectRoute } from "./useProjectRoute";
import { groupByTier } from "./viewModel";
import styles from "./Projects.module.css";

const SECTION_ID = "projects";
const FORK_EASE = cubicBezier(0.16, 1, 0.3, 1);
const DETAIL_EXIT_MS = 420;
/** Frames to keep the loop alive after the last change, so the renderer sees the final value. */
const SETTLE_FRAMES = 3;

/** Keeps `value` for `ms` after it turns null, so the exit animation has something to show. */
function useLingering<T>(value: T | null, ms: number): T | null {
  const [kept, setKept] = useState<T | null>(value);
  // Adjusting state while rendering (instead of in an effect) avoids a cascading render.
  if (value !== null && value !== kept) setKept(value);
  useEffect(() => {
    if (value !== null) return undefined;
    const id = window.setTimeout(() => setKept(null), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return value ?? kept;
}

export function Projects() {
  const { lang } = useLanguage();
  const t = projectsStrings[lang];
  const engine = useEngine();
  const reduced = useReducedMotion();
  const projects = useMemo(() => getContent(lang).projects, [lang]);
  const groups = useMemo(() => groupByTier(projects), [projects]);
  const slugs = useMemo(() => projects.map((p) => p.slug), [projects]);
  const route = useProjectRoute(slugs);
  const shown = useLingering(route.slug, DETAIL_EXIT_MS);
  const shownProject = shown ? (projects.find((p) => p.slug === shown) ?? null) : null;

  const engineRef = useThreadSection({
    id: SECTION_ID,
    layout: projectsLayout,
    progress: "pinned",
  });
  const sectionEl = useRef<HTMLElement | null>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const setSection = useCallback(
    (node: HTMLElement | null) => {
      sectionEl.current = node;
      setRoot(node?.closest<HTMLElement>(".hilos") ?? null);
      engineRef(node);
    },
    [engineRef]
  );

  const top = useRef(0);
  const itemEls = useRef<readonly HTMLElement[]>([]);
  const tweens = useRef<Tween[]>([]);
  const forkTween = useRef<Tween>(createTween(0, 0.6, FORK_EASE));
  const openRef = useRef(false);
  const origin = useRef<HTMLElement | null>(null);
  const tail = useRef(0);

  /**
   * The renderers rebuild a skeleton only when the scene (scroll `t`, viewport) or the registered
   * layout function changes. The wind and the fork animate in TIME, without scrolling, so we hand
   * the engine a fresh layout function (same behaviour, new identity) through the public
   * `register()` whenever the store moved. See the report: an engine `invalidate()` replaces this.
   */
  const invalidate = useCallback(() => {
    const section = sectionEl.current;
    if (!section || !engine) return;
    engine.register(
      { id: SECTION_ID, layout: (t, vp) => projectsLayout(t, vp), progress: "pinned" },
      section
    );
  }, [engine]);

  const measure = useCallback(() => {
    const section = sectionEl.current;
    if (!section) return;
    const m = measureProjects(section);
    if (!m) return;
    top.current = m.top;
    itemEls.current = m.items;
    projectsStore.geometry = m.geometry;
    if (projectsStore.wound.length !== m.items.length) {
      projectsStore.wound = m.items.map((_, i) => projectsStore.wound[i] ?? 1);
      tweens.current = []; // re-seeded silently on the next frame
    }
    invalidate();
    engine?.wake();
  }, [engine, invalidate]);

  useLayoutEffect(() => {
    measure();
  }, [measure, lang, groups]);

  useEffect(() => {
    const section = sectionEl.current;
    if (!section) return undefined;
    const ro = new ResizeObserver(() => measure());
    ro.observe(section);
    const onResize = (): void => measure();
    window.addEventListener("resize", onResize, { passive: true });
    void document.fonts?.ready.then(measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [measure]);

  useEffect(() => {
    openRef.current = route.slug !== null;
    engine?.wake();
  }, [route.slug, engine]);

  // The wind: each frame decide which items are wound, tween them in time (540 ms), and mirror the
  // value to the thread (store) and to the DOM (one CSS var on the item). No React state per frame.
  useFrame((frame) => {
    const g = projectsStore.geometry;
    if (!g) return;
    const index = frame.sections.findIndex((s) => s.id === SECTION_ID);
    if (index < 0) return;
    const s = frame.scrollY - top.current;
    const vh = frame.viewport.h;
    let busy = false;
    let changed = false;

    for (let i = 0; i < g.items.length; i += 1) {
      const wasWound = (tweens.current[i]?.target ?? 0) === 1;
      const target = frame.reduced ? 1 : windTarget(g.items[i].cy - s, vh, FOCUS_LINE, wasWound);
      let tween = tweens.current[i];
      if (!tween) {
        tween = createTween(target);
        tweens.current[i] = tween;
      }
      tween.setTarget(frame.time, target);
      const value = tween.valueAt(frame.time);
      if (value !== projectsStore.wound[i]) {
        projectsStore.wound[i] = value;
        itemEls.current[i]?.style.setProperty("--w", value.toFixed(3));
        changed = true;
      }
      if (!tween.isSettled(frame.time)) busy = true;
    }

    const fork = forkTween.current;
    fork.setTarget(frame.time, openRef.current ? 1 : 0);
    const f = frame.reduced ? fork.target : fork.valueAt(frame.time);
    if (f !== projectsStore.fork) {
      projectsStore.fork = f;
      changed = true;
    }
    if (!frame.reduced && !fork.isSettled(frame.time)) busy = true;

    if (changed) {
      invalidate();
      tail.current = SETTLE_FRAMES;
    } else if (tail.current > 0) {
      tail.current -= 1;
      busy = true;
    }
    return busy;
  });

  // Landing on a project URL: bring that project's place in the spool into view first, so the
  // thread has the right configuration to fork from.
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current || !route.direct || !route.slug) return;
    const m = sectionEl.current ? measureProjects(sectionEl.current) : null;
    const i = slugs.indexOf(route.slug);
    const item = m?.geometry.items[i];
    if (!m || !item) return;
    placed.current = true;
    const vh = window.innerHeight;
    window.scrollTo({ top: m.top + item.cy - vh * 0.5, behavior: "instant" });
  }, [route.direct, route.slug, slugs]);

  const onOpen = useCallback(
    (slug: string, el: HTMLElement) => {
      origin.current = el;
      route.open(slug);
    },
    [route]
  );

  const rendered: ReactNode[] = [];
  for (const group of groups) {
    const Row = group.tier === "archive" ? ProjectRow : ProjectFeature;
    rendered.push(
      <ol
        key={group.tier}
        className={styles.tier}
        data-tier={group.tier}
        aria-label={t.listLabel[group.tier]}
      >
        {group.tier === "archive" ? (
          <li className={styles.caption} aria-hidden="true">
            {t.archiveCaption}
          </li>
        ) : null}
        {group.projects.map((project) => (
          <Row key={project.slug} project={project} t={t} onOpen={onOpen} />
        ))}
      </ol>
    );
  }

  return (
    <section
      id={SECTION_ID}
      ref={setSection}
      className={styles.projects}
      aria-labelledby="projects-title"
    >
      <span className={styles.rail} data-rail aria-hidden="true" />
      <header className={styles.head} data-head>
        <SectionHeading id="projects-title">{t.title}</SectionHeading>
        <p className={styles.lead}>{t.lead}</p>
      </header>
      <div className={styles.list}>{rendered}</div>

      {root && shownProject
        ? createPortal(
            <ProjectDetail
              key={shownProject.slug}
              project={shownProject}
              open={route.slug === shownProject.slug}
              onClose={route.close}
              root={root}
              onAnchors={invalidate}
              originRef={origin}
              reducedMotion={reduced}
            />,
            root
          )
        : null}
    </section>
  );
}
