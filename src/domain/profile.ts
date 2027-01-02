import type { SocialLink } from "./link";
import type { Locale, Localized } from "./locale";

/** Locale-independent profile data plus localized text. */
export interface ProfileData {
  readonly name: string;
  readonly email: string;
  readonly website: string;
  readonly timezone: string;
  readonly utcOffset: number;
  readonly socials: readonly SocialLink[];
  /** Public path of the CV file per locale. */
  readonly cv: Localized<string>;
  readonly role: Localized<string>;
  readonly tagline: Localized<string>;
  readonly headline: Localized<string>;
  readonly bio: Localized<readonly string[]>;
  readonly location: Localized<string>;
  readonly languages: readonly SpokenLanguage[];
  readonly availability: Localized<string>;
}

export interface SpokenLanguage {
  readonly code: Locale;
  /** CEFR level, or "native". */
  readonly level: "native" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
}

/** Profile resolved for a single locale. */
export interface Profile {
  readonly name: string;
  readonly email: string;
  readonly website: string;
  readonly timezone: string;
  readonly utcOffset: number;
  readonly socials: readonly SocialLink[];
  readonly cv: string;
  readonly role: string;
  readonly tagline: string;
  readonly headline: string;
  readonly bio: readonly string[];
  readonly location: string;
  readonly languages: readonly SpokenLanguage[];
  readonly availability: string;
}
