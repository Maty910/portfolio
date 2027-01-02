import { useEffect } from "react";
import { nextPillAway, PILL_REST_MS, restedPillAway, type PillState } from "./pillVisibility";

/**
 * Keeps `html[data-pill="away"]` in sync with the reader's scrolling (see pillVisibility.ts);
 * globals.css slides the pill out of the way for that state. One passive listener, one timer.
 */
export function useVersionPillVisibility(): void {
  useEffect(() => {
    const root = document.documentElement;
    let state: PillState = { away: false, lastY: window.scrollY };
    let rest = 0;

    const maxY = (): number => root.scrollHeight - window.innerHeight;
    const apply = (away: boolean): void => {
      if (away) root.dataset.pill = "away";
      else delete root.dataset.pill;
    };
    const onScroll = (): void => {
      state = nextPillAway(state, window.scrollY, maxY());
      apply(state.away);
      window.clearTimeout(rest);
      rest = window.setTimeout(() => {
        state = { away: restedPillAway(window.scrollY, maxY()), lastY: window.scrollY };
        apply(state.away);
      }, PILL_REST_MS);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(rest);
      delete root.dataset.pill;
    };
  }, []);
}
