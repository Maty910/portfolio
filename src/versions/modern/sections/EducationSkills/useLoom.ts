import {
  useCallback,
  useEffect,
  useRef,
  type FocusEvent,
  type PointerEvent as ReactPointerEvent,
  type RefCallback,
} from "react";
import {
  LOOM_BESIDE_MIN_H,
  LOOM_BESIDE_MIN_W,
  READING_LINE,
} from "../../engine/layouts/educationSkills";
import { useEngine, useFrame, useReducedMotion } from "../../engine/hooks";
import type { LoomLinks } from "./eduLinks";
import {
  advance,
  displacement,
  isAtRest,
  makeString,
  omegaFor,
  pluck,
  pluckAmplitude,
  setFed,
  weightOf,
  type StringState,
} from "./tuning";

/**
 * The imperative half of the loom. React renders the markup once; everything that moves is done
 * here with direct DOM writes, so scrolling and plucking never re-render anything:
 *
 *  - rows are "woven" (a class flip) as they enter the viewport;
 *  - the row crossing the READING LINE becomes active (an IntersectionObserver on its weft, so
 *    no layout read ever runs per frame); hovering or focusing a row overrides it;
 *  - the active row feeds its skills: they thicken, the rest dim, and the fed strings are strummed;
 *  - hovering a skill lights the weft of the courses that fed it;
 *  - a string rings with `--k` (signed displacement) and `--w` (word weight), written only for
 *    the strings that are moving, only while they move.
 *
 * Reduced motion: nothing rings and scroll never changes the active row; hover and focus still
 * select a row and mark its skills (`data-fed`) with a static weight.
 */

const BESIDE_QUERY = `(min-width: ${LOOM_BESIDE_MIN_W}px) and (min-height: ${LOOM_BESIDE_MIN_H}px)`;
/** The active row is the weft nearest the reading line: a band 16% tall around it. */
const BAND_MARGIN = "-39% 0px -45% 0px";
/** Pause before a hovered row feeds its skills, so sweeping the pointer does not strum them all. */
const HOVER_DELAY_MS = 70;
const STRUM_STEP = 0.05;

interface Controller {
  readonly strings: Map<string, StringState>;
  readonly skills: Map<string, HTMLElement>;
  readonly rows: Map<string, HTMLElement>;
  readonly ringing: Set<string>;
  panel: HTMLElement | null;
  hover: string | null;
  focus: string | null;
  scroll: string | null;
  shown: string | null;
  beside: boolean;
  hoverTimer: number;
  /** Sets one source of "which row is active" and applies the result to the DOM. */
  select: (source: Source, id: string | null, strum: boolean) => void;
}

type Source = "hover" | "focus" | "scroll";

export interface LoomHandlers {
  readonly setRoot: RefCallback<HTMLElement>;
  readonly onSkillEnter: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onSkillLeave: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onSkillDown: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onRowEnter: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onRowLeave: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onRowFocus: (event: FocusEvent<HTMLElement>) => void;
  readonly onRowBlur: (event: FocusEvent<HTMLElement>) => void;
}

const dirOf = (movementX: number): 1 | -1 => (movementX < 0 ? -1 : 1);

