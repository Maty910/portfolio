import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { useModalLayer } from "../hooks/useModalLayer";
import { shouldIgnoreShortcut } from "./shortcuts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const press = (target: Element, init: KeyboardEventInit = {}): boolean => {
  let ignored = false;
  const listener = (event: Event) => {
    ignored = shouldIgnoreShortcut(event as KeyboardEvent);
  };
  window.addEventListener("keydown", listener);
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: "t", bubbles: true, cancelable: true, ...init })
  );
  window.removeEventListener("keydown", listener);
  return ignored;
};

function Layer() {
  const ref = useRef<HTMLDivElement>(null);
  useModalLayer(ref, true, () => {});
  return <div ref={ref} />;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("shouldIgnoreShortcut", () => {
  it("lets a plain key through", () => {
    expect(press(document.body)).toBe(false);
  });

  it.each(["ctrlKey", "metaKey", "altKey"] as const)("ignores keys with %s held", (modifier) => {
    expect(press(document.body, { [modifier]: true })).toBe(true);
  });

  it.each([
    "<input>",
    "<textarea></textarea>",
    "<select></select>",
    "<div contenteditable><b></b></div>",
  ])("ignores keys typed in %s", (html) => {
    document.body.innerHTML = html;
    const field = document.body.firstElementChild!;
    expect(press(field.firstElementChild ?? field)).toBe(true);
  });

  it("ignores keys only while a modal layer is open", () => {
    const container = document.body.appendChild(document.createElement("div"));
    const root = createRoot(container);
    act(() => root.render(<Layer />));
    expect(press(document.body)).toBe(true);

    act(() => root.unmount());
    expect(press(document.body)).toBe(false);
  });
});
