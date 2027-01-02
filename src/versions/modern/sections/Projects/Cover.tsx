import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { coverFor, ORB_SIZE, type OrbPath, type SizedLayer } from "./cover";
import styles from "./Cover.module.css";

interface LayerStyle extends CSSProperties {
  "--spread": number;
  "--turn": string;
  "--tx": string;
  "--tz": string;
}

function Strand({ path }: { readonly path: OrbPath }) {
  if (path.fill) {
    return <path d={path.d} className={styles.bead} data-tone={path.tone} opacity={path.alpha} />;
  }
  const strand = (width: number, alpha: number) => (
    <path
      d={path.d}
      className={styles.strand}
      data-tone={path.tone}
      strokeWidth={width}
      strokeOpacity={alpha}
    />
  );
  return (
    <>
      {path.glow ? strand(path.width * 5, path.alpha * 0.13) : null}
      {strand(path.width, path.alpha)}
    </>
  );
}

/**
 * One layer is three boxes so that every movement is a transform the compositor can run: the outer
 * one follows the wind (`--w`), the middle one tilts the plane, the SVG itself is animated.
 */
function Layer({ layer }: { readonly layer: SizedLayer }) {
  const [tx, tz] = layer.tilt ?? [0, 0];
  const [spread, turn] = layer.loose;
  const style: LayerStyle = {
    "--spread": spread,
    "--turn": `${turn}deg`,
    "--tx": `${tx}deg`,
    "--tz": `${tz}deg`,
  };
  // The SVG is cropped to its paint: same scale as the orb, just a smaller box.
  const corner = ORB_SIZE / 2 - layer.reach;
  const side = layer.reach * 2;
  const size = `${(side / ORB_SIZE) * 100}%`;
  const offset = `${(corner / ORB_SIZE) * 100}%`;
  return (
    <span className={styles.wind} style={style}>
      <span className={styles.plane}>
        <svg
          className={styles.layer}
          viewBox={`${corner} ${corner} ${side} ${side}`}
          focusable="false"
          data-motion={layer.motion}
          style={{
            left: offset,
            top: offset,
            width: size,
            height: size,
            animationDuration: `${Math.abs(layer.period)}s`,
            animationDirection: layer.period < 0 ? "reverse" : "normal",
            animationDelay: `${-(layer.offset ?? 0)}s`,
          }}
        >
          {layer.paths.map((path, i) => (
            <Strand key={i} path={path} />
          ))}
        </svg>
      </span>
    </span>
  );
}

/**
 * The cover of a project without screenshots: a living orb of threads (see `cover.ts`). Decorative.
 * It winds with the item's `--w` and only animates while it is on screen.
 */
export function Cover({ slug }: { readonly slug: string }) {
  const art = useMemo(() => coverFor(slug), [slug]);
  const ref = useRef<HTMLDivElement>(null);

  // `data-live` is written straight to the node: no React state for something only CSS reads.
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => {
      node.toggleAttribute("data-live", entry.isIntersecting);
    });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={styles.orb} data-orb={art.motif} aria-hidden="true">
      <div className={styles.bounds}>
        <div className={styles.box}>
          {art.layers.map((layer, i) => (
            <Layer key={i} layer={layer} />
          ))}
        </div>
      </div>
    </div>
  );
}
