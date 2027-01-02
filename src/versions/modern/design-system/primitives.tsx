import type { AnchorHTMLAttributes, ElementType, HTMLAttributes, ReactNode } from "react";
import { KineticText } from "./KineticText";
import styles from "./primitives.module.css";

type Variant = "primary" | "ghost";

export interface ThreadLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  readonly variant?: Variant;
  readonly children: ReactNode;
}

/** The one action style: a link that looks like a pull-tab on a thread. */
export function ThreadLink({ variant = "ghost", className, children, ...rest }: ThreadLinkProps) {
  return (
    <a className={`${styles.action} ${styles[variant]} ${className ?? ""}`} {...rest}>
      <span className={styles.actionLabel}>{children}</span>
      <span className={styles.knot} aria-hidden="true" />
    </a>
  );
}

export interface LabelProps extends HTMLAttributes<HTMLElement> {
  readonly as?: ElementType;
  readonly href?: string;
  readonly rel?: string;
}

/** Mono label: branch names, roles, measurements. Never decoration. */
export function Label({ as: Tag = "span", className, ...rest }: LabelProps) {
  return <Tag className={`${styles.label} ${className ?? ""}`} {...rest} />;
}

export interface SectionHeadingProps {
  readonly id: string;
  readonly children: ReactNode;
  readonly className?: string;
}

/** Section title: giant, kinetic, a real h2. */
export function SectionHeading({ id, children, className }: SectionHeadingProps) {
  return (
    <h2 id={id} className={`${styles.heading} ${className ?? ""}`}>
      <KineticText>{children}</KineticText>
    </h2>
  );
}
