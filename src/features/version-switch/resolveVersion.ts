import { DEFAULT_VERSION, isSiteVersion, type SiteVersion } from "./version";

export interface ResolveVersionInput {
  pathname: string;
  search: string;
  stored: string | null;
}

const PATH_PATTERN = /^\/v\/([^/]+)\/?$/;

/** Precedence: path (/v/2026) > query (?v=2026) > stored value > default. */
export function resolveVersion({
  pathname,
  search,
  stored,
}: ResolveVersionInput): SiteVersion {
  const fromPath = PATH_PATTERN.exec(pathname)?.[1];
  if (isSiteVersion(fromPath)) return fromPath;

  const fromQuery = new URLSearchParams(search).get("v");
  if (isSiteVersion(fromQuery)) return fromQuery;

  if (isSiteVersion(stored)) return stored;

  return DEFAULT_VERSION;
}
