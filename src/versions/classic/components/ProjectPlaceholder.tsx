import React from "react";
import { getInitial } from "../viewModels";

interface ProjectPlaceholderProps {
  title: string;
  /** Modal uses a larger monogram than the card. */
  size?: "card" | "modal";
}

/**
 * Stand-in cover for projects without screenshots. Uses the same violet
 * gradient / glow language as the rest of the classic cards, so no broken
 * <img> is ever rendered.
 */
export const ProjectPlaceholder: React.FC<ProjectPlaceholderProps> = ({ title, size = "card" }) => (
  <div
    className="relative w-full h-full flex items-center justify-center overflow-hidden
               bg-gradient-to-br from-primary/20 via-primary/5 to-bg-base"
    data-testid="project-placeholder"
  >
    <div className="absolute right-0 top-0 w-40 h-40 bg-primary/20 blur-[60px] rounded-full pointer-events-none -translate-y-1/2 translate-x-1/4" />
    <span
      className={`relative font-heading font-bold gradient-text select-none leading-none ${
        size === "modal" ? "text-8xl" : "text-6xl"
      }`}
      aria-hidden="true"
    >
      {getInitial(title)}
    </span>
  </div>
);
