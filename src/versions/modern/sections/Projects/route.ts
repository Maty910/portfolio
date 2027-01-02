/**
 * Project detail URL: `?project=<slug>`.
 *
 * A query parameter (not a path, not a hash) because the version switch only owns `/v/2026` and `?v=`
 * and already preserves every other param and the hash (see features/version-switch/versionUrl.ts);
 * `#projects` keeps working as the section anchor; and the URL is a real, shareable address.
 */

export const PROJECT_PARAM = "project";

export interface LocationParts {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

/** The slug in the URL, only if it is one we know; null otherwise. */
export function readProjectSlug(search: string, known: readonly string[]): string | null {
  const slug = new URLSearchParams(search).get(PROJECT_PARAM);
  return slug !== null && known.includes(slug) ? slug : null;
}

/** Same location with the project param set (or removed when `slug` is null). Keeps everything else. */
export function buildProjectUrl(location: LocationParts, slug: string | null): string {
  const params = new URLSearchParams(location.search);
  if (slug === null) params.delete(PROJECT_PARAM);
  else params.set(PROJECT_PARAM, slug);
  const query = params.toString();
  return `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
}
