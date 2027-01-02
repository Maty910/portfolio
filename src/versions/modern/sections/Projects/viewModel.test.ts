import { describe, expect, it } from "vite-plus/test";
import { getContent } from "../../../../content";
import { displayFor, estimateWideEm, groupByTier, metaLine, projectLinks } from "./viewModel";
import { projectsStrings } from "./strings";

const es = getContent("es").projects;
const en = getContent("en").projects;

describe("groupByTier", () => {
  it("returns featured, selected, archive in that order with every project exactly once", () => {
    const groups = groupByTier(es);
    expect(groups.map((g) => g.tier)).toEqual(["featured", "selected", "archive"]);
    expect(groups.flatMap((g) => g.projects.map((p) => p.slug)).sort()).toEqual(
      es.map((p) => p.slug).sort()
    );
    expect(groups[0].projects.map((p) => p.slug)).toEqual(["hemogram", "pantheon"]);
  });

  it("drops empty tiers", () => {
    expect(groupByTier(es.filter((p) => p.tier === "archive")).map((g) => g.tier)).toEqual([
      "archive",
    ]);
  });
});

describe("displayFor", () => {
  it("has a short display name and a wide measurement for every real project", () => {
    for (const p of es) {
      const d = displayFor(p);
      expect(d.lines.length).toBeGreaterThan(0);
      expect(d.lines.length).toBeLessThanOrEqual(2);
      for (const line of d.lines) expect(line.length).toBeLessThan(16);
      expect(d.wideEm).toBeGreaterThan(1);
    }
  });

  it("falls back to the real title for an unknown slug", () => {
    const d = displayFor({ slug: "x", title: "Something New" });
    expect(d.lines).toEqual(["Something New"]);
    expect(d.wideEm).toBe(estimateWideEm(["Something New"]));
  });
});

describe("projectLinks", () => {
  it("lists repo, live and extra in order, only what exists", () => {
    const kipu = es.find((p) => p.slug === "kipubank-v3")!;
    const links = projectLinks(kipu, projectsStrings.es);
    expect(links.map((l) => l.kind)).toEqual(["repo", "extra"]);
    expect(links[1].label).toBe("Etherscan");
    const marra = es.find((p) => p.slug === "portafolio-marraccini")!;
    expect(projectLinks(marra, projectsStrings.en).map((l) => l.kind)).toEqual(["repo", "live"]);
    const hemogram = es.find((p) => p.slug === "hemogram")!;
    expect(projectLinks(hemogram, projectsStrings.es)).toHaveLength(1);
  });

  it("every link is https", () => {
    for (const p of en)
      for (const l of projectLinks(p, projectsStrings.en)) expect(l.href).toMatch(/^https:\/\//);
  });
});

describe("metaLine", () => {
  it("combines kind and status in the page language", () => {
    expect(metaLine(es[0], projectsStrings.es)).toBe("Open source · Activo");
    expect(metaLine(en[0], projectsStrings.en)).toBe("Open source · Active");
  });
});
