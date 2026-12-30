import { describe, it, expect } from "vite-plus/test";
import { buildVersionUrl, stripVersionParam } from "../versionUrl";

describe("stripVersionParam", () => {
  it("removes only v", () => {
    expect(stripVersionParam("?v=2026&a=1")).toBe("?a=1");
  });
  it("returns empty string when nothing remains", () => {
    expect(stripVersionParam("?v=2026")).toBe("");
    expect(stripVersionParam("")).toBe("");
  });
  it("leaves other params untouched", () => {
    expect(stripVersionParam("?a=1&b=2")).toBe("?a=1&b=2");
  });
});

describe("buildVersionUrl", () => {
  it("2026 -> /v/2026, preserving hash and dropping v", () => {
    expect(
      buildVersionUrl("2026", { pathname: "/", search: "?v=2026", hash: "#projects" }),
    ).toBe("/v/2026#projects");
  });
  it("2026 keeps other query params", () => {
    expect(
      buildVersionUrl("2026", { pathname: "/", search: "?a=1&v=2027", hash: "" }),
    ).toBe("/v/2026?a=1");
  });
  it("2027 -> /, preserving hash and other params", () => {
    expect(
      buildVersionUrl("2027", { pathname: "/v/2026", search: "?a=1", hash: "#about" }),
    ).toBe("/?a=1#about");
  });
  it("2027 drops v param", () => {
    expect(
      buildVersionUrl("2027", { pathname: "/v/2026/", search: "?v=2026", hash: "" }),
    ).toBe("/");
  });
});
