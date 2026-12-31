import type { Locale, Profile, ProfileData } from "../domain";

export const profileData = {
  name: "Matías Chacón",
  email: "contact@mchacon.dev",
  website: "https://mchacon.dev",
  timezone: "America/Argentina/Buenos_Aires",
  utcOffset: -3,
  socials: [
    { network: "github", url: "https://github.com/Maty910" },
    { network: "linkedin", url: "https://www.linkedin.com/in/matias-chacon-t934/" },
    { network: "email", url: "mailto:contact@mchacon.dev" },
  ],
  cv: {
    es: "/CV/CV Matias Chacon.pdf",
    en: "/CV/Resume Matías Chacón.pdf",
  },
  role: {
    es: "Desarrollador Full Stack",
    en: "Full Stack Developer",
  },
  tagline: {
    es: "Código claro y probado, con criterio y foco en el problema de fondo.",
    en: "Clear, tested code, built with judgment and a focus on the underlying problem.",
  },
  headline: {
    es: "Full Stack Developer | React, TypeScript y Python | Agentes de IA",
    en: "Full Stack Developer | React, TypeScript & Python | AI Agents",
  },
  bio: {
    es: [
      "Antes de escribir código, me gusta entender para quién es y qué problema resuelve. Estudio Psicología en la UBA, y de ahí me llevo cosas que uso todos los días: escuchar, hacer buenas preguntas y explicar ideas complejas de forma simple.",
      "Soy Full Stack Developer y trabajo en web, mobile y backend. Hoy estoy en Mentelem, un SaaS B2B de salud mental laboral, y además tomo proyectos freelance. Me importa que el código siga siendo claro a medida que el producto crece, por eso trabajo con TDD, Clean Architecture y code reviews.",
      "Me gusta probar herramientas nuevas, pero con buen criterio. Creé Pantheon, un proyecto open source de agentes de IA, y Hemogram, una lente de solo lectura sobre mis sesiones de trabajo con agentes, para ir más rápido sin perder el entendimiento de lo que construyo. También me gusta compartir lo que aprendo: explicar un tema me ayuda a entenderlo mejor.",
    ],
    en: [
      "Before I write code, I like to understand who it's for and what problem it solves. I study Psychology at the University of Buenos Aires, and it gave me things I use every day: listening, asking good questions and explaining complex ideas simply.",
      "I'm a Full Stack Developer working across web, mobile and backend. Right now I'm at Mentelem, a B2B SaaS for workplace mental health, and I also take on freelance projects. I care about code that stays clear as a product grows, so I rely on TDD, Clean Architecture and code reviews.",
      "I enjoy trying new tools, with good judgment. I created Pantheon, an open-source AI agents project, and Hemogram, a read-only lens over my agent work sessions, to move faster without losing my understanding of what I build. I also like sharing what I learn, because explaining a topic helps me understand it better.",
    ],
  },
  location: {
    es: "Castelar, Buenos Aires, Argentina",
    en: "Castelar, Buenos Aires, Argentina",
  },
  languages: [
    { code: "es", level: "native" },
    { code: "en", level: "C1" },
  ],
  availability: {
    es: "Abierto a trabajo full-time remoto",
    en: "Open to full-time remote work",
  },
} as const satisfies ProfileData;

export const resolveProfile = (data: ProfileData, locale: Locale): Profile => ({
  name: data.name,
  email: data.email,
  website: data.website,
  timezone: data.timezone,
  utcOffset: data.utcOffset,
  socials: data.socials,
  cv: data.cv[locale],
  role: data.role[locale],
  tagline: data.tagline[locale],
  headline: data.headline[locale],
  bio: data.bio[locale],
  location: data.location[locale],
  languages: data.languages,
  availability: data.availability[locale],
});

/** Lives next to the data (not in `index.ts`) so first paint can import it without the rest. */
export const getProfile = (locale: Locale): Profile => resolveProfile(profileData, locale);
