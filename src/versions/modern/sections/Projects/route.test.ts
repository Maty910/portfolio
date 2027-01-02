import { describe, expect, it } from "vite-plus/test";
import { buildProjectUrl, readProjectSlug } from "./route";

const KNOWN = ["hemogram", "pantheon"] as const;

describe("readProjectSlug", () => {
  it("reads a known slug", () => {
    expect(readProjectSlug("?project=hemogram", KNOWN)).toBe("hemogram");
    expect(readProjectSlug("?gl=0&project=pantheon", KNOWN)).toBe("pantheon");
  });

  it("ignores missing, empty and unknown slugs", () => {
    expect(readProjectSlug("", KNOWN)).toBeNull();
    expect(readProjectSlug("?project=", KNOWN)).toBeNull();
    expect(readProjectSlug("?project=nope", KNOWN)).toBeNull();
    expect(readProjectSlug("?project=hemogram%20x", KNOWN)).toBeNull();
  });
});

describe("buildProjectUrl", () => {
  const here = { pathname: "/", search: "", hash: "" };

  it("adds the param and keeps path, hash and other params (version switch, debug flags)", () => {
    expect(buildProjectUrl({ pathname: "/", search: "?gl=0", hash: "#projects" }, "hemogram")).toBe(
      "/?gl=0&project=hemogram#projects"
    );
    expect(buildProjectUrl({ ...here, search: "?v=2027" }, "pantheon")).toBe(
      "/?v=2027&project=pantheon"
    );
  });

  it("replaces an existing slug instead of stacking params", () => {
    expect(buildProjectUrl({ ...here, search: "?project=hemogram" }, "pantheon")).toBe(
      "/?project=pantheon"
    );
  });

  it("removes the param on close and leaves a clean URL when nothing else is left", () => {
    expect(buildProjectUrl({ ...here, search: "?project=hemogram" }, null)).toBe("/");
    expect(
      buildProjectUrl({ pathname: "/", search: "?project=hemogram&gl=0", hash: "#projects" }, null)
    ).toBe("/?gl=0#projects");
  });

  it("never touches the classic path", () => {
    expect(buildProjectUrl({ pathname: "/v/2026", search: "", hash: "" }, "hemogram")).toBe(
      "/v/2026?project=hemogram"
    );
  });
});
