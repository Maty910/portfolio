import { clamp, range, smoothstep } from "./math";

/**
 * How a section's own progress `t` is derived from scroll:
 * - "pinned": 0 -> 1 over the scroll distance while a tall section is stuck (height - viewport).
 *   Sections that are not taller than the viewport stay at 0.
 * - "enter": 0 when the section is one viewport below, 1 when its top reaches the viewport top.
 * - "exit": 0 when its top is at the viewport top, 1 when its bottom leaves.
 * - "track": enter-aware. NEGATIVE during the first-viewport entrance (-1 when the section is one
 *   viewport below, 0 when its top reaches the viewport top), then 0 -> 1 over the section's own
 *   scroll (height - viewport when taller than the viewport, else its height). Layouts that must
 *   line threads up with content while morphing in from the previous layout read `t < 0` as "my top
 *   is `-t` viewports below the viewport top". Only layouts that opt into this mode ever see t < 0.
 */
export type ProgressMode = "pinned" | "enter" | "exit" | "track";

export interface SectionMetrics {
  readonly id: string;
  /** Document-space top of the section's anchor element. */
  readonly top: number;
  readonly height: number;
  readonly progress: ProgressMode;
}

export interface SceneState {
  /** Index (in document order) of the layout we are leaving. */
  readonly from: number;
  /** Index of the layout we are entering (equals `from` when settled). */
  readonly to: number;
  /** 0 = fully `from`, 1 = fully `to`. */
  readonly blend: number;
  readonly tFrom: number;
  readonly tTo: number;
}

export function sectionProgress(m: SectionMetrics, scrollY: number, vh: number): number {
  switch (m.progress) {
    case "enter":
      return range(m.top - vh, m.top, scrollY);
    case "exit":
      return range(m.top, m.top + m.height, scrollY);
    case "pinned": {
      const span = m.height - vh;
      return span > 1 ? range(m.top, m.top + span, scrollY) : 0;
    }
    case "track": {
      const offset = (scrollY - m.top) / vh;
      if (offset < 0) return Math.max(offset, -1);
      const span = m.height > vh + 1 ? m.height - vh : m.height;
      return span > 1 ? clamp(offset * (vh / span)) : 0;
    }
  }
}

/**
 * Pure scene resolution. `sections` must be sorted by `top`.
 * The scene blends from section k to k+1 while k+1 travels from one viewport below up to the
 * viewport top; before that, section k is settled and only its own progress `t` runs.
 */
export function computeScene(
  sections: readonly SectionMetrics[],
  scrollY: number,
  vh: number
): SceneState {
  if (sections.length === 0) return { from: 0, to: 0, blend: 0, tFrom: 0, tTo: 0 };

  let k = 0;
  for (let i = 0; i < sections.length; i += 1) {
    if (sections[i].top <= scrollY + 1) k = i;
  }
  const next = Math.min(k + 1, sections.length - 1);
  const tFrom = sectionProgress(sections[k], scrollY, vh);
  if (next === k) return { from: k, to: k, blend: 0, tFrom, tTo: tFrom };

  const distance = sections[next].top - scrollY;
  const raw = 1 - clamp(distance / vh);
  const blend = smoothstep(0, 1, raw);
  return {
    from: k,
    to: next,
    blend,
    tFrom,
    tTo: sectionProgress(sections[next], scrollY, vh),
  };
}

/** Reduced motion: no in-between frames, the scene snaps to whichever layout is nearer. */
export function snapScene(scene: SceneState): SceneState {
  if (scene.from === scene.to) return scene;
  return scene.blend >= 0.5
    ? { ...scene, from: scene.to, blend: 0, tFrom: scene.tTo }
    : { ...scene, to: scene.from, blend: 0, tTo: scene.tFrom };
}

/** Progress `t` of section `index` given the current scene (1 once passed, 0 before). */
export function progressOf(scene: SceneState, index: number): number {
  if (index < 0) return 0;
  if (index === scene.from) return scene.tFrom;
  if (index === scene.to) return scene.tTo;
  return index < scene.from ? 1 : 0;
}

/**
 * Index of the section the reader is "in": the last one whose top is above a probe line a bit
 * above the viewport middle (default 40 % down). Unlike the scene blend this treats short
 * sections fairly: a section is current from the moment its heading is comfortably on screen.
 * `sections` must be sorted by `top`. Returns -1 before the first section.
 */
export function activeSectionIndex(
  sections: readonly SectionMetrics[],
  scrollY: number,
  vh: number,
  probe = 0.4
): number {
  const line = scrollY + vh * probe;
  let index = -1;
  for (let i = 0; i < sections.length; i += 1) {
    if (sections[i].top <= line) index = i;
  }
  return index;
}
