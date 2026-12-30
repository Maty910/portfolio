import type { SiteVersion } from "./version";

export interface LocationParts {
  pathname: string;
  search: string;
  hash: string;
}

/** Removes the `v` query param; returns "" or a string starting with "?". */
export function stripVersionParam(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("v");
  const rest = params.toString();
  return rest ? `?${rest}` : "";
}

/** 2026 -> /v/2026, 2027 -> /. Hash and non-version params are preserved. */
export function buildVersionUrl(
  target: SiteVersion,
  current: LocationParts,
): string {
  const path = target === "2026" ? "/v/2026" : "/";
  return `${path}${stripVersionParam(current.search)}${current.hash}`;
}
