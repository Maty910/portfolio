/**
 * Which below-the-fold sections must render immediately, and a tiny store to "arm" them.
 *
 * Below-the-fold sections are `React.lazy` chunks. They are fetched on idle and rendered when the
 * reader approaches (see DeferredSection). Some URLs, though, point straight at one of them, and
 * anything above that target must be real too or the target would land in the wrong place.
 */

/** Document order of the lazy sections (the placeholders carry the same ids as the real ones). */
export const LAZY_ORDER = ["projects", "experience", "skills", "contact", "finale"] as const;
export type LazyId = (typeof LAZY_ORDER)[number];

const isLazyId = (id: string): id is LazyId => (LAZY_ORDER as readonly string[]).includes(id);

/** `decodeURIComponent` that never throws: a mangled share link (`#%E0%A4%A`) is just no target. */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Lazy sections a location needs right now: the target of the hash and everything above it, or the
 * Projects section for a `?project=` link. Empty for locations that land on the eager sections.
 */
export function idsForLocation(search: string, hash: string): readonly LazyId[] {
  const id = safeDecode(hash.replace(/^#/, ""));
  if (isLazyId(id)) return LAZY_ORDER.slice(0, LAZY_ORDER.indexOf(id) + 1);
  return new URLSearchParams(search).has("project") ? ["projects"] : [];
}

/** The lazy section an in-page link points at, or null (external links, eager sections, other). */
export function lazyTargetOfHref(href: string | null): LazyId | null {
  if (!href?.startsWith("#")) return null;
  const id = safeDecode(href.slice(1));
  return isLazyId(id) ? id : null;
}

type Listener = () => void;

export interface LazyGate {
  /** Is this section allowed to render the real thing? */
  readonly isArmed: (id: LazyId) => boolean;
  /** Render these now (idempotent). */
  readonly arm: (ids: readonly LazyId[]) => void;
  readonly armAll: () => void;
  /** A real section committed; resolves hash alignment waiters. */
  readonly settle: (id: LazyId) => void;
  readonly isSettled: (id: LazyId) => boolean;
  readonly subscribe: (listener: Listener) => () => void;
}

export function createLazyGate(): LazyGate {
  const armed = new Set<LazyId>();
  const settled = new Set<LazyId>();
  const listeners = new Set<Listener>();
  const emit = (): void => listeners.forEach((l) => l());
  return {
    isArmed: (id) => armed.has(id),
    arm: (ids) => {
      let changed = false;
      for (const id of ids) {
        if (!armed.has(id)) {
          armed.add(id);
          changed = true;
        }
      }
      if (changed) emit();
    },
    armAll: () => {
      const before = armed.size;
      for (const id of LAZY_ORDER) armed.add(id);
      if (armed.size !== before) emit();
    },
    settle: (id) => {
      if (settled.has(id)) return;
      settled.add(id);
      emit();
    },
    isSettled: (id) => settled.has(id),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
