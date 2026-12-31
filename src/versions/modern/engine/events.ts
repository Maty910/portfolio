/** Window event the "skip intro" button dispatches; the stage listens and fast-forwards. */
export const SKIP_INTRO_EVENT = "hilos:skip-intro";

/**
 * Window event that asks the stage to play the intro again (the hero name is re-woven by the
 * threads), e.g. from a "back to top" link. If the page is not at the top yet the stage waits for
 * the scroll to arrive (at most 1.6 s). Ignored with reduced motion and in the Canvas 2D fallback.
 */
export const REPLAY_INTRO_EVENT = "hilos:replay-intro";
