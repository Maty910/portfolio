/** Local time at a fixed UTC offset, computed by hand so it never depends on the visitor's tz data. */

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

const pad = (n: number): string => String(n).padStart(2, "0");

/** "HH:MM" (24 h) at `utcOffsetHours` (e.g. -3 for Buenos Aires). */
export function formatLocalTime(now: Date | number, utcOffsetHours: number): string {
  const ms = (typeof now === "number" ? now : now.getTime()) + utcOffsetHours * HOUR_MS;
  const shifted = new Date(ms);
  return `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
}

/** Delay until the next wall-clock minute, so a once-a-minute tick never drifts. */
export function msUntilNextMinute(nowMs: number): number {
  const rest = MINUTE_MS - (((nowMs % MINUTE_MS) + MINUTE_MS) % MINUTE_MS);
  return Math.max(rest, 50);
}
