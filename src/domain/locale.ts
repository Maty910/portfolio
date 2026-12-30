export const LOCALES = ["es", "en"] as const;

export type Locale = (typeof LOCALES)[number];

/** A value that exists once per supported locale. */
export type Localized<T> = Readonly<Record<Locale, T>>;

/** Year-month in ISO format, e.g. "2026-04". */
export type YearMonth = `${number}-${number}`;
