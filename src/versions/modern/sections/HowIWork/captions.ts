/**
 * Which beat the scrub is in: the last one that has started. `starts` is ascending; before the
 * first and after the last, those stay current, so there is never an empty caption.
 */
export function nearestBeat(starts: readonly number[], t: number): number {
  let current = 0;
  while (current + 1 < starts.length && t >= starts[current + 1]) current += 1;
  return current;
}
