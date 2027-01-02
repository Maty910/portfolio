/** How the email's letters appear while the knot ties: they unspool outwards from the "@". */

export interface EmailParts {
  readonly local: string;
  readonly at: string;
  readonly domain: string;
}

export function splitEmail(email: string): EmailParts {
  const i = email.indexOf("@");
  if (i < 0) return { local: email, at: "", domain: "" };
  return { local: email.slice(0, i), at: "@", domain: email.slice(i + 1) };
}

/** Scrub window (contact `t`) in which letters appear; the knot ties between .1 and .55. */
export const REVEAL_START = 0.2;
export const REVEAL_END = 0.5;

/** The `t` at which each of `length` characters appears; `atIndex` appears first. */
export function revealTimes(length: number, atIndex: number): number[] {
  if (length <= 0) return [];
  const center = Math.min(Math.max(atIndex, 0), length - 1);
  const farthest = Math.max(center, length - 1 - center, 1);
  const out: number[] = [];
  for (let i = 0; i < length; i += 1) {
    const d = Math.abs(i - center) / farthest;
    out.push(REVEAL_START + (REVEAL_END - REVEAL_START) * d);
  }
  return out;
}
