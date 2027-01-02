import { describe, expect, it } from "vite-plus/test";
import { getContent } from "../../content";
import type { Experience, Project } from "../../domain";
import {
  buildPeriod,
  formatYearMonth,
  getCoverImage,
  getCurrentEmployer,
  getFileName,
  getInitial,
  getSocialUrl,
  splitProjectsByTier,
  toProjectCard,
} from "./viewModels";

const durationLabels = { month: "month", months: "months", year: "year", years: "years" };

const baseProject: Project = {
  slug: "demo",
  tier: "selected",
  status: "active",
  kind: "personal",
  technologies: ["TypeScript"],
  images: [],
  links: {},
  title: "Demo",
  summary: "Short",
  description: "Long",
  highlights: [],
};

describe("toProjectCard", () => {
  it("maps links and flattens images to their src", () => {
    const card = toProjectCard({
      ...baseProject,
      images: [{ src: "/a.webp", width: 800, height: 600 }],
      links: { repo: "https://r", live: "https://l", extra: "https://e" },
    });

    expect(card).toMatchObject({
      slug: "demo",
      title: "Demo",
      summary: "Short",
      description: "Long",
      images: ["/a.webp"],
      repoUrl: "https://r",
      liveUrl: "https://l",
      extraUrl: "https://e",
    });
  });

  it("keeps an image-less project with no images and no links", () => {
    const card = toProjectCard(baseProject);

    expect(card.images).toEqual([]);
    expect(card.repoUrl).toBeUndefined();
    expect(card.liveUrl).toBeUndefined();
  });
});

describe("getCoverImage / getInitial", () => {
  it("returns the first image or undefined", () => {
    expect(getCoverImage(toProjectCard(baseProject))).toBeUndefined();
    expect(getCoverImage({ ...toProjectCard(baseProject), images: ["/a.webp", "/b.webp"] })).toBe(
      "/a.webp"
    );
  });

  it("uses the first letter-or-digit, uppercased", () => {
    expect(getInitial("odin-voice")).toBe("O");
    expect(getInitial("  «hemogram»")).toBe("H");
    expect(getInitial("---")).toBe("•");
  });
});

describe("splitProjectsByTier", () => {
  it("keeps featured and selected in the main grid and sends archive apart, preserving order", () => {
    const projects: Project[] = [
      { ...baseProject, slug: "a", tier: "featured" },
      { ...baseProject, slug: "b", tier: "selected" },
      { ...baseProject, slug: "c", tier: "archive" },
    ];

    const { primary, archive } = splitProjectsByTier(projects);

    expect(primary.map((p) => p.slug)).toEqual(["a", "b"]);
    expect(archive.map((p) => p.slug)).toEqual(["c"]);
  });

  it("splits the real content: new image-less projects are in the main grid", () => {
    const { primary, archive } = splitProjectsByTier(getContent("en").projects);
    const slugs = primary.map((p) => p.slug);

    expect(slugs).toEqual(expect.arrayContaining(["hemogram", "pantheon", "odin-voice"]));
    expect(slugs).toContain("kipubank-v3");
    expect(archive.length).toBeGreaterThan(0);
    expect(archive.every((p) => !slugs.includes(p.slug))).toBe(true);
  });

  it("exposes the Marraccini live URL from content", () => {
    const card = splitProjectsByTier(getContent("es").projects).primary.find(
      (p) => p.slug === "portafolio-marraccini"
    );

    expect(card?.liveUrl).toBe("https://joaquinmarraccini.com/");
  });
});

describe("formatYearMonth", () => {
  it("formats per locale", () => {
    expect(formatYearMonth("2026-04", "en")).toBe("Apr 2026");
    expect(formatYearMonth("2026-04", "es")).toBe("Abr 2026");
    expect(formatYearMonth("2025-12", "es")).toBe("Dic 2025");
  });
});

describe("buildPeriod", () => {
  it("builds a month-precision period with a duration", () => {
    const period = buildPeriod({
      start: "2025-12",
      end: "2026-03",
      locale: "en",
      presentLabel: "Present",
      labels: durationLabels,
    });

    expect(period).toEqual({ start: "Dec 2025", end: "Mar 2026", duration: "4 months" });
  });

  it("uses the present label for an open range", () => {
    const period = buildPeriod({
      start: "2024-01",
      end: null,
      locale: "es",
      presentLabel: "Presente",
      labels: durationLabels,
    });

    expect(period.start).toBe("Ene 2024");
    expect(period.end).toBe("Presente");
  });

  it("shows years only with year precision", () => {
    const period = buildPeriod({
      start: "2021-01",
      end: null,
      locale: "en",
      presentLabel: "Present",
      labels: durationLabels,
      precision: "year",
    });

    expect(period.start).toBe("2021");
    expect(period.end).toBe("Present");
  });
});

describe("profile helpers", () => {
  const { profile } = getContent("en");

  it("finds social urls by network", () => {
    expect(getSocialUrl(profile, "github")).toBe("https://github.com/Maty910");
    expect(getSocialUrl(profile, "website")).toBeUndefined();
  });

  it("extracts the file name from a public path", () => {
    expect(getFileName("/CV/CV Matias Chacon.pdf")).toBe("CV Matias Chacon.pdf");
    expect(getFileName("plain.pdf")).toBe("plain.pdf");
  });
});

describe("getCurrentEmployer", () => {
  const job = (id: string, over: Partial<Experience>): Experience => ({
    id,
    company: id,
    employmentType: "full-time",
    workMode: "remote",
    start: "2024-01",
    end: null,
    position: "Dev",
    location: "Remote",
    summary: "",
    highlights: [],
    technologies: [],
    ...over,
  });

  it("prefers an open non-freelance role", () => {
    const list = [
      job("freelance", { employmentType: "freelance" }),
      job("acme", {}),
      job("old", { end: "2023-01" }),
    ];

    expect(getCurrentEmployer(list)?.company).toBe("acme");
  });

  it("falls back to any open role, then undefined", () => {
    expect(getCurrentEmployer([job("f", { employmentType: "freelance" })])?.company).toBe("f");
    expect(getCurrentEmployer([job("old", { end: "2023-01" })])).toBeUndefined();
  });

  it("resolves Mentelem on the real content", () => {
    expect(getCurrentEmployer(getContent("en").experience)?.company).toBe("Mentelem");
  });
});
