import { describe, expect, it } from "vite-plus/test";
import { wrapIndex } from "./dialog";

describe("wrapIndex", () => {
  it("moves forward and wraps at the end", () => {
    expect(wrapIndex(3, 0, false)).toBe(1);
    expect(wrapIndex(3, 2, false)).toBe(0);
  });

  it("moves backwards and wraps at the start", () => {
    expect(wrapIndex(3, 2, true)).toBe(1);
    expect(wrapIndex(3, 0, true)).toBe(2);
  });

  it("enters the trap from outside at the right end", () => {
    expect(wrapIndex(4, -1, false)).toBe(0);
    expect(wrapIndex(4, -1, true)).toBe(3);
  });

  it("reports an empty trap", () => {
    expect(wrapIndex(0, -1, false)).toBe(-1);
  });
});
