import { useMemo, type CSSProperties } from "react";
import { COVER_H, COVER_W, coverFor } from "./cover";
import styles from "./Cover.module.css";

interface StrandStyle extends CSSProperties {
  "--d": number;
}

/**
 * The cover of a project without screenshots: its slug drawn as threads. Decorative. The strands
 * draw in with the item's `--w` (the same wind that wraps the thread around the thumbnail).
 */
export function Cover({ slug }: { readonly slug: string }) {
  const art = useMemo(() => coverFor(slug), [slug]);
  return (
    <svg
      className={styles.cover}
      viewBox={`0 0 ${COVER_W} ${COVER_H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      data-variant={art.variant}
    >
      {art.strands.map((strand, i) => (
        <path
          key={i}
          d={strand.d}
          pathLength={1}
          className={styles.strand}
          data-tone={strand.tone}
          strokeWidth={strand.width}
          style={{ "--d": strand.delay } as StrandStyle}
        />
      ))}
      {art.knot ? <circle className={styles.knot} cx={art.knot.x} cy={art.knot.y} r={5} /> : null}
    </svg>
  );
}
