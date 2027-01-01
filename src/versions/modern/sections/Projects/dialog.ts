/**
 * Small, framework-free helpers for the project dialog: Tab trapping, and "dim the rest of the page
 * but keep the thread" (the canvas must stay visible under the detail layer).
 */

export const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

/** Next index when tabbing inside a trap of `count` focusables; -1 means "no focusables". */
export function wrapIndex(count: number, current: number, backwards: boolean): number {
  if (count <= 0) return -1;
  if (current < 0) return backwards ? count - 1 : 0;
  return backwards ? (current - 1 + count) % count : (current + 1) % count;
}

export function focusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute("inert") && el.getClientRects().length > 0
  );
}

/** Keeps Tab / Shift+Tab inside `container`. Returns true when it handled the event. */
export function trapTab(event: KeyboardEvent, container: HTMLElement): boolean {
  if (event.key !== "Tab" || event.defaultPrevented) return false;
  const list = focusables(container);
  const active = document.activeElement as HTMLElement | null;
  const at = active ? list.indexOf(active) : -1;
  const outside = !active || !container.contains(active) || active === container;
  const next = wrapIndex(list.length, outside ? -1 : at, event.shiftKey);
  if (next < 0) {
    event.preventDefault();
    container.focus();
    return true;
  }
  const atEdge = outside || (event.shiftKey ? at === 0 : at === list.length - 1);
  if (atEdge) {
    event.preventDefault();
    list[next].focus();
    return true;
  }
  return false;
}

interface Saved {
  readonly el: HTMLElement;
  readonly opacity: string;
  readonly transition: string;
  readonly pointer: string;
  readonly inert: boolean;
}

/**
 * Elements whose fade-back is still playing: the timer that gives them their own transition back,
 * and that transition. A new `dimPage` (the dialog reopened, or the next project opened before the
 * fade finished) cancels the timer, so it can never overwrite the new dim with a stale value.
 */
const pendingFadeBack = new WeakMap<HTMLElement, { timer: number; transition: string }>();

/**
 * What each root has faded back. Kept apart from `root.children` because an element can leave the
 * root while dimmed (a section placeholder replaced by its chunk) and must still be flushed.
 */
const fadedBack = new WeakMap<HTMLElement, Set<HTMLElement>>();

/** Cancels a pending fade-back of `el`; returns the element's own transition. */
function cancelFadeBack(el: HTMLElement): string {
  const pending = pendingFadeBack.get(el);
  if (!pending) return el.style.transition;
  window.clearTimeout(pending.timer);
  pendingFadeBack.delete(el);
  return pending.transition;
}

/**
 * Everything on the page that is not an ancestor of `layer`, and not the threads stage, becomes
 * inert and fades out; the thread stays. Returns the function that puts it all back; its fade-back
 * timers are cancelled by the next `dimPage`, or at once with `flushFadeBack`.
 * `keep` are elements (the stage canvas) that must stay visible and untouched.
 */
export function dimPage(
  root: HTMLElement,
  layer: HTMLElement,
  keep: readonly Element[],
  ms: number
): () => void {
  const saved: Saved[] = [];
  for (const child of Array.from(root.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (
      child === layer ||
      child.contains(layer) ||
      keep.some((k) => child === k || child.contains(k))
    )
      continue;
    saved.push({
      el: child,
      opacity: child.style.opacity,
      transition: cancelFadeBack(child),
      pointer: child.style.pointerEvents,
      inert: child.hasAttribute("inert"),
    });
    child.style.transition = `opacity ${ms}ms var(--ease-out)`;
    child.style.opacity = "0";
    child.style.pointerEvents = "none";
    child.setAttribute("inert", "");
  }
  return () => {
    for (const s of saved) {
      s.el.style.opacity = s.opacity;
      s.el.style.pointerEvents = s.pointer;
      if (!s.inert) s.el.removeAttribute("inert");
      // Let the fade-back play, then give the element its own transition back.
      cancelFadeBack(s.el);
      const timer = window.setTimeout(() => {
        pendingFadeBack.delete(s.el);
        s.el.style.transition = s.transition;
      }, ms + 40);
      pendingFadeBack.set(s.el, { timer, transition: s.transition });
      fadedBack.set(root, (fadedBack.get(root) ?? new Set()).add(s.el));
    }
  };
}

/** Ends every fade-back of `root` now (e.g. the section unmounts): no timer outlives it. */
export function flushFadeBack(root: HTMLElement): void {
  for (const el of fadedBack.get(root) ?? []) el.style.transition = cancelFadeBack(el);
  fadedBack.delete(root);
}
