import { describe, it, expect } from "vite-plus/test";
import { createVersionStore, STORAGE_KEY } from "../versionStorage";

function fakeStorage(opts: { throwOnGet?: boolean; throwOnSet?: boolean } = {}) {
  const data = new Map<string, string>();
  return {
    data,
    getItem(k: string) {
      if (opts.throwOnGet) throw new Error("denied");
      return data.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (opts.throwOnSet) throw new Error("quota");
      data.set(k, v);
    },
  };
}

describe("createVersionStore", () => {
  it("uses the documented key", () => {
    expect(STORAGE_KEY).toBe("mchacon:site-version");
  });
  it("writes then reads", () => {
    const s = fakeStorage();
    const store = createVersionStore(s);
    expect(store.read()).toBeNull();
    store.write("2026");
    expect(s.data.get(STORAGE_KEY)).toBe("2026");
    expect(store.read()).toBe("2026");
  });
  it("does not throw when read throws", () => {
    const store = createVersionStore(fakeStorage({ throwOnGet: true }));
    expect(store.read()).toBeNull();
  });
  it("does not throw when write throws", () => {
    const store = createVersionStore(fakeStorage({ throwOnSet: true }));
    expect(() => store.write("2026")).not.toThrow();
  });
  it("works with no storage (SSR / blocked)", () => {
    const store = createVersionStore(null);
    expect(store.read()).toBeNull();
    expect(() => store.write("2027")).not.toThrow();
  });
});
