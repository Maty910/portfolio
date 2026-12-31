import { useEffect, useRef, type ReactNode } from "react";
import { useFrame } from "../engine/hooks";
import styles from "./KineticText.module.css";

export interface KineticTextProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Display text whose width (scaleX) and skew respond to scroll velocity, compositor-only.
 * It writes two CSS custom properties (`--k` signed, `--kabs` magnitude) on itself only while it
 * is on screen; the CSS decides how much of each axis to use. At rest it is a plain heading.
 */
export function KineticText({ children, className }: KineticTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useRef(false);
  const lastK = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useFrame((frame) => {
    const el = ref.current;
    if (!el || !visible.current) return;
    const k = Math.round(frame.velocity * 40) / 40;
    if (k === lastK.current) return;
    lastK.current = k;
    el.style.setProperty("--k", String(k));
    el.style.setProperty("--kabs", String(Math.abs(k)));
  });

  return (
    <span ref={ref} className={`${styles.kinetic} ${className ?? ""}`}>
      {children}
    </span>
  );
}
