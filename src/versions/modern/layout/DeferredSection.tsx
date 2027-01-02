import {
  Suspense,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ComponentType,
  type LazyExoticComponent,
} from "react";
import { ChunkBoundary } from "../../../features/version-switch";
import { type LazyGate, type LazyId } from "./lazyGate";
import styles from "./DeferredSection.module.css";

/** Reader this close (in screens) to a placeholder renders the real section. */
const APPROACH_MARGIN = "150%";

interface Props {
  readonly id: LazyId;
  readonly gate: LazyGate;
  readonly Section: LazyExoticComponent<ComponentType>;
}

/** Tells the gate the real section committed (Suspense only commits siblings together). */
function Settled({ id, gate }: { readonly id: LazyId; readonly gate: LazyGate }) {
  useEffect(() => {
    gate.settle(id);
  }, [id, gate]);
  return null;
}

/**
 * A below-the-fold section as a `React.lazy` chunk. Until the reader approaches (or the URL / a nav
 * link targets it) a placeholder with the SAME id and a reserved height stands in, so anchors keep
 * working, the page keeps its length and nothing shifts when the real section replaces it. The
 * placeholder is never registered with the engine: it contributes no layout.
 */
export function DeferredSection({ id, gate, Section }: Props) {
  const armed = useSyncExternalStore(
    gate.subscribe,
    () => gate.isArmed(id),
    () => false
  );
  const holder = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = holder.current;
    if (armed || !el) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      gate.arm([id]);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) gate.arm([id]);
      },
      { rootMargin: `${APPROACH_MARGIN} 0px ${APPROACH_MARGIN} 0px` }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [armed, gate, id]);

  const placeholder = (
    <div id={id} ref={holder} className={styles.holder} data-lazy={id} aria-hidden="true" />
  );
  if (!armed) return placeholder;
  return (
    // A chunk that failed to load keeps the placeholder: anchors and page length stay intact.
    <ChunkBoundary fallback={placeholder}>
      <Suspense fallback={placeholder}>
        <Section />
        <Settled id={id} gate={gate} />
      </Suspense>
    </ChunkBoundary>
  );
}
