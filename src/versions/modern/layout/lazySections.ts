import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import type { LazyId } from "./lazyGate";

type Loader = () => Promise<{ default: ComponentType }>;

/**
 * One dynamic import per below-the-fold section. The same function is used to prefetch (idle) and
 * by `React.lazy`, so the module is fetched once. Contact and Finale are separate lazy sections
 * (the finale lives outside `<main>`) but share a chunk.
 */
export const loaders: Readonly<Record<LazyId, Loader>> = {
  projects: () => import("../sections/Projects/Projects").then((m) => ({ default: m.Projects })),
  experience: () =>
    import("../sections/Experience/Experience").then((m) => ({ default: m.Experience })),
  skills: () =>
    import("../sections/EducationSkills/EducationSkills").then((m) => ({
      default: m.EducationSkills,
    })),
  contact: () => import("../sections/Contact/Contact").then((m) => ({ default: m.Contact })),
  finale: () => import("../sections/Contact/Finale").then((m) => ({ default: m.Finale })),
};

export const LazySections: Readonly<Record<LazyId, LazyExoticComponent<ComponentType>>> = {
  projects: lazy(loaders.projects),
  experience: lazy(loaders.experience),
  skills: lazy(loaders.skills),
  contact: lazy(loaders.contact),
  finale: lazy(loaders.finale),
};
