import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { VersionSwitch } from "../VersionSwitch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | undefined;
let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  window.history.replaceState(null, "", "/");
});

describe("VersionSwitch href", () => {
  it("follows the URL after pushState without a re-render (copy link / middle click)", () => {
    window.history.replaceState(null, "", "/");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<VersionSwitch version="2027" onSwitch={() => undefined} />));

    const link = container.querySelector("a") as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("/v/2026");

    window.history.pushState(null, "", "/?project=x#projects");
    act(() => {
      link.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
      link.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
    });
    expect(link.getAttribute("href")).toBe("/v/2026?project=x#projects");
  });
});
