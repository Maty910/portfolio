import type { ProjectItemGeometry, ProjectsGeometry } from "../../engine/layouts/projects";

/**
 * Reads the list geometry from the DOM. Runs on mount, resize, font load and language change, never
 * in the frame loop. All y values are relative to the section top, so they do not depend on scroll.
 */

export interface Measured {
  readonly geometry: ProjectsGeometry;
  /** Document-space top of the section (px). */
  readonly top: number;
  readonly items: readonly HTMLElement[];
}

const center = (r: DOMRect): { x: number; y: number } => ({
  x: r.left + r.width / 2,
  y: r.top + r.height / 2,
});

export function measureProjects(section: HTMLElement): Measured | null {
  const box = section.getBoundingClientRect();
  const rail = section.querySelector<HTMLElement>("[data-rail]");
  const head = section.querySelector<HTMLElement>("[data-head]");
  const items = Array.from(section.querySelectorAll<HTMLElement>("[data-item]"));
  if (!rail || items.length === 0 || box.height === 0) return null;

  const geometryItems = items.map((el): ProjectItemGeometry => {
    const mediaEl = el.querySelector<HTMLElement>("[data-media]") ?? el;
    const media = mediaEl.getBoundingClientRect();
    const title = el.querySelector<HTMLElement>("[data-tie]")?.getBoundingClientRect() ?? media;
    const loop = el.dataset.tier !== "archive";
    const c = center(media);
    return {
      kind: loop ? "loop" : "plain",
      tieY: loop ? title.bottom - box.top + 2 : center(title).y - box.top,
      cx: c.x,
      cy: c.y - box.top,
      rx: media.width / 2,
      ry: media.height / 2,
      orb: mediaEl.querySelector("[data-orb]") !== null,
    };
  });

  return {
    top: box.top + window.scrollY,
    items,
    geometry: {
      height: box.height,
      railX: rail.getBoundingClientRect().left,
      sweepEnd: Math.max(
        (head?.getBoundingClientRect().bottom ?? box.top + box.height * 0.2) - box.top,
        1
      ),
      items: geometryItems,
    },
  };
}
