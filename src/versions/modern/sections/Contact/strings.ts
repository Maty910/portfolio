/** UI strings for the contact section and the finale/footer. Rioplatense-neutral Spanish + English. */

export type Lang = "es" | "en";

export interface ContactStrings {
  contact: {
    title: string;
    lead: string;
    emailLink: (email: string) => string;
    copy: string;
    copied: string;
    copiedStatus: (email: string) => string;
    selectedStatus: string;
    failedStatus: (email: string) => string;
    linksLabel: string;
    newTab: string;
    linkedin: string;
    github: string;
    cv: string;
    factsLabel: string;
    where: string;
    localTime: string;
    status: string;
    utc: string;
  };
  finale: {
    label: string;
    back: string;
    backHint: string;
    made: string;
    colophon: string;
    builtWith: string;
    stack: readonly string[];
    engine: string;
    typefaces: string;
    typefaceNote: string;
    process: string;
    processLink: string;
    legal: (year: number, name: string) => string;
  };
}

const es: ContactStrings = {
  contact: {
    title: "Hablemos",
    lead: "Escribime y lo seguimos por ahí.",
    emailLink: (email) => `Escribir a ${email}`,
    copy: "Copiar email",
    copied: "Copiado",
    copiedStatus: (email) => `Email copiado: ${email}`,
    selectedStatus: "No pude copiarlo solo: lo seleccioné, copialo con Ctrl+C.",
    failedStatus: (email) => `No pude copiarlo. Es ${email}.`,
    linksLabel: "Otras formas de contacto",
    newTab: "se abre en una pestaña nueva",
    linkedin: "LinkedIn",
    github: "GitHub",
    cv: "Descargar CV",
    factsLabel: "Dónde y cuándo",
    where: "Dónde",
    localTime: "Hora local",
    status: "Ahora",
    utc: "UTC−3",
  },
  finale: {
    label: "Cierre y créditos",
    back: "Volver al inicio",
    backHint: "El hilo vuelve a empezar.",
    made: "Hecho a mano, con hilos.",
    colophon: "Colofón",
    builtWith: "Hecho con",
    stack: ["React 19", "TypeScript 7", "Vite+"],
    engine: "y un motor de hilos WebGL2 escrito a mano, sin librerías de animación.",
    typefaces: "Tipografías",
    typefaceNote: "Todas con licencia OFL, alojadas en este mismo sitio.",
    process: "Cómo se hizo",
    processLink: "Construido orquestando agentes: mirá cómo trabajo",
    legal: (year, name) => `© ${year} ${name}`,
  },
};

const en: ContactStrings = {
  contact: {
    title: "Let's talk",
    lead: "Write to me and we'll continue from there.",
    emailLink: (email) => `Write to ${email}`,
    copy: "Copy email",
    copied: "Copied",
    copiedStatus: (email) => `Email copied: ${email}`,
    selectedStatus: "I couldn't copy it automatically: it's selected, press Ctrl+C.",
    failedStatus: (email) => `I couldn't copy it. It's ${email}.`,
    linksLabel: "Other ways to reach me",
    newTab: "opens in a new tab",
    linkedin: "LinkedIn",
    github: "GitHub",
    cv: "Download CV",
    factsLabel: "Where and when",
    where: "Where",
    localTime: "Local time",
    status: "Right now",
    utc: "UTC−3",
  },
  finale: {
    label: "Closing and credits",
    back: "Back to the start",
    backHint: "The thread starts over.",
    made: "Handmade, with threads.",
    colophon: "Colophon",
    builtWith: "Built with",
    stack: ["React 19", "TypeScript 7", "Vite+"],
    engine: "and a hand-rolled WebGL2 thread engine, with no animation libraries.",
    typefaces: "Typefaces",
    typefaceNote: "All OFL-licensed, self-hosted on this very site.",
    process: "How it was made",
    processLink: "Built by orchestrating agents: see how I work",
    legal: (year, name) => `© ${year} ${name}`,
  },
};

export const contactStrings: Readonly<Record<Lang, ContactStrings>> = { es, en };
