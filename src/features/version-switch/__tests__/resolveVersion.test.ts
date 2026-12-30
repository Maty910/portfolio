import { describe, it, expect } from "vite-plus/test";
import { resolveVersion } from "../resolveVersion";

const base = { pathname: "/", search: "", stored: null };

describe("resolveVersion", () => {
  it("defaults to 2027", () => {
    expect(resolveVersion(base)).toBe("2027");
  });

  it("uses the stored value when nothing else is present", () => {
    expect(resolveVersion({ ...base, stored: "2026" })).toBe("2026");
  });

  it("reads the path /v/2026 and /v/2027", () => {
    expect(resolveVersion({ ...base, pathname: "/v/2026" })).toBe("2026");
    expect(resolveVersion({ ...base, pathname: "/v/2027", stored: "2026" })).toBe("2027");
  });

  it("accepts a trailing slash", () => {
    expect(resolveVersion({ ...base, pathname: "/v/2026/" })).toBe("2026");
  });

  it("reads the ?v= query param", () => {
    expect(resolveVersion({ ...base, search: "?v=2026" })).toBe("2026");
    expect(resolveVersion({ ...base, search: "?a=1&v=2026" })).toBe("2026");
  });

  it("precedence: path > query > stored > default", () => {
    expect(
      resolveVersion({ pathname: "/v/2027", search: "?v=2026", stored: "2026" }),
    ).toBe("2027");
    expect(
      resolveVersion({ pathname: "/", search: "?v=2026", stored: "2027" }),
    ).toBe("2026");
    expect(resolveVersion({ pathname: "/", search: "", stored: "2026" })).toBe("2026");
  });

  it("ignores invalid values and falls through", () => {
    expect(resolveVersion({ pathname: "/v/2025", search: "?v=2026", stored: null })).toBe("2026");
    expect(resolveVersion({ pathname: "/", search: "?v=abc", stored: "2026" })).toBe("2026");
    expect(resolveVersion({ pathname: "/", search: "", stored: "nope" })).toBe("2027");
    expect(resolveVersion({ pathname: "/v/2026/extra", search: "", stored: null })).toBe("2027");
  });
});