export function useLoom(
  links: LoomLinks,
  engineRef: RefCallback<HTMLElement>,
  rebuildKey: string
): LoomHandlers {
  const core = useEngine();
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement | null>(null);
  const ctl = useRef<Controller | null>(null);
  const linksRef = useRef(links);
  const coreRef = useRef(core);
  useEffect(() => {
    linksRef.current = links;
    coreRef.current = core;
  });

  const setRoot = useCallback<RefCallback<HTMLElement>>(
    (node) => {
      root.current = node;
      engineRef(node);
    },
    [engineRef]
  );

  // --- the string that rings: advance, then write only what moves ------------------------------
  useFrame((frame) => {
    const c = ctl.current;
    if (!c || c.ringing.size === 0) return false;
    for (const id of c.ringing) {
      const s = c.strings.get(id);
      const el = c.skills.get(id);
      if (!s || !el) {
        c.ringing.delete(id);
        continue;
      }
      advance(s, frame.dt);
      el.style.setProperty("--k", displacement(s).toFixed(3));
      el.style.setProperty("--w", weightOf(s).toFixed(3));
      if (isAtRest(s)) c.ringing.delete(id);
    }
    return c.ringing.size > 0;
  });

  // --- setup / teardown ---------------------------------------------------------------------------
  useEffect(() => {
    const host = root.current;
    if (!host) return undefined;

    const c: Controller = {
      strings: new Map(),
      skills: new Map(),
      rows: new Map(),
      ringing: new Set(),
      panel: host.querySelector<HTMLElement>("[data-panel]"),
      hover: null,
      focus: null,
      scroll: null,
      shown: null,
      beside: false,
      hoverTimer: 0,
      select: () => undefined,
    };
    ctl.current = c;

    for (const el of host.querySelectorAll<HTMLElement>("[data-skill]")) {
      const id = el.dataset.skill;
      if (!id) continue;
      c.skills.set(id, el);
      c.strings.set(id, makeString(omegaFor(Number(el.dataset.cat), Number(el.dataset.idx))));
    }
    for (const el of host.querySelectorAll<HTMLElement>("[data-row]")) {
      const id = el.dataset.row;
      if (id) c.rows.set(id, el);
    }

    const wake = (): void => coreRef.current?.wake();

    const apply = (strum: boolean): void => {
      const next = c.hover ?? c.focus ?? c.scroll;
      if (next === c.shown) return;
      if (c.shown) c.rows.get(c.shown)?.removeAttribute("data-active");
      c.shown = next;
      if (next) c.rows.get(next)?.setAttribute("data-active", "");

      // The skills only light up where both columns are on screen together.
      const fedIds =
        next && c.beside ? (linksRef.current.byEducation.get(next)?.skillIds ?? []) : [];
      const fed = new Set(fedIds);
      c.panel?.toggleAttribute("data-linking", fed.size > 0);
      for (const [id, el] of c.skills) {
        const isFed = fed.has(id);
        el.toggleAttribute("data-fed", isFed);
        const s = c.strings.get(id);
        if (!s || reduced) continue;
        setFed(s, isFed);
        if (!isAtRest(s)) c.ringing.add(id);
      }
      if (strum && !reduced && c.beside) {
        fedIds.forEach((id, i) => {
          const s = c.strings.get(id);
          if (!s) return;
          pluck(s, 0.7, i % 2 === 0 ? 1 : -1, i * STRUM_STEP);
          c.ringing.add(id);
        });
      }
      if (c.ringing.size > 0) wake();
    };

    c.select = (source, id, strum) => {
      c[source] = id;
      apply(strum && source !== "focus");
    };

    // Which layout are we in? Strumming into a hidden panel would be wasted work.
    const mq = window.matchMedia(BESIDE_QUERY);
    c.beside = mq.matches;
    const onMq = (e: MediaQueryListEvent): void => {
      c.beside = e.matches;
      // The layout changed under us: re-apply the active row for the new composition.
      c.shown = null;
      apply(false);
    };
    mq.addEventListener("change", onMq);

    const observers: IntersectionObserver[] = [];
    if (typeof IntersectionObserver !== "undefined") {
      // 1. Weave: a row's thread is drawn once it is on screen (and unwinds if scrolled back below).
      //    Also the safety net for jumps (anchors, scrollIntoView): the band observer below only
      //    sees crossings, so if the active row has left the screen, pick the nearest visible one.
      const onScreen = new Set<HTMLElement>();
      const weave = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const el = entry.target as HTMLElement;
            if (entry.isIntersecting) {
              el.setAttribute("data-in", "");
              onScreen.add(el);
            } else {
              onScreen.delete(el);
              if (entry.boundingClientRect.top > 0) el.removeAttribute("data-in");
            }
          }
          if (reduced || onScreen.size === 0) return;
          const mid = window.innerHeight * READING_LINE;
          const slack = window.innerHeight * 0.1;
          const current = c.scroll ? c.rows.get(c.scroll) : undefined;
          if (current && onScreen.has(current)) {
            const box = current.getBoundingClientRect();
            if (box.top <= mid + slack && box.bottom >= mid - slack) return;
          }
          let nearest: HTMLElement | null = null;
          let nearestDistance = Infinity;
          for (const el of onScreen) {
            const rect = el.getBoundingClientRect();
            const d =
              rect.top <= mid && rect.bottom >= mid
                ? 0
                : Math.min(Math.abs(rect.top - mid), Math.abs(rect.bottom - mid));
            if (d < nearestDistance) {
              nearestDistance = d;
              nearest = el;
            }
          }
          const id = nearest?.dataset.row ?? null;
          if (id && id !== c.scroll) c.select("scroll", id, true);
        },
        { rootMargin: "0px 0px -12% 0px" }
      );
      for (const el of c.rows.values()) weave.observe(el);
      observers.push(weave);

      // 2. The active row: the weft nearest the reading line. Not under reduced motion.
      if (!reduced) {
        const inBand = new Set<HTMLElement>();
        const band = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const el = entry.target as HTMLElement;
              if (entry.isIntersecting) inBand.add(el);
              else inBand.delete(el);
            }
            if (inBand.size === 0) return; // keep the last one: no flicker between rows
            const mid = window.innerHeight * READING_LINE;
            let best: HTMLElement | null = null;
            let bestDistance = Infinity;
            for (const el of inBand) {
              const d = Math.abs(el.getBoundingClientRect().top - mid);
              if (d < bestDistance) {
                bestDistance = d;
                best = el;
              }
            }
            const id = best?.closest<HTMLElement>("[data-row]")?.dataset.row ?? null;
            if (id !== c.scroll) c.select("scroll", id, true);
          },
          { rootMargin: BAND_MARGIN }
        );
        for (const el of host.querySelectorAll<HTMLElement>("[data-weft]")) band.observe(el);
        observers.push(band);
      }

      // 3. First time the strings come into view: one slow strum down every column.
      if (!reduced && c.panel) {
        const panel = c.panel;
        const arrive = new IntersectionObserver(
          (entries) => {
            if (!entries.some((e) => e.isIntersecting)) return;
            arrive.disconnect();
            for (const [id, el] of c.skills) {
              const s = c.strings.get(id);
              if (!s) continue;
              const column = Number(el.dataset.cat);
              const index = Number(el.dataset.idx);
              pluck(s, 0.5, 1, column * 0.09 + index * 0.03);
              c.ringing.add(id);
            }
            wake();
          },
          { threshold: 0.3 }
        );
        arrive.observe(panel);
        observers.push(arrive);
      }
    }

    return () => {
      window.clearTimeout(c.hoverTimer);
      mq.removeEventListener("change", onMq);
      for (const io of observers) io.disconnect();
      ctl.current = null;
    };
  }, [reduced, rebuildKey]);

  // --- React event handlers (stable) ------------------------------------------------------------------
  const pluckSkill = useCallback((id: string, amp: number, dir: 1 | -1): void => {
    const c = ctl.current;
    const s = c?.strings.get(id);
    if (!c || !s) return;
    pluck(s, amp, dir);
    c.ringing.add(id);
    coreRef.current?.wake();
  }, []);

  const lightRows = useCallback((skillId: string | null): void => {
    const c = ctl.current;
    if (!c) return;
    const fedBy = skillId ? (linksRef.current.bySkill.get(skillId) ?? []) : [];
    for (const [id, el] of c.rows) el.toggleAttribute("data-lit", fedBy.includes(id));
  }, []);

  const onSkillEnter = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      const id = event.currentTarget.dataset.skill;
      if (!id || event.pointerType === "touch") return;
      lightRows(id);
      if (reduced) return;
      const speed = Math.hypot(event.movementX, event.movementY) * 60;
      pluckSkill(id, pluckAmplitude(speed), dirOf(event.movementX));
    },
    [lightRows, pluckSkill, reduced]
  );

  const onSkillLeave = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      if (event.pointerType !== "touch") lightRows(null);
    },
    [lightRows]
  );

  const onSkillDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      const id = event.currentTarget.dataset.skill;
      if (!id || reduced) return;
      pluckSkill(id, 0.9, 1);
    },
    [pluckSkill, reduced]
  );

  const setSource = useCallback((source: Source, id: string | null, strum: boolean): void => {
    ctl.current?.select(source, id, strum);
  }, []);

  const onRowEnter = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      const id = event.currentTarget.dataset.row;
      const c = ctl.current;
      if (!id || !c || event.pointerType === "touch") return;
      window.clearTimeout(c.hoverTimer);
      c.hoverTimer = window.setTimeout(() => setSource("hover", id, true), HOVER_DELAY_MS);
    },
    [setSource]
  );

  const onRowLeave = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      const c = ctl.current;
      if (!c || event.pointerType === "touch") return;
      window.clearTimeout(c.hoverTimer);
      if (c.hover !== null) setSource("hover", null, false);
    },
    [setSource]
  );

  const onRowFocus = useCallback(
    (event: FocusEvent<HTMLElement>): void => {
      const id = event.currentTarget.dataset.row;
      if (id) setSource("focus", id, false);
    },
    [setSource]
  );

  const onRowBlur = useCallback(
    (event: FocusEvent<HTMLElement>): void => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      setSource("focus", null, false);
    },
    [setSource]
  );

  return {
    setRoot,
    onSkillEnter,
    onSkillLeave,
    onSkillDown,
    onRowEnter,
    onRowLeave,
    onRowFocus,
    onRowBlur,
  };
}
