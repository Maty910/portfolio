import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vite-plus/test";
import { useModalLayer } from "./useModalLayer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Layer() {
  const ref = useRef<HTMLDivElement>(null);
  useModalLayer(ref, true, () => {});
  return <div ref={ref} />;
}

const flagged = () => document.documentElement.hasAttribute("data-layer-open");

describe("useModalLayer", () => {
  it("flags <html> until the last open layer closes", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() =>
      root.render(
        <>
          <Layer key="a" />
          <Layer key="b" />
        </>
      )
    );
    expect(flagged()).toBe(true);

    act(() => root.render(<Layer key="a" />));
    expect(flagged()).toBe(true);

    act(() => root.unmount());
    expect(flagged()).toBe(false);
    container.remove();
  });
});
