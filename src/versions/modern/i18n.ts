/** Strings that exist only in the 2027 version. Shared labels come from the i18n feature. */

export type Lang = "es" | "en";

export interface ModernStrings {
  skip: string;
  skipIntro: string;
  brandLabel: string;
  nav: {
    label: string;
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
  projects: { title: string; teaser: string };
  experience: { title: string };
  skills: { title: string };
  contact: { title: string; lead: string };
  stub: string;
  footer: { made: string; commits: (count: number) => string };
}

const es: ModernStrings = {
  skip: "Saltar al contenido",
  skipIntro: "Saltar intro",
  brandLabel: "Matías Chacón, inicio",
  nav: {
    label: "Principal",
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
  projects: {
    title: "Proyectos",
    teaser: "Lo que construí con este método.",
  },
  experience: { title: "Experiencia" },
  skills: { title: "Formación y habilidades" },
  contact: { title: "Hablemos", lead: "Escribime y lo seguimos por ahí." },
  stub: "Esta sección llega en la próxima etapa de la versión 2027.",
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
  projects: {
    title: "Projects",
    teaser: "What I built with this method.",
  },
  experience: { title: "Experience" },
  skills: { title: "Education and skills" },
  contact: { title: "Let's talk", lead: "Write to me and we'll continue from there." },
  stub: "This section arrives in the next stage of the 2027 version.",
  footer: {
    made: "Handmade, with threads.",
    commits: (count) => `${count} commits, one per file`,
  },
};

export const strings: Readonly<Record<Lang, ModernStrings>> = { es, en };
