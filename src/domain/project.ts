import type { Localized } from "./locale";

/** Display priority: featured first, archive last. */
export type ProjectTier = "featured" | "selected" | "archive";

export type ProjectStatus = "active" | "maintained" | "archived";

export type ProjectKind = "open-source" | "client" | "personal" | "academic";

export interface ProjectImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

export interface ProjectLinks {
  readonly repo?: string;
  readonly live?: string;
  /** Extra reference, e.g. a block explorer for a deployed contract. */
  readonly extra?: string;
}

export interface ProjectData {
  readonly slug: string;
  readonly tier: ProjectTier;
  readonly status: ProjectStatus;
  readonly kind: ProjectKind;
  readonly technologies: readonly string[];
  readonly images: readonly ProjectImage[];
  readonly links: ProjectLinks;
  readonly title: Localized<string>;
  readonly summary: Localized<string>;
  readonly description: Localized<string>;
  readonly highlights: Localized<readonly string[]>;
}

export interface Project {
  readonly slug: string;
  readonly tier: ProjectTier;
  readonly status: ProjectStatus;
  readonly kind: ProjectKind;
  readonly technologies: readonly string[];
  readonly images: readonly ProjectImage[];
  readonly links: ProjectLinks;
  readonly title: string;
  readonly summary: string;
  readonly description: string;
  readonly highlights: readonly string[];
}
