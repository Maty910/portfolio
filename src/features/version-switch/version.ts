export const SITE_VERSIONS = ["2027", "2026"] as const;

export type SiteVersion = (typeof SITE_VERSIONS)[number];

export const DEFAULT_VERSION: SiteVersion = "2027";

export function isSiteVersion(value: unknown): value is SiteVersion {
  return (
    typeof value === "string" &&
    (SITE_VERSIONS as readonly string[]).includes(value)
  );
}
