import { isModalLayerOpen } from "../hooks/useModalLayer";

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/**
 * Whether a keydown must not trigger the page's single-key shortcuts: a modal layer is open, the
 * user is typing in a field, or the key is part of a browser / OS combination.
 */
export function shouldIgnoreShortcut(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return true;
  if (isModalLayerOpen()) return true;
  return event.target instanceof Element && event.target.closest(EDITABLE) !== null;
}
