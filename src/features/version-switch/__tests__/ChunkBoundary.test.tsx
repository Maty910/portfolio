import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ChunkBoundary } from "../ChunkBoundary";
import { claimReload } from "../chunkReload";

const memory = (): Pick<Storage, "getItem" | "setItem"> => {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
};

describe("claimReload", () => {
  it("allows one reload, then refuses another inside the window", () => {
    const storage = memory();
    expect(claimReload(storage, 100_000)).toBe(true);
    expect(claimReload(storage, 105_000)).toBe(false);
    expect(claimReload(storage, 130_000)).toBe(true);
  });

  it("never reloads when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => undefined,
    };
    expect(claimReload(blocked, 100_000)).toBe(false);
  });
});

describe("ChunkBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("renders the fallback instead of unmounting the page when a child throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const Broken = (): never => {
      throw new Error("Failed to fetch dynamically imported module");
    };
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => {
      root.render(
        <main>
          <p>kept</p>
          <ChunkBoundary fallback={<div id="placeholder" />}>
            <Broken />
          </ChunkBoundary>
        </main>
      );
    });
    expect(host.querySelector("p")?.textContent).toBe("kept");
    expect(host.querySelector("#placeholder")).not.toBeNull();
    act(() => root.unmount());
  });
});
