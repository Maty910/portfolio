/**
 * Custom typewriter effect hook with proper cleanup
 * @param words - Array of words to cycle through
 * @param speed - Typing speed in ms (default: 50ms)
 * @param pause - Pause duration after completing a word (default: 2000ms)
 * @returns Current text being displayed
 */

import { useEffect, useReducer } from "react";

type Phase = "typing" | "paused" | "deleting";

interface TypewriterState {
  readonly index: number;
  readonly sub: number;
  readonly phase: Phase;
}

const START: TypewriterState = { index: 0, sub: 0, phase: "typing" };

/**
 * One step of the machine. Every step is taken from a timeout, never synchronously inside the
 * effect: reaching the end of a word pauses, the pause turns into deleting, and an empty word moves
 * on to the next one, all in the same step that got there.
 */
export function typewriterStep(state: TypewriterState, words: readonly string[]): TypewriterState {
  const word = words[state.index % words.length] ?? "";
  if (state.phase === "paused") return { ...state, phase: "deleting" };
  if (state.phase === "deleting") {
    const sub = Math.max(state.sub - 1, 0);
    return sub === 0
      ? { index: (state.index + 1) % words.length, sub: 0, phase: "typing" }
      : { ...state, sub };
  }
  const sub = Math.min(state.sub + 1, word.length);
  return { ...state, sub, phase: sub === word.length ? "paused" : "typing" };
}

export const useTypewriter = (words: readonly string[], speed = 50, pause = 2000): string => {
  const [state, step] = useReducer(
    (current: TypewriterState, list: readonly string[]) => typewriterStep(current, list),
    START
  );

  useEffect(() => {
    if (words.length === 0) return undefined;
    // Deleting is faster than typing; typing varies a little, for realism.
    const delay =
      state.phase === "paused"
        ? pause
        : state.phase === "deleting"
          ? speed / 2
          : speed + Math.random() * 20;
    const timeout = setTimeout(() => step(words), delay);
    return () => clearTimeout(timeout);
  }, [state, words, speed, pause]);

  const word = words[state.index % Math.max(words.length, 1)] ?? "";
  return word.substring(0, state.sub);
};
