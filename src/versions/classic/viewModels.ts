import { computeDuration, type DurationLabels } from "../../application/duration";
import type {
  Experience,
  Locale,
  Profile,
  Project,
  ProjectTier,
  SocialNetwork,
  YearMonth,
} from "../../domain";

/**
 * Thin view-models between the shared content and the classic (2026) UI.
 * Pure functions only: no React, no i18n lookups.
 */

export interface ProjectCard {
  readonly slug: string;
  readonly tier: ProjectTier;
  readonly title: string;
  readonly summary: string;
  readonly description: string;
  readonly technologies: readonly string[];
  /** Image sources in display order. Empty for projects without screenshots. */
  readonly images: readonly string[];
  readonly repoUrl?: string;
  readonly liveUrl?: string;
  readonly extraUrl?: string;
}

export const toProjectCard = (project: Project): ProjectCard => ({
  slug: project.slug,
  tier: project.tier,
  title: project.title,
  summary: project.summary,
  description: project.description,
  technologies: project.technologies,
  images: project.images.map((image) => image.src),
  repoUrl: project.links.repo,
  liveUrl: project.links.live,
  extraUrl: project.links.extra,
});

export const getCoverImage = (card: ProjectCard): string | undefined => card.images[0];

/** First letter or digit of a title, used as a monogram for image-less projects. */
export const getInitial = (title: string): string => {
  const match = title.match(/[\p{L}\p{N}]/u);
  return match ? match[0].toUpperCase() : "•";
};

export interface ProjectGroups {
  /** Featured and selected projects, shown in the main grid. */
  readonly primary: readonly ProjectCard[];
  /** Archive-tier projects, shown behind a toggle. */
  readonly archive: readonly ProjectCard[];
}

export const splitProjectsByTier = (projects: readonly Project[]): ProjectGroups => {
  const cards = projects.map(toProjectCard);
  return {
    primary: cards.filter((card) => card.tier !== "archive"),
    archive: cards.filter((card) => card.tier === "archive"),
  };
};

const MONTHS: Readonly<Record<Locale, readonly string[]>> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
};

const parseYearMonth = (value: YearMonth): { year: string; month: number } => {
  const [year, month] = value.split("-");
  return { year, month: Number(month) - 1 };
};

/** "2026-04" -> "Apr 2026" (en) / "Abr 2026" (es). */
export const formatYearMonth = (value: YearMonth, locale: Locale): string => {
  const { year, month } = parseYearMonth(value);
  return `${MONTHS[locale][month]} ${year}`;
};

export interface Period {
  readonly start: string;
  readonly end: string;
  readonly duration: string;
}

interface PeriodOptions {
  readonly start: YearMonth;
  /** `null` means still in progress. */
  readonly end: YearMonth | null;
  readonly locale: Locale;
  readonly presentLabel: string;
  readonly labels: DurationLabels;
  /** "year" shows only the year (e.g. multi-year degrees). Defaults to "month". */
  readonly precision?: "month" | "year";
}

export const buildPeriod = ({
  start,
  end,
  locale,
  presentLabel,
  labels,
  precision = "month",
}: PeriodOptions): Period => {
  const format = (value: YearMonth): string =>
    precision === "year" ? parseYearMonth(value).year : formatYearMonth(value, locale);

  // computeDuration expects English "Mon YYYY" strings or "Present".
  const duration = computeDuration(
    formatYearMonth(start, "en"),
    end ? formatYearMonth(end, "en") : "Present",
    locale,
    labels
  );

  return { start: format(start), end: end ? format(end) : presentLabel, duration };
};

/** Current role to highlight: an open non-freelance role first, then any open role. */
export const getCurrentEmployer = (experience: readonly Experience[]): Experience | undefined => {
  const open = experience.filter((item) => item.end === null);
  return open.find((item) => item.employmentType !== "freelance") ?? open[0];
};

export const getSocialUrl = (profile: Profile, network: SocialNetwork): string | undefined =>
  profile.socials.find((social) => social.network === network)?.url;

/** "/CV/Resume.pdf" -> "Resume.pdf". */
export const getFileName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
