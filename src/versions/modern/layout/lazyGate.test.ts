import { describe, expect, it, vi } from "vite-plus/test";
import { createLazyGate, idsForLocation, lazyTargetOfHref } from "./lazyGate";

describe("idsForLocation", () => {
  it("needs nothing for the eager sections and the plain page", () => {
    expect(idsForLocation("", "")).toEqual([]);
    expect(idsForLocation("", "#how")).toEqual([]);
    expect(idsForLocation("?debug=perf", "#top")).toEqual([]);
  });

  it("needs the target and everything above it for a hash", () => {
    expect(idsForLocation("", "#projects")).toEqual(["projects"]);
    expect(idsForLocation("", "#skills")).toEqual(["projects", "experience", "skills"]);
    expect(idsForLocation("", "#contact")).toEqual(["projects", "experience", "skills", "contact"]);
  });

  it("needs Projects for a project link", () => {
    expect(idsForLocation("?project=hemogram", "")).toEqual(["projects"]);
    expect(idsForLocation("?v=2027&project=x", "")).toEqual(["projects"]);
  });

  it("prefers the hash over the query when both are present", () => {
    expect(idsForLocation("?project=x", "#experience")).toEqual(["projects", "experience"]);
  });
});

describe("lazyTargetOfHref", () => {
  it("recognises in-page links to lazy sections only", () => {
    expect(lazyTargetOfHref("#contact")).toBe("contact");
    expect(lazyTargetOfHref("#how")).toBeNull();
    expect(lazyTargetOfHref("https://x.dev/#contact")).toBeNull();
    expect(lazyTargetOfHref(null)).toBeNull();
  });

  it("treats a malformed percent-escape as no target instead of throwing", () => {
    expect(lazyTargetOfHref("#%E0%A4%A")).toBeNull();
    expect(idsForLocation("", "#%E0%A4%A")).toEqual([]);
    expect(idsForLocation("?project=x", "#%")).toEqual(["projects"]);
  });
});

describe("createLazyGate", () => {
  it("arms sections once and notifies only on change", () => {
    const gate = createLazyGate();
    const listener = vi.fn();
    gate.subscribe(listener);
    expect(gate.isArmed("projects")).toBe(false);
    gate.arm(["projects"]);
    gate.arm(["projects"]);
    expect(gate.isArmed("projects")).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("armAll arms every lazy section", () => {
    const gate = createLazyGate();
    gate.armAll();
    for (const id of ["projects", "experience", "skills", "contact", "finale"] as const)
      expect(gate.isArmed(id)).toBe(true);
  });

  it("tracks settled sections and stops notifying after unsubscribe", () => {
    const gate = createLazyGate();
    const listener = vi.fn();
    const off = gate.subscribe(listener);
    gate.settle("contact");
    expect(gate.isSettled("contact")).toBe(true);
    expect(gate.isSettled("skills")).toBe(false);
    off();
    gate.settle("skills");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
