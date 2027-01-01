/** Strings that exist only in the 2027 version. Shared labels come from the i18n feature. */

export type Lang = "es" | "en";

export interface ModernStrings {
  skip: string;
  skipIntro: string;
  brandLabel: string;
  nav: {
    label: string;
    /** The mobile sheet: a second nav landmark needs a name of its own. */
    sheetLabel: string;
    how: string;
    projects: string;
    experience: string;
    skills: string;
    contact: string;
    menu: string;
    close: string;
  };
  lang: { switchTo: string; short: string };
  hero: { projects: string; cv: string; contact: string; available: string };
  how: {
    title: string;
    lead: string;
    stepsLabel: string;
    claimsTitle: string;
    claimsDuty: string;
    commits: (count: number) => string;
    worktrees: string;
    filePerCommit: string;
    scrollHint: string;
  };
  experience: { title: string };
  footer: { made: string; commits: (count: number) => string };
}

const es: ModernStrings = {
  skip: "Saltar al contenido",
  skipIntro: "Saltar intro",
  brandLabel: "Matías Chacón, inicio",
  nav: {
    label: "Principal",
    sheetLabel: "Índice de secciones",
    how: "Cómo trabajo",
    projects: "Proyectos",
    experience: "Experiencia",
    skills: "Formación",
    contact: "Contacto",
    menu: "Índice",
    close: "Cerrar",
  },
  lang: { switchTo: "Switch to English", short: "EN" },
  hero: {
    projects: "Ver proyectos",
    cv: "Descargar CV",
    contact: "Contacto",
    available: "Disponible",
  },
  how: {
    title: "Cómo trabajo",
    lead: "Esta web es el caso de estudio. Un agente orquesta, cinco trabajan en paralelo, uno revisa y yo decido.",
    stepsLabel: "Etapas del proceso",
    claimsTitle: "Hemogram",
    claimsDuty: "Claims de corta duración: cada worktree reserva su tarea para que nadie se pise.",
    commits: (count) => `${count} commits en la rama`,
    worktrees: "5 worktrees en paralelo",
    filePerCommit: "Un archivo por commit",
    scrollHint: "Seguí bajando",
  },
  experience: { title: "Experiencia" },
  footer: {
    made: "Hecho a mano, con hilos.",
    commits: (count) => `${count} commits, uno por archivo`,
  },
};

const en: ModernStrings = {
  skip: "Skip to content",
  skipIntro: "Skip intro",
  brandLabel: "Matías Chacón, home",
  nav: {
    label: "Main",
    sheetLabel: "Section index",
    how: "How I work",
    projects: "Projects",
    experience: "Experience",
    skills: "Education",
    contact: "Contact",
    menu: "Index",
    close: "Close",
  },
  lang: { switchTo: "Cambiar a español", short: "ES" },
  hero: {
    projects: "View projects",
    cv: "Download CV",
    contact: "Contact",
    available: "Available",
  },
  how: {
    title: "How I work",
    lead: "This site is the case study. One agent orchestrates, five work in parallel, one reviews and I decide.",
    stepsLabel: "Process stages",
    claimsTitle: "Hemogram",
    claimsDuty: "Short-lived claims: each worktree reserves its task so nobody steps on anybody.",
    commits: (count) => `${count} commits on the branch`,
    worktrees: "5 parallel worktrees",
    filePerCommit: "One file per commit",
    scrollHint: "Keep scrolling",
  },
  experience: { title: "Experience" },
  footer: {
    made: "Handmade, with threads.",
    commits: (count) => `${count} commits, one per file`,
  },
};

export const strings: Readonly<Record<Lang, ModernStrings>> = { es, en };
