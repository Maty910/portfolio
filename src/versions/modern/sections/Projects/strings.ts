/** UI strings that exist only in the 2027 Projects section. Project copy itself comes from src/content. */

import type { ProjectKind, ProjectStatus } from "../../../../domain";

export type Lang = "es" | "en";

export interface ProjectsStrings {
  title: string;
  lead: string;
  listLabel: Record<"featured" | "selected" | "archive", string>;
  archiveCaption: string;
  openLabel: string;
  repo: string;
  live: string;
  extraEtherscan: string;
  extra: string;
  kind: Record<ProjectKind, string>;
  status: Record<ProjectStatus, string>;
  shot: (title: string) => string;
  detail: {
    label: (title: string) => string;
    close: string;
    context: string;
    decisions: string;
    outcome: string;
    stack: string;
    gallery: string;
    links: string;
    titleSuffix: string;
  };
}

const es: ProjectsStrings = {
  title: "Proyectos",
  lead: "Cada nudo es algo que construí. Tirá del hilo para ver cómo y por qué.",
  listLabel: {
    featured: "Proyectos destacados",
    selected: "Proyectos seleccionados",
    archive: "Archivo de proyectos",
  },
  archiveCaption: "Archivo",
  openLabel: "Ver caso",
  repo: "Código",
  live: "Sitio en vivo",
  extraEtherscan: "Etherscan",
  extra: "Más info",
  kind: {
    "open-source": "Open source",
    client: "Cliente",
    personal: "Personal",
    academic: "Académico",
  },
  status: { active: "Activo", maintained: "Mantenido", archived: "Archivado" },
  shot: (title) => `Captura de ${title}`,
  detail: {
    label: (title) => `Proyecto: ${title}`,
    close: "Cerrar proyecto",
    context: "Contexto",
    decisions: "Decisiones",
    outcome: "Resultado",
    stack: "Stack",
    gallery: "Capturas",
    links: "Enlaces del proyecto",
    titleSuffix: "Matías Chacón",
  },
};

const en: ProjectsStrings = {
  title: "Projects",
  lead: "Every knot is something I built. Pull the thread to see how and why.",
  listLabel: {
    featured: "Featured projects",
    selected: "Selected projects",
    archive: "Project archive",
  },
  archiveCaption: "Archive",
  openLabel: "Open case",
  repo: "Code",
  live: "Live site",
  extraEtherscan: "Etherscan",
  extra: "More info",
  kind: {
    "open-source": "Open source",
    client: "Client",
    personal: "Personal",
    academic: "Academic",
  },
  status: { active: "Active", maintained: "Maintained", archived: "Archived" },
  shot: (title) => `Screenshot of ${title}`,
  detail: {
    label: (title) => `Project: ${title}`,
    close: "Close project",
    context: "Context",
    decisions: "Decisions",
    outcome: "Outcome",
    stack: "Stack",
    gallery: "Screenshots",
    links: "Project links",
    titleSuffix: "Matías Chacón",
  },
};

export const projectsStrings: Readonly<Record<Lang, ProjectsStrings>> = { es, en };
