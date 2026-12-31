import type { Experience, Locale, YearMonth } from "../../../../domain";

/** Pure logic of the Experience section: dates, durations, tape graduations, ordering. */

const MONTHS: Readonly<Record<Locale, readonly string[]>> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
};

/** Absolute month number of a "YYYY-MM" value. */
const monthNumber = (value: YearMonth): number => {
  const [year, month] = value.split("-");
  return Number(year) * 12 + (Number(month) - 1);
};

export const currentYearMonth = (now: Date): YearMonth =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}` as YearMonth;

/** "2026-04" -> "Apr 2026" (en) / "Abr 2026" (es). */
export const formatYearMonth = (value: YearMonth, lang: Locale): string => {
  const [year, month] = value.split("-");
  return `${MONTHS[lang][Number(month) - 1]} ${year}`;
};

/** Months covered, counting both the first and the last (same rule as `computeDuration`). */
export const monthsInclusive = (start: YearMonth, end: YearMonth | null, now: Date): number =>
  Math.max(1, monthNumber(end ?? currentYearMonth(now)) - monthNumber(start) + 1);

export interface YearMark {
  readonly year: number;
  /** Months from the top of the tape (the present end) to this 1 January boundary. */
  readonly offset: number;
}

/**
 * Graduations of the tape. The tape reads present-first: its top is the latest month, its bottom
 * the first. A mark sits on the boundary that starts each January the job covers.
 */
export function yearMarks(start: YearMonth, months: number): YearMark[] {
  const first = monthNumber(start);
  const marks: YearMark[] = [];
  for (let i = 0; i < months; i += 1) {
    const n = first + i;
    if (n % 12 === 0) marks.push({ year: n / 12, offset: months - i });
  }
  return marks.sort((a, b) => a.offset - b.offset);
}

/** Most recent start first (the reading order of the braid: present at the top). */
export const sortByStartDesc = (jobs: readonly Experience[]): Experience[] =>
  [...jobs].sort((a, b) => monthNumber(b.start) - monthNumber(a.start));

export interface HighlightSplit {
  readonly shown: readonly string[];
  readonly hidden: readonly string[];
}

export const splitHighlights = (list: readonly string[], max: number): HighlightSplit => ({
  shown: list.slice(0, max),
  hidden: list.slice(max),
});

export interface PromotionText {
  /** The new role ("Promoted internally to X — Quality"). */
  readonly lead: string;
  readonly rest: string;
}

/** Splits at the first colon: the new role, then what came with it. */
export function splitPromotion(text: string): PromotionText {
  const at = text.indexOf(":");
  if (at < 0) return { lead: "", rest: text };
  return { lead: text.slice(0, at).trim(), rest: text.slice(at + 1).trim() };
}

export interface Promotion {
  /** Index in `highlights` of the promotion highlight. */
  readonly highlight: number;
}

/**
 * Which jobs carry a promotion. The content does not model it as a role of its own and gives it
 * no date (see `src/content/experience.ts`), so it is located by the highlight that names it.
 */
export function findPromotion(job: Experience): Promotion | null {
  const highlight = job.highlights.findIndex((text) => /\bQuality\b/.test(text));
  return highlight < 0 ? null : { highlight };
}

/** The facts row (type, mode, place) without repeats: the content may say "Remote" twice. */
export function dedupeFacts(facts: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const fact of facts) {
    const key = fact.trim().toLowerCase();
    if (key === "" || seen.has(key)) continue;
    seen.add(key);
    out.push(fact.trim());
  }
  return out;
}
