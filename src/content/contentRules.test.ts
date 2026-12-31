import { describe, expect, it } from "vite-plus/test";
import { getContent } from "./index";
import { profileData } from "./profile";
import { projectsData } from "./projects";

const LOCALES = ["es", "en"] as const;

// Vite resolves the glob at transform time, so a missing or renamed PDF fails the CV test below.
const cvFiles = import.meta.glob("../../public/CV/*.pdf", {
  eager: true,
  query: "?url",
  import: "default",
});

/** Every human-readable string of a locale's content (URLs and asset paths are not copy). */
function collectCopy(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    if (!/^(\/|https?:|mailto:)/.test(value)) out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectCopy(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectCopy(item, out);
  }
  return out;
}

describe.each(LOCALES)("content rules (%s)", (locale) => {
  const copy = collectCopy(getContent(locale));

  it("has copy to check", () => {
    expect(copy.length).toBeGreaterThan(30);
  });

  it("never frames the person as a teacher or English tutor", () => {
    const banned = /teach|profesor(?!ado)|docente|clases? de ingl[eé]s|english (class|lesson)s?/i;
    expect(copy.filter((text) => banned.test(text))).toEqual([]);
  });

  it("publishes no phone numbers", () => {
    const phoneLike =
      /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{2,4}[\s.-]\d{3,4}[\s.-]\d{3,4}/;
    const phoneWord = /\b(?:tel|tel[eé]fono|phone|whatsapp)\b/i;
    expect(copy.filter((text) => phoneLike.test(text) || phoneWord.test(text))).toEqual([]);
  });

  it("states no salary expectations", () => {
    const salary =
      /salari|sueldo|pretensi[oó]n(?:es)? (?:salarial|econ[oó]mic)|remuneraci|compensation|\bUSD\b|\bARS\b|per hour|por hora/i;
    expect(copy.filter((text) => salary.test(text))).toEqual([]);
  });

  it("points the CV at an existing file in public/", () => {
    const available = Object.keys(cvFiles).map((key) => `/CV/${key.split("/").pop()}`);
    expect(available).toContain(getContent(locale).profile.cv);
  });
});

describe("facts that must not drift", () => {
  it("keeps the ForIT role between 2025-12 and 2026-03", () => {
    for (const locale of LOCALES) {
      const forit = getContent(locale).experience.find((item) => item.id === "forit");
      expect(forit?.start).toBe("2025-12");
      expect(forit?.end).toBe("2026-03");
    }
  });

  it("links the Marraccini project to the live site", () => {
    const marra = projectsData.find((project) => project.slug === "portafolio-marraccini");
    expect(marra?.links.live).toBe("https://joaquinmarraccini.com/");
  });

  it("ships a distinct CV per locale", () => {
    expect(profileData.cv.es).not.toBe(profileData.cv.en);
  });
});
