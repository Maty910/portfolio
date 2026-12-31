import { describe, expect, it } from "vite-plus/test";
import { getCommitCount, parseCommitCount } from "./buildInfo";

describe("parseCommitCount", () => {
  it("parses git output", () => {
    expect(parseCommitCount("112\n")).toBe(112);
    expect(parseCommitCount(" 7 ")).toBe(7);
  });

  it("falls back to null when git is unavailable or output is garbage", () => {
    expect(parseCommitCount("")).toBeNull();
    expect(parseCommitCount(undefined)).toBeNull();
    expect(parseCommitCount(null)).toBeNull();
    expect(parseCommitCount("fatal: bad revision 'main..HEAD'")).toBeNull();
    expect(parseCommitCount("0")).toBeNull();
    expect(parseCommitCount("-3")).toBeNull();
    expect(parseCommitCount("12abc")).toBeNull();
  });

  it("getCommitCount never throws, with or without the build define", () => {
    const value = getCommitCount();
    expect(value === null || (Number.isInteger(value) && value > 0)).toBe(true);
  });
});
