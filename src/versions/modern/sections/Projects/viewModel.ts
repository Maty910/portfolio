import type { Project, ProjectImage, ProjectTier } from "../../../../domain";
import type { ProjectsStrings } from "./strings";

/**
 * Presentation data for the list. The display face wants short names ("Marraccini", not "Portafolio
 * Web - Director de Fotografía"), so every project gets display lines (a line break is a design
 * decision) and `wideEm`: the width of the longest line in em at the widest cut (wdth 150, wght 800, tracking -0.02em; measured in Chromium with the shipped font),
 * which lets CSS size the title so that its widest state exactly fills the column.
 */

export interface Display {
  readonly lines: readonly string[];
  readonly wideEm: number;
}

const DISPLAY: Readonly<Record<string, Display>> = {
  hemogram: { lines: ["Hemogram"], wideEm: 9.08 },
  pantheon: { lines: ["Pantheon"], wideEm: 8.62 },
  "odin-voice": { lines: ["odin-voice"], wideEm: 9.14 },
  "kipubank-v3": { lines: ["KipuBankV3"], wideEm: 9.93 },
  "portafolio-marraccini": { lines: ["Marraccini"], wideEm: 9.84 },
  "sc-refrigeracion": { lines: ["SC", "Refrigeración"], wideEm: 12.26 },
  "hotel-now": { lines: ["Hotel Now"], wideEm: 9.15 },
  tasklist: { lines: ["Tasklist"], wideEm: 7.35 },
  "portafolio-lu": { lines: ["Portafolio Lu"], wideEm: 11.76 },
  inventory: { lines: ["Inventory"], wideEm: 9.08 },
};

/** Rough width of a word in em at the widest cut; only used for a slug we have no measurement for. */
export const estimateWideEm = (lines: readonly string[]): number =>
  Math.max(...lines.map((line) => line.length)) * 0.95;

export function displayFor(project: Pick<Project, "slug" | "title">): Display {
  const known = DISPLAY[project.slug];
  if (known) return known;
  const lines = [project.title];
  return { lines, wideEm: estimateWideEm(lines) };
}

export const displayName = (display: Display): string => display.lines.join(" ");

export interface TierGroup {
  readonly tier: ProjectTier;
  readonly projects: readonly Project[];
}

const TIERS: readonly ProjectTier[] = ["featured", "selected", "archive"];

/** Groups in display order; empty tiers are dropped. */
export function groupByTier(projects: readonly Project[]): TierGroup[] {
  return TIERS.map((tier) => ({ tier, projects: projects.filter((p) => p.tier === tier) })).filter(
    (g) => g.projects.length > 0
  );
}

export const coverImage = (project: Project): ProjectImage | null => project.images[0] ?? null;

export type LinkKind = "repo" | "live" | "extra";

export interface ProjectLink {
  readonly kind: LinkKind;
  readonly href: string;
  readonly label: string;
}

/** repo, live, extra, in that order; only the ones the project has. */
export function projectLinks(project: Project, t: ProjectsStrings): ProjectLink[] {
  const out: ProjectLink[] = [];
  const { repo, live, extra } = project.links;
  if (repo) out.push({ kind: "repo", href: repo, label: t.repo });
  if (live) out.push({ kind: "live", href: live, label: t.live });
  if (extra) {
    const etherscan = /(^|\.)etherscan\.io$/.test(hostOf(extra));
    out.push({ kind: "extra", href: extra, label: etherscan ? t.extraEtherscan : t.extra });
  }
  return out;
}

function hostOf(href: string): string {
  try {
    return new URL(href).hostname;
  } catch {
    return "";
  }
}

/** One-line role/meta: "Open source · Activo". */
export const metaLine = (project: Project, t: ProjectsStrings): string =>
  `${t.kind[project.kind]} · ${t.status[project.status]}`;
