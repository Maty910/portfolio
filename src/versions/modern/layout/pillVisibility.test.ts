import { describe, expect, it } from "vite-plus/test";
import { nextPillAway, PILL_END_ZONE, PILL_TOP_ZONE, restedPillAway } from "./pillVisibility";

const MAX = 10_000;
const start = { away: false, lastY: 0 };

describe("nextPillAway", () => {
  it("is visible at the top of the page whatever the direction", () => {
    expect(nextPillAway({ away: true, lastY: 300 }, PILL_TOP_ZONE - 1, MAX).away).toBe(false);
  });

  it("is visible at the end of the page", () => {
    expect(nextPillAway({ away: true, lastY: 9000 }, MAX - PILL_END_ZONE + 10, MAX).away).toBe(
      false
    );
  });

  it("gets out of the way while the reader scrolls down through the content", () => {
    expect(nextPillAway(start, 1200, MAX)).toEqual({ away: true, lastY: 1200 });
  });

  it("comes back as soon as the reader scrolls up", () => {
    expect(nextPillAway({ away: true, lastY: 3000 }, 2980, MAX)).toEqual({
      away: false,
      lastY: 2980,
    });
  });

  it("ignores jitter smaller than the dead zone", () => {
    const state = { away: true, lastY: 3000 };
    expect(nextPillAway(state, 2997, MAX).away).toBe(true);
    expect(nextPillAway({ away: false, lastY: 3000 }, 3003, MAX).away).toBe(false);
  });

  it("measures a slow scroll from the last decision, so it still adds up to a direction", () => {
    const a = nextPillAway({ away: false, lastY: 3000 }, 3004, MAX);
    expect(a).toEqual({ away: false, lastY: 3000 });
    expect(nextPillAway(a, 3009, MAX).away).toBe(true);
  });

  it("tucks away after a rest, except at the top and the end", () => {
    expect(restedPillAway(3000, MAX)).toBe(true);
    expect(restedPillAway(20, MAX)).toBe(false);
    expect(restedPillAway(MAX - 30, MAX)).toBe(false);
  });

  it("copes with a page shorter than its zones", () => {
    expect(nextPillAway({ away: true, lastY: 0 }, 50, 100).away).toBe(false);
  });
});
