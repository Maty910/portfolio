import type { Localized, YearMonth } from "./locale";

export type EmploymentType = "full-time" | "part-time" | "freelance";

export type WorkMode = "remote" | "hybrid" | "on-site";

export interface ExperienceData {
  readonly id: string;
  readonly company: string;
  readonly companyUrl?: string;
  readonly logo?: string;
  readonly employmentType: EmploymentType;
  readonly workMode: WorkMode;
  readonly start: YearMonth;
  /** `null` means the role is current. */
  readonly end: YearMonth | null;
  readonly position: Localized<string>;
  readonly location: Localized<string>;
  readonly summary: Localized<string>;
  readonly highlights: Localized<readonly string[]>;
  readonly technologies: readonly string[];
}

export interface Experience {
  readonly id: string;
  readonly company: string;
  readonly companyUrl?: string;
  readonly logo?: string;
  readonly employmentType: EmploymentType;
  readonly workMode: WorkMode;
  readonly start: YearMonth;
  readonly end: YearMonth | null;
  readonly position: string;
  readonly location: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly technologies: readonly string[];
}
