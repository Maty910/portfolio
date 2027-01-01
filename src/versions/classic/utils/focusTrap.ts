const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]",
].join(",");

/** Elements of `container` that Tab can reach, in DOM order. */
export function getTabbable(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.closest("[inert],[hidden]") &&
      // Not implemented by jsdom: everything counts as visible there.
      (el.checkVisibility?.({ visibilityProperty: true }) ?? true)
  );
}

/** Keeps Tab / Shift+Tab inside `container`, wrapping at both ends. */
export function trapTab(container: HTMLElement, event: KeyboardEvent): void {
  if (event.key !== "Tab") return;
  const items = getTabbable(container);
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) {
    event.preventDefault();
    return;
  }
  const index = items.indexOf(document.activeElement as HTMLElement);
  const leaving = event.shiftKey ? index <= 0 : index === -1 || index === items.length - 1;
  if (!leaving) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}

/**
 * Makes everything outside `layer` inert: the siblings of `layer` and of each of its ancestors up
 * to `<body>`. Returns the function that undoes it; elements that were already inert stay so.
 */
export function isolateLayer(layer: HTMLElement): () => void {
  const changed: Element[] = [];
  for (let node: Element = layer; node !== document.body && node.parentElement;) {
    for (const sibling of node.parentElement.children) {
      if (sibling === node || sibling.hasAttribute("inert")) continue;
      sibling.setAttribute("inert", "");
      changed.push(sibling);
    }
    node = node.parentElement;
  }
  return () => {
    for (const el of changed) el.removeAttribute("inert");
  };
}
