import type { ExperienceData } from "../domain";

/**
 * Ordered most recent first. Dates follow the ones already shown on the
 * portfolio. The ForIT internal promotion has no date range of its own, so it
 * is described in the ForIT text instead of being modelled as a second role.
 */
export const experienceData = [
  {
    id: "mentelem",
    company: "Mentelem",
    companyUrl: "https://mentelem.com/",
    logo: "/logos/logo-Mentelem.png",
    employmentType: "full-time",
    workMode: "remote",
    start: "2026-04",
    end: null,
    position: { es: "Full Stack Developer", en: "Full Stack Developer" },
    location: { es: "Remoto", en: "Remote" },
    summary: {
      es: "Desarrollo full stack en un SaaS B2B de salud mental laboral, cubriendo web, mobile y backend.",
      en: "Full stack development on a B2B workplace mental health SaaS, across web, mobile and backend.",
    },
    highlights: {
      es: [
        "Participo en el ciclo completo de producto: análisis del flujo de negocio, refinamiento del backlog y creación de tickets, e implementación en cliente y servidor.",
        "Desarrollo de punta a punta en una app web Next.js, una app móvil React Native (Expo) y un backend compartido Django + GraphQL.",
        "Diseño y entrego secciones nuevas, desde el flujo UX hasta los componentes, alineando los contratos GraphQL con el backend.",
        "Reduje carga innecesaria sobre el backend ajustando el auto-refresh y usando queries GraphQL filtradas y paginadas.",
        "Aporto a la arquitectura y a los estándares de calidad del equipo con TDD, Clean Architecture y code review.",
      ],
      en: [
        "I take part in the full product cycle: business flow analysis, backlog refinement and ticket creation, and implementation on both client and server.",
        "End-to-end development on a Next.js web app, a React Native (Expo) mobile app and a shared Django + GraphQL backend.",
        "I design and ship new sections, from the UX flow to the components, aligning GraphQL contracts with the backend.",
        "I reduced unnecessary backend load by tuning auto-refresh and using filtered, paginated GraphQL queries.",
        "I contribute to the team's architecture and quality standards with TDD, Clean Architecture and code review.",
      ],
    },
    technologies: ["Next.js", "React Native", "TypeScript", "Python", "Django", "GraphQL"],
  },
  {
    id: "freelance",
    company: "Freelance",
    employmentType: "freelance",
    workMode: "remote",
    start: "2024-01",
    end: null,
    position: { es: "Desarrollador Web Freelance", en: "Freelance Web Developer" },
    location: { es: "Remoto", en: "Remote" },
    summary: {
      es: "Convierto necesidades de clientes en soluciones web a medida, tanto en frontend como en backend.",
      en: "I turn client needs into custom web solutions, across frontend and backend.",
    },
    highlights: {
      es: [
        "Apps de gestión para servicios técnicos, como SC Refrigeración, con arquitectura monorepo.",
        "Portfolios creativos para profesionales (Director de Fotografía, Community Manager), con foco en UX y diseño responsive.",
        "Código robusto, performante y mantenible, con React, Node.js y TypeScript.",
      ],
      en: [
        "Management apps for technical services, such as SC Refrigeración, using a monorepo architecture.",
        "Creative portfolios for professionals (Director of Photography, Community Manager), focused on UX and responsive design.",
        "Robust, performant and maintainable code with React, Node.js and TypeScript.",
      ],
    },
    technologies: ["React", "Node.js", "TypeScript"],
  },
  {
    id: "forit",
    company: "ForIT Software Factory",
    companyUrl: "https://forit.ar/",
    logo: "/logos/icon-forit.svg",
    employmentType: "part-time",
    workMode: "remote",
    start: "2025-12",
    end: "2026-03",
    position: { es: "Full Stack Developer", en: "Full Stack Developer" },
    location: {
      es: "Provincia de Buenos Aires, Argentina",
      en: "Buenos Aires Province, Argentina",
    },
    summary: {
      es: "Desarrollo full stack part-time y, después, un rol interno enfocado en calidad.",
      en: "Part-time full stack development, later moving into an internal quality-focused role.",
    },
    highlights: {
      es: [
        "Tickets de punta a punta (frontend y backend), con PRs acotados, tests y contexto de negocio, y modelado de dominio para reflejar bien las reglas del producto.",
        "Comunicación diaria y desbloqueo autónomo, avisando los bloqueos temprano.",
        "Aplicación de Clean Code, TDD y convenciones de arquitectura del equipo.",
        "Promoción interna a Full Stack Developer — Quality: menos bugs post-merge, mejor Definition of Done, code reviews de alto impacto (legibilidad, casos borde, tests) y refactors estratégicos con tests unitarios y de integración, sin dejar de entregar features con Node, React y TypeScript.",
      ],
      en: [
        "End-to-end tickets (frontend and backend), with scoped PRs, tests and business context, plus domain modeling so the software reflects the product's rules.",
        "Daily communication and autonomous unblocking, raising blockers early.",
        "Applying Clean Code, TDD and the team's architecture conventions.",
        "Promoted internally to Full Stack Developer — Quality: fewer post-merge bugs, a better Definition of Done, high-impact code reviews (readability, edge cases, tests) and strategic refactors with unit and integration tests, while still shipping features with Node, React and TypeScript.",
      ],
    },
    technologies: ["Node.js", "React", "TypeScript"],
  },
] as const satisfies readonly ExperienceData[];
