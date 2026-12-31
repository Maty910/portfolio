import { useEffect, useState } from "react";
import { formatLocalTime, msUntilNextMinute } from "./clock";

/**
 * "HH:MM" at a fixed UTC offset. React state changes once per minute, aligned to the wall clock;
 * never per frame. Re-syncs when a hidden tab comes back (timers are throttled there).
 */
export function useLocalTime(utcOffsetHours: number): string {
  const [time, setTime] = useState(() => formatLocalTime(Date.now(), utcOffsetHours));

  useEffect(() => {
    let id = 0;
    const tick = (): void => {
      setTime(formatLocalTime(Date.now(), utcOffsetHours));
      id = window.setTimeout(tick, msUntilNextMinute(Date.now()));
    };
    const onVisible = (): void => {
      if (document.hidden) return;
      window.clearTimeout(id);
      tick();
    };
    tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [utcOffsetHours]);

  return time;
}
