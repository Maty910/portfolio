import { useEffect, useRef, type RefObject } from "react";
import { getTabbable, isolateLayer, trapTab } from "../utils/focusTrap";

type Layer = { element: HTMLElement; close: () => void };

// Open layers, the topmost last. A single listener serves only that one, so Escape inside a nested
// layer never closes the one underneath too.
const layers: Layer[] = [];

// Lets CSS get page chrome (the version pill) out of the way while a layer is open.
function syncLayerFlag(): void {
  document.documentElement.toggleAttribute("data-layer-open", layers.length > 0);
}

/** Whether any modal layer (dialog or mobile menu) is currently open. */
export function isModalLayerOpen(): boolean {
  return layers.length > 0;
}

function handleKeyDown(event: KeyboardEvent): void {
  const top = layers.at(-1);
  if (!top) return;
  if (event.key === "Escape") {
    event.preventDefault();
    top.close();
    return;
  }
  trapTab(top.element, event);
}

/**
 * Modal behaviour while `active`: focus moves into the layer (to `[data-autofocus]`, else the first
 * control), Tab is trapped, Escape closes, the rest of the page is inert, and focus goes back to
 * whatever had it before.
 */
export function useModalLayer(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onClose: () => void
): void {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const element = ref.current;
    if (!active || !element) return;

    const opener = document.activeElement;
    const layer: Layer = { element, close: () => closeRef.current() };
    if (layers.length === 0) document.addEventListener("keydown", handleKeyDown);
    layers.push(layer);
    syncLayerFlag();
    const restore = isolateLayer(element);
    const target =
      element.querySelector<HTMLElement>("[data-autofocus]") ?? getTabbable(element)[0];
    target?.focus({ preventScroll: true });

    return () => {
      layers.splice(layers.indexOf(layer), 1);
      syncLayerFlag();
      if (layers.length === 0) document.removeEventListener("keydown", handleKeyDown);
      restore();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [ref, active]);
}
