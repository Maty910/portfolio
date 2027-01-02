import { describe, expect, it } from "vite-plus/test";
import { REVEAL_END, REVEAL_START, revealTimes, splitEmail } from "./reveal";

describe("splitEmail", () => {
  it("splits at the @ so the knot has a glyph of its own and phones can break there", () => {
    expect(splitEmail("contact@mchacon.dev")).toEqual({
      local: "contact",
      at: "@",
      domain: "mchacon.dev",
    });
  });

  it("degrades gracefully when there is no @", () => {
    expect(splitEmail("nope")).toEqual({ local: "nope", at: "", domain: "" });
  });

  it("only splits on the first @", () => {
    expect(splitEmail("a@b@c")).toEqual({ local: "a", at: "@", domain: "b@c" });
  });
});

describe("revealTimes (letters unspool from the knot outwards)", () => {
  const email = "contact@mchacon.dev";
  const at = email.indexOf("@");
  const times = revealTimes(email.length, at);

  it("one time per character, all inside the scrub window", () => {
    expect(times).toHaveLength(email.length);
    for (const t of times) {
      expect(t).toBeGreaterThanOrEqual(REVEAL_START);
      expect(t).toBeLessThanOrEqual(REVEAL_END);
    }
  });

  it("the @ appears first and each side is monotonic with distance", () => {
    expect(times[at]).toBe(REVEAL_START);
    for (let i = at + 1; i < times.length; i += 1) expect(times[i]).toBeGreaterThan(times[i - 1]);
    for (let i = at - 1; i >= 0; i -= 1) expect(times[i]).toBeGreaterThan(times[i + 1]);
    expect(Math.max(...times)).toBeCloseTo(REVEAL_END, 6);
  });

  it("copes with degenerate inputs", () => {
    expect(revealTimes(0, 0)).toEqual([]);
    expect(revealTimes(1, 0)).toEqual([REVEAL_START]);
    expect(revealTimes(5, -1)).toHaveLength(5);
  });
});
