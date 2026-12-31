import { describe, expect, it, vi } from "vite-plus/test";
import { computeDuration } from "../../../../application/duration";
import { getContent } from "../../../../content";
import {
  currentYearMonth,
  dedupeFacts,
  findPromotion,
  formatYearMonth,
  monthsInclusive,
  sortByStartDesc,
  splitHighlights,
  splitPromotion,
  yearMarks,
} from "./timeline";

const NOW = new Date(2026, 11, 31);
const LABELS = { month: "month", months: "months", year: "year", years: "years" };

describe("monthsInclusive", () => {
  it("counts both the first and the last month, like computeDuration", () => {
    expect(monthsInclusive("2025-12", "2026-03", NOW)).toBe(4);
    expect(monthsInclusive("2026-04", null, NOW)).toBe(9);
    expect(monthsInclusive("2024-01", null, NOW)).toBe(36);
    expect(monthsInclusive("2026-04", "2026-04", NOW)).toBe(1);
  });

  it("agrees with computeDuration for every job of the content", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    try {
      for (const job of getContent("en").experience) {
        const months = monthsInclusive(job.start, job.end, NOW);
        const text = computeDuration(
          formatYearMonth(job.start, "en"),
          job.end ? formatYearMonth(job.end, "en") : "Present",
          "en",
          LABELS
        );
        const expected = months >= 12 ? `${Math.floor(months / 12)} year` : `${months} month`;
        expect(text.startsWith(expected)).toBe(true);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("never goes below one month, even for inverted input", () => {
    expect(monthsInclusive("2026-05", "2026-01", NOW)).toBe(1);
  });
});

describe("currentYearMonth", () => {
  it("formats a date as YYYY-MM", () => {
    expect(currentYearMonth(new Date(2026, 0, 9))).toBe("2026-01");
    expect(currentYearMonth(NOW)).toBe("2026-12");
  });
});

describe("formatYearMonth", () => {
  it("renders short month names per language", () => {
    expect(formatYearMonth("2026-04", "en")).toBe("Apr 2026");
    expect(formatYearMonth("2026-04", "es")).toBe("Abr 2026");
    expect(formatYearMonth("2024-01", "es")).toBe("Ene 2024");
  });
});

describe("yearMarks (graduations on the tape; the present is at the top)", () => {
  it("puts a mark on every January boundary, measured in months from the top", () => {
    // 2024-01 .. 2026-12 = 36 months. 1 Jan 2026 is 12 months above the start of 2025... from top: 12.
    expect(yearMarks("2024-01", 36)).toEqual([
      { year: 2026, offset: 12 },
      { year: 2025, offset: 24 },
      { year: 2024, offset: 36 },
    ]);
  });

  it("has none when the job never crosses a year boundary", () => {
    expect(yearMarks("2026-04", 9)).toEqual([]);
  });

  it("marks the boundary inside a short job", () => {
    // 2025-12 .. 2026-03: January 2026 is 3 months from the top.
    expect(yearMarks("2025-12", 4)).toEqual([{ year: 2026, offset: 3 }]);
  });
});

describe("sortByStartDesc", () => {
  it("orders the most recent start first without mutating the input", () => {
    const jobs = getContent("en").experience;
    const sorted = sortByStartDesc(jobs);
    expect(sorted.map((j) => j.id)).toEqual(["mentelem", "forit", "freelance"]);
    expect(jobs.map((j) => j.id)).toEqual(["mentelem", "freelance", "forit"]);
  });
});

describe("splitHighlights", () => {
  it("shows up to `max` and keeps the rest for a disclosure", () => {
    expect(splitHighlights(["a", "b", "c", "d", "e"], 4)).toEqual({
      shown: ["a", "b", "c", "d"],
      hidden: ["e"],
    });
    expect(splitHighlights(["a", "b"], 4)).toEqual({ shown: ["a", "b"], hidden: [] });
  });
});

describe("splitPromotion", () => {
  it("separates the new role from the achievements at the first colon", () => {
    expect(splitPromotion("Promoted internally to X — Quality: fewer bugs: yes")).toEqual({
      lead: "Promoted internally to X — Quality",
      rest: "fewer bugs: yes",
    });
  });

  it("keeps the whole text when there is no colon", () => {
    expect(splitPromotion("No colon here")).toEqual({ lead: "", rest: "No colon here" });
  });
});

describe("findPromotion", () => {
  it("points at the ForIT quality promotion in both languages", () => {
    for (const lang of ["es", "en"] as const) {
      const forit = getContent(lang).experience.find((j) => j.id === "forit");
      expect(forit).toBeDefined();
      const promotion = findPromotion(forit!);
      expect(promotion).not.toBeNull();
      expect(forit!.highlights[promotion!.highlight]).toContain("Quality");
    }
  });

  it("is null for jobs without a promotion", () => {
    const mentelem = getContent("en").experience.find((j) => j.id === "mentelem");
    expect(findPromotion(mentelem!)).toBeNull();
  });
});

describe("dedupeFacts", () => {
  it("drops repeats regardless of case and surrounding spaces, keeping the first", () => {
    expect(dedupeFacts(["Full-time", "Remoto", " remoto "])).toEqual(["Full-time", "Remoto"]);
  });

  it("drops empty entries", () => {
    expect(dedupeFacts(["A", "", "  "])).toEqual(["A"]);
  });
});
