import type { Education, SkillCategory, SkillCategoryId } from "../../../../domain";

/**
 * Pure logic of the loom: which education fed which skill.
 *
 * The content already lists, per course, the skills it taught (`Education.skills`). Those labels
 * are free text ("React.js", "Figma (Software)"), so the link is derived conservatively:
 *  - a skill matches a label only as a WHOLE-WORD sequence ("React Hooks" -> React, but never
 *    React Native; "GitHub" never -> Git; "SQL" never -> SQLite);
 *  - one explicit alias exists because the label names a library, not the tool (sqlite3 = SQLite);
 *  - nothing else is inferred. A label that matches no skill is kept as an "extra", never dropped
 *    and never forced onto a skill.
 */

/** Lowercase, no accents, words separated by single spaces. */
export function normalizeLabel(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Token aliases: the label names the library, the skill list names the tool. */
const TOKEN_ALIASES: Readonly<Record<string, string>> = { sqlite3: "sqlite" };

const tokensOf = (label: string): string[] =>
  normalizeLabel(label)
    .split(" ")
    .filter(Boolean)
    .map((token) => TOKEN_ALIASES[token] ?? token);

/** True when `needle` appears in `haystack` as a contiguous run of whole tokens. */
function containsRun(haystack: readonly string[], needle: readonly string[]): boolean {
  if (needle.length === 0 || needle.length > haystack.length) return false;
  for (let i = 0; i + needle.length <= haystack.length; i += 1) {
    let ok = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

export function matchesSkill(label: string, skillName: string): boolean {
  return containsRun(tokensOf(label), tokensOf(skillName));
}

export interface EducationLink {
  readonly educationId: string;
  /** Matched skill ids, in category then skill order. */
  readonly skillIds: readonly string[];
  /** Listed labels that matched no skill (kept, never invented into a link). */
  readonly extra: readonly string[];
  readonly perCategory: Readonly<Record<SkillCategoryId, number>>;
}

export interface LoomLinks {
  readonly byEducation: ReadonlyMap<string, EducationLink>;
  /** skill id -> ids of the education items that fed it (only skills with at least one). */
  readonly bySkill: ReadonlyMap<string, readonly string[]>;
}

const emptyCounts = (): Record<SkillCategoryId, number> => ({
  frontend_ui: 0,
  backend_data: 0,
  tools_devops: 0,
  ai_agents: 0,
});

export function linkEducation(
  education: readonly Education[],
  categories: readonly SkillCategory[]
): LoomLinks {
  const byEducation = new Map<string, EducationLink>();
  const bySkill = new Map<string, string[]>();

  for (const item of education) {
    const perCategory = emptyCounts();
    const skillIds: string[] = [];
    const usedLabels = new Set<string>();

    for (const category of categories) {
      for (const skill of category.skills) {
        const matched = item.skills.filter((label) => matchesSkill(label, skill.name));
        if (matched.length === 0) continue;
        skillIds.push(skill.id);
        perCategory[category.id] += 1;
        for (const label of matched) usedLabels.add(label);
        const fed = bySkill.get(skill.id);
        if (fed) fed.push(item.id);
        else bySkill.set(skill.id, [item.id]);
      }
    }

    byEducation.set(item.id, {
      educationId: item.id,
      skillIds,
      extra: item.skills.filter((label) => !usedLabels.has(label)),
      perCategory,
    });
  }

  return { byEducation, bySkill };
}

/** The degree is the foundation of the cloth: first. Everything else keeps its (recency) order. */
export function orderEducation(items: readonly Education[]): readonly Education[] {
  return [...items.filter((e) => e.kind === "degree"), ...items.filter((e) => e.kind !== "degree")];
}

/** "2021 — present" for ongoing, "2026" inside one year, "2024 — 2025" otherwise. Year only. */
export function yearsLabel(item: Pick<Education, "start" | "end">, present: string): string {
  const from = item.start.slice(0, 4);
  if (item.end === null) return `${from} — ${present}`;
  const to = item.end.slice(0, 4);
  return from === to ? from : `${from} — ${to}`;
}

/** How brightly a crossing glows: 0 for no link, saturating toward 1 as skills accumulate. */
export const nodeLevel = (count: number): number => (count <= 0 ? 0 : 1 - 0.62 ** count);
