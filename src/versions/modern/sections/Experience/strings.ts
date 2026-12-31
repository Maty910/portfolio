import type { EmploymentType, Locale, WorkMode } from "../../../../domain";

/** UI strings of the Experience section (2027 version only). Job content comes from `src/content`. */

export interface ExperienceStrings {
  /** One line that explains the picture: time runs down, overlapping jobs braid. */
  readonly lead: string;
  readonly listLabel: string;
  readonly now: string;
  readonly running: string;
  readonly present: string;
  readonly employment: Readonly<Record<EmploymentType, string>>;
  readonly workMode: Readonly<Record<WorkMode, string>>;
  readonly duration: {
    readonly month: string;
    readonly months: string;
    readonly year: string;
    readonly years: string;
  };
  readonly since: string;
  readonly to: string;
  readonly more: (count: number) => string;
  readonly less: string;
  readonly opensNewTab: string;
}

const es: ExperienceStrings = {
  lead: "Lo más reciente arriba. Cada hilo es un trabajo; donde se superponen, se trenzan.",
  listLabel: "Trayectoria, del trabajo más reciente al más antiguo",
  now: "Ahora",
  running: "En curso hoy",
  present: "Presente",
  employment: {
    "full-time": "Tiempo completo",
    "part-time": "Medio tiempo",
    freelance: "Freelance",
  },
  workMode: { remote: "Remoto", hybrid: "Híbrido", "on-site": "Presencial" },
  duration: { month: "mes", months: "meses", year: "año", years: "años" },
  since: "Desde",
  to: "a",
  more: (count) => `Ver ${count} más`,
  less: "Ver menos",
  opensNewTab: "se abre en una pestaña nueva",
};

const en: ExperienceStrings = {
  lead: "Most recent first. Each thread is a job; where they overlap, they braid.",
  listLabel: "Work history, most recent first",
  now: "Now",
  running: "Running today",
  present: "Present",
  employment: { "full-time": "Full-time", "part-time": "Part-time", freelance: "Freelance" },
  workMode: { remote: "Remote", hybrid: "Hybrid", "on-site": "On-site" },
  duration: { month: "month", months: "months", year: "year", years: "years" },
  since: "Since",
  to: "to",
  more: (count) => `Show ${count} more`,
  less: "Show less",
  opensNewTab: "opens in a new tab",
};

export const experienceStrings: Readonly<Record<Locale, ExperienceStrings>> = { es, en };
