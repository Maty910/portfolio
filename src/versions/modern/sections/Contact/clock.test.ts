import { describe, expect, it } from "vite-plus/test";
import { formatLocalTime, msUntilNextMinute } from "./clock";

const utc = (h: number, m: number, s = 0): number => Date.UTC(2026, 11, 31, h, m, s);

describe("formatLocalTime", () => {
  it("shifts UTC by the fixed offset (Buenos Aires = UTC-3)", () => {
    expect(formatLocalTime(utc(17, 7), -3)).toBe("14:07");
    expect(formatLocalTime(utc(3, 5), -3)).toBe("00:05");
  });

  it("wraps across midnight in both directions", () => {
    expect(formatLocalTime(utc(1, 30), -3)).toBe("22:30");
    expect(formatLocalTime(utc(23, 59), 2)).toBe("01:59");
  });

  it("accepts a Date and half-hour offsets", () => {
    expect(formatLocalTime(new Date(utc(12, 0)), 5.5)).toBe("17:30");
  });
});

describe("msUntilNextMinute", () => {
  it("lands on the next minute boundary", () => {
    expect(msUntilNextMinute(utc(10, 0, 0))).toBe(60_000);
    expect(msUntilNextMinute(utc(10, 0, 59) + 500)).toBe(500);
  });

  it("never returns a busy-loop delay", () => {
    expect(msUntilNextMinute(utc(10, 0, 59) + 999)).toBeGreaterThanOrEqual(50);
  });
});
