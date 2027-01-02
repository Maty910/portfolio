import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { useSiteVersion } from "../useSiteVersion";
import { createVersionStore, type VersionStore } from "../versionStorage";
import type { SiteVersion } from "../version";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | undefined;
let root: Root | undefined;
let api: ReturnType<typeof useSiteVersion> | undefined;

function memoryStore(initial: SiteVersion | null = null): VersionStore {
  const data = new Map<string, string>();
  if (initial) data.set("mchacon:site-version", initial);
  return createVersionStore({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  });
}

function Probe({ store }: { store: VersionStore }) {
  const current = useSiteVersion(store);
  // Expose the latest API to the test body (assigning during render is a side effect).
  useEffect(() => {
    api = current;
  });
  return <span data-testid="version">{current.version}</span>;
}

function mount(store: VersionStore) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<Probe store={store} />));
}

const shown = () => container?.textContent;

/** jsdom fires popstate asynchronously after history.back(). */
async function goBack() {
  const fired = new Promise<void>((resolve) =>
    window.addEventListener("popstate", () => resolve(), { once: true })
  );
  await act(async () => {
    window.history.back();
    await fired;
  });
}

function switchTo(next: SiteVersion) {
  act(() => api?.switchTo(next));
}

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  api = undefined;
  delete document.documentElement.dataset.siteVersion;
});

describe("useSiteVersion history", () => {
  it("shows the 2027 entry again when going Back after switching to 2026", async () => {
    const store = memoryStore();
    mount(store);
    expect(shown()).toBe("2027");

    switchTo("2026");
    expect(shown()).toBe("2026");
    expect(window.location.pathname).toBe("/v/2026");
    expect(store.read()).toBe("2026");

    await goBack();
    expect(window.location.pathname).toBe("/");
    expect(shown()).toBe("2027");
  });

  it("restores ?project= and the version when going Back", async () => {
    mount(memoryStore());
    window.history.replaceState(null, "", "/?project=x");
    // Re-mount so the probe starts from the new URL.
    act(() => root?.unmount());
    container?.remove();
    mount(memoryStore());

    switchTo("2026");
    expect(window.location.pathname + window.location.search).toBe("/v/2026?project=x");

    await goBack();
    expect(window.location.pathname + window.location.search).toBe("/?project=x");
    expect(shown()).toBe("2027");
  });

  it("goes Forward to the 2026 entry again", async () => {
    mount(memoryStore());
    switchTo("2026");
    await goBack();
    expect(shown()).toBe("2027");

    const fired = new Promise<void>((resolve) =>
      window.addEventListener("popstate", () => resolve(), { once: true })
    );
    await act(async () => {
      window.history.forward();
      await fired;
    });
    expect(shown()).toBe("2026");
  });

  it("a bare / entry that showed 2026 (from storage) keeps showing 2026 via history", async () => {
    // Fresh load of "/" with 2026 stored shows 2026 (storage semantics for fresh loads)...
    mount(memoryStore("2026"));
    expect(shown()).toBe("2026");

    // ...then switching to 2027 and going Back must show what that entry showed.
    switchTo("2027");
    expect(shown()).toBe("2027");
    await goBack();
    expect(shown()).toBe("2026");
  });

  it("uses storage only for fresh loads without an explicit URL", () => {
    mount(memoryStore("2026"));
    expect(shown()).toBe("2026");
    act(() => root?.unmount());
    container?.remove();

    window.history.replaceState(null, "", "/v/2027");
    mount(memoryStore("2026"));
    expect(shown()).toBe("2027");
  });

  it("falls back to the URL (not storage) for history entries without state", async () => {
    const store = memoryStore();
    mount(store);
    // Something else wiped the state of the "/" entry; storage says 2026.
    window.history.replaceState(null, "", "/");
    switchTo("2026");
    store.write("2026");
    await goBack();
    expect(shown()).toBe("2027");
    expect(document.documentElement.dataset.siteVersion).toBe("2027");
  });
});
