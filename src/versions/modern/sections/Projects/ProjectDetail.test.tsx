import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getContent } from "../../../../content";
import { LanguageProvider } from "../../../../features/i18n";
import { EngineContext } from "../../engine/context";
import { ProjectDetail } from "./ProjectDetail";

describe("ProjectDetail", () => {
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      }
    );
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it("leaves no fade-back timer behind when it unmounts while open", () => {
    const root = document.createElement("div");
    const page = document.createElement("main");
    const host = document.createElement("div");
    root.append(page, host);
    document.body.append(root);
    const view = createRoot(host);

    act(() => {
      view.render(
        <LanguageProvider>
          <EngineContext value={{ core: null } as never}>
            <ProjectDetail
              project={getContent("en").projects[0]}
              open
              onClose={() => {}}
              root={root}
              onAnchors={() => {}}
              originRef={{ current: null }}
              reducedMotion={false}
            />
          </EngineContext>
        </LanguageProvider>
      );
    });
    expect(page.hasAttribute("inert")).toBe(true);
    vi.clearAllTimers();

    act(() => view.unmount());

    expect(page.hasAttribute("inert")).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
