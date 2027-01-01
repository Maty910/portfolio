import { describe, expect, it } from "vite-plus/test";
import { typewriterStep } from "./useTypewriter";

describe("typewriterStep", () => {
  const words = ["ab", "c"] as const;
  const run = (steps: number) => {
    let state = { index: 0, sub: 0, phase: "typing" as const } as Parameters<
      typeof typewriterStep
    >[0];
    const seen: string[] = [];
    for (let i = 0; i < steps; i += 1) {
      state = typewriterStep(state, words);
      seen.push(`${state.index}:${state.sub}:${state.phase}`);
    }
    return seen;
  };

  it("types a word, pauses on it, deletes it and moves on to the next word", () => {
    expect(run(6)).toEqual([
      "0:1:typing",
      "0:2:paused",
      "0:2:deleting",
      "0:1:deleting",
      "1:0:typing",
      "1:1:paused",
    ]);
  });

  it("wraps around to the first word", () => {
    expect(run(9).at(-1)).toBe("0:1:typing");
  });

  it("survives a shorter word list (language switch)", () => {
    const state = typewriterStep({ index: 3, sub: 5, phase: "typing" }, ["xy"]);
    expect(state).toEqual({ index: 3, sub: 2, phase: "paused" });
  });
});
