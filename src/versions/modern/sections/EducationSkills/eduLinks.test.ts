import { describe, expect, it } from "vite-plus/test";
import { getContent } from "../../../../content";
import {
  linkEducation,
  matchesSkill,
  nodeLevel,
  normalizeLabel,
  orderEducation,
  yearsLabel,
} from "./eduLinks";

const es = getContent("es");
const en = getContent("en");
const links = linkEducation(es.education, es.skills);
const idsOf = (educationId: string): readonly string[] =>
  links.byEducation.get(educationId)?.skillIds ?? [];

describe("normalizeLabel", () => {
  it("lowercases, strips accents and punctuation", () => {
    expect(normalizeLabel("React.js")).toBe("react js");
    expect(normalizeLabel("Figma (Software)")).toBe("figma software");
    expect(normalizeLabel("Psicología Cognitiva")).toBe("psicologia cognitiva");
    expect(normalizeLabel("  Agile & Waterfall  ")).toBe("agile waterfall");
  });
});

describe("matchesSkill (whole words only, nothing invented)", () => {
  it("matches the skill as a whole-word sequence inside a longer label", () => {
    expect(matchesSkill("React.js", "React")).toBe(true);
    expect(matchesSkill("React Hooks", "React")).toBe(true);
    expect(matchesSkill("Tailwind CSS", "Tailwind")).toBe(true);
    expect(matchesSkill("Figma (Software)", "Figma")).toBe(true);
    expect(matchesSkill("Express.js", "Express")).toBe(true);
    expect(matchesSkill("Postman API", "Postman")).toBe(true);
    expect(matchesSkill("Node.js", "Node.js")).toBe(true);
  });

  it("does not match partial words or neighbouring tools", () => {
    expect(matchesSkill("React Hooks", "React Native")).toBe(false);
    expect(matchesSkill("GitHub", "Git")).toBe(false);
    expect(matchesSkill("SQL", "SQLite")).toBe(false);
    expect(matchesSkill("Relational Databases", "PostgreSQL")).toBe(false);
    expect(matchesSkill("Vue.js", "Next.js")).toBe(false);
    expect(matchesSkill("Document Object Model", "HTML5")).toBe(false);
  });

  it("knows that sqlite3 is SQLite", () => {
    expect(matchesSkill("Manejo de base de datos con sqlite3", "SQLite")).toBe(true);
  });
});

describe("linkEducation (real content)", () => {
  it("links each course to the skills it lists, in category order", () => {
    expect(idsOf("codo-a-codo")).toEqual(
      expect.arrayContaining(["react", "javascript", "node-js", "express", "git", "python"])
    );
    expect(idsOf("forit-advanced")).toEqual(
      expect.arrayContaining(["react", "typescript", "tailwind", "docker"])
    );
    expect(idsOf("cilsa-testing")).toEqual(["postman"]);
    expect(idsOf("eth-kipu")).toEqual(["solidity"]);
    expect(idsOf("talento-tech-figma")).toEqual(["figma"]);
    expect(idsOf("talento-tech-python")).toEqual(["python", "sqlite"]);
  });

  it("never invents a link: a skill the course does not list stays unlinked", () => {
    expect(idsOf("codo-a-codo")).not.toContain("next-js");
    expect(idsOf("codo-a-codo")).not.toContain("typescript");
    expect(idsOf("cilsa-testing")).not.toContain("python");
    expect(links.bySkill.get("claude") ?? []).toEqual([]);
    expect(links.bySkill.get("opencode") ?? []).toEqual([]);
  });

  it("keeps non-technical listed labels as extras instead of dropping or forcing them", () => {
    const uba = links.byEducation.get("uba-psychology");
    expect(uba?.skillIds).toEqual([]);
    expect(uba?.extra).toEqual(
      expect.arrayContaining(["Psicología Cognitiva", "Research Methods"])
    );
    const cilsa = links.byEducation.get("cilsa-testing");
    expect(cilsa?.extra).toEqual(expect.arrayContaining(["Selenium WebDriver", "Robot Framework"]));
    // A label that matched a skill is not repeated as an extra.
    expect(cilsa?.extra).not.toContain("Postman API");
  });

  it("only references skills that exist, with the right per-category counts", () => {
    const all = new Map(es.skills.flatMap((c) => c.skills.map((s) => [s.id, c.id] as const)));
    for (const link of links.byEducation.values()) {
      for (const id of link.skillIds) expect(all.has(id)).toBe(true);
      const total = Object.values(link.perCategory).reduce((a, b) => a + b, 0);
      expect(total).toBe(link.skillIds.length);
    }
    expect(links.byEducation.get("forit-advanced")?.perCategory.frontend_ui).toBe(3);
    expect(links.byEducation.get("forit-advanced")?.perCategory.tools_devops).toBe(1);
    expect(links.byEducation.get("forit-advanced")?.perCategory.ai_agents).toBe(0);
  });

  it("builds the inverse index: which courses fed a skill", () => {
    expect(links.bySkill.get("python")).toEqual(
      expect.arrayContaining(["talento-tech-python", "talento-tech-ux", "codo-a-codo"])
    );
    expect(links.bySkill.get("solidity")).toEqual(["eth-kipu"]);
  });

  it("does not depend on the language", () => {
    const other = linkEducation(en.education, en.skills);
    for (const [id, link] of links.byEducation)
      expect(other.byEducation.get(id)?.skillIds).toEqual(link.skillIds);
  });
});

describe("orderEducation", () => {
  it("puts the degree first and keeps the recency order of the rest", () => {
    const ordered = orderEducation(es.education);
    expect(ordered[0].kind).toBe("degree");
    expect(ordered[0].id).toBe("uba-psychology");
    const rest = ordered.slice(1).map((e) => e.id);
    expect(rest).toEqual(es.education.filter((e) => e.kind !== "degree").map((e) => e.id));
    expect(ordered).toHaveLength(es.education.length);
  });

  it("does not mutate its input", () => {
    const before = es.education.map((e) => e.id);
    orderEducation(es.education);
    expect(es.education.map((e) => e.id)).toEqual(before);
  });
});

describe("yearsLabel (year only, never a percentage)", () => {
  const item = (start: string, end: string | null) => ({ start, end }) as never;
  it("shows an ongoing study as 'year — present'", () => {
    expect(yearsLabel(item("2021-01", null), "presente")).toBe("2021 — presente");
    expect(yearsLabel(item("2021-01", null), "present")).toBe("2021 — present");
  });
  it("collapses a range inside one year", () => {
    expect(yearsLabel(item("2026-01", "2026-01"), "presente")).toBe("2026");
    expect(yearsLabel(item("2025-04", "2025-06"), "presente")).toBe("2025");
  });
  it("shows a multi-year range", () => {
    expect(yearsLabel(item("2024-08", "2025-02"), "presente")).toBe("2024 — 2025");
  });
});

describe("nodeLevel (how brightly a crossing glows)", () => {
  it("is 0 for no link and grows with the number of skills, capped at 1", () => {
    expect(nodeLevel(0)).toBe(0);
    let prev = 0;
    for (let n = 1; n <= 12; n += 1) {
      const v = nodeLevel(n);
      expect(v).toBeGreaterThan(prev);
      expect(v).toBeLessThanOrEqual(1);
      prev = Math.max(prev, v);
    }
    expect(nodeLevel(1)).toBeGreaterThan(0.2);
    expect(nodeLevel(99)).toBe(1);
  });
});
