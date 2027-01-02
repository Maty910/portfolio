/**
 * Build-time facts about this very site (it is its own case study in "How I work").
 * The commit count is computed by the Vite `define` in vite.config.ts and must never be
 * hard-coded; when git or the full history is unavailable on the deploy host the number is simply omitted.
 */

declare const __P27_COMMITS__: string | undefined;

/**
 * Last commit of the old site: the 2027 rebuild is everything after it. Counting from a fixed base
 * (not `main..HEAD`) keeps the number meaningful after the branch is merged into main.
 */
export const P27_BASE_COMMIT = "134712b";

/** Run by vite.config.ts at build time. Fails (and the number is omitted) when history lacks the base. */
export const COMMIT_COUNT_COMMAND = `git rev-list --count ${P27_BASE_COMMIT}..HEAD`;

/** Parses `git rev-list --count` output. Returns null for anything that is not a positive integer. */
export function parseCommitCount(raw: string | null | undefined): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n > 0 ? n : null;
}

/** Number of commits of the 2027 rebuild (since P27_BASE_COMMIT), or null when it could not be computed at build. */
export function getCommitCount(): number | null {
  const raw = typeof __P27_COMMITS__ === "undefined" ? undefined : __P27_COMMITS__;
  return parseCommitCount(raw);
}

/** The branch every lane merges into (stable, part of the story). */
export const BUILD_BRANCH = "feat/portfolio-2027";
