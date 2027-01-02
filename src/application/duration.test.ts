import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { computeDuration, type DurationLabels } from "./duration";

const en: DurationLabels = {
  month: "month",
  months: "months",
  year: "year",
  years: "years",
};

const es: DurationLabels = {
  month: "mes",
  months: "meses",
  year: "año",
  years: "años",
};

describe("computeDuration", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns 1 month when start and end are the same month", () => {
    expect(computeDuration("Apr 2026", "Apr 2026", "en", en)).toBe("1 month");
    expect(computeDuration("Apr 2026", "Apr 2026", "es", es)).toBe("1 mes");
  });

  it("counts inclusive months under a year", () => {
    expect(computeDuration("Jan 2026", "Jun 2026", "en", en)).toBe("6 months");
    expect(computeDuration("Jan 2026", "Jun 2026", "es", es)).toBe("6 meses");
  });

  it("formats 12+ months in years", () => {
    expect(computeDuration("Jan 2025", "Dec 2025", "en", en)).toBe("1 year");
    expect(computeDuration("Jan 2025", "Dec 2025", "es", es)).toBe("1 año");
    expect(computeDuration("Jan 2023", "Dec 2025", "en", en)).toBe("3 years");
    expect(computeDuration("Jan 2023", "Dec 2025", "es", es)).toBe("3 años");
  });

  it("uses the current date for Present / Presente", () => {
    expect(computeDuration("Jan 2026", "Present", "en", en)).toBe("6 months");
    expect(computeDuration("Jan 2025", "Presente", "es", es)).toBe("1 año");
  });

  it("falls back to 1 month and warns on invalid or reversed ranges", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(computeDuration("garbage", "Apr 2026", "en", en)).toBe("1 month");
    expect(computeDuration("Jun 2026", "Jan 2026", "es", es)).toBe("1 mes");
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
