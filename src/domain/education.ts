import type { Localized, YearMonth } from "./locale";

/** Formal degree vs. short course vs. certification-only entry. */
export type EducationKind = "degree" | "course" | "certification";

export interface Certificate {
  readonly name: string;
  readonly image?: string;
  readonly url?: string;
}

export interface EducationData {
  readonly id: string;
  readonly kind: EducationKind;
  readonly institution: string;
  readonly institutionUrl?: string;
  readonly logo?: string;
  readonly field: string;
  readonly start: YearMonth;
  /** `null` means still in progress. */
  readonly end: YearMonth | null;
  readonly location: Localized<string>;
  readonly title: Localized<string>;
  /** Free-form progress label, e.g. "50% completed". */
  readonly status?: Localized<string>;
  readonly description: Localized<readonly string[]>;
  readonly skills: readonly string[];
  readonly certificates: readonly Certificate[];
}

export interface Education {
  readonly id: string;
  readonly kind: EducationKind;
  readonly institution: string;
  readonly institutionUrl?: string;
  readonly logo?: string;
  readonly field: string;
  readonly start: YearMonth;
  readonly end: YearMonth | null;
  readonly location: string;
  readonly title: string;
  readonly status?: string;
  readonly description: readonly string[];
  readonly skills: readonly string[];
  readonly certificates: readonly Certificate[];
}
