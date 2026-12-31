import type { ProjectData, ProjectImage } from "../domain";

const IMG_WIDTH = 800;
const IMG_HEIGHT = 600;

const images = (...srcs: readonly string[]): readonly ProjectImage[] =>
  srcs.map((src) => ({ src, width: IMG_WIDTH, height: IMG_HEIGHT }));

/** Ordered by display priority: featured, then selected, then archive. */
export const projectsData = [
  {
    slug: "hemogram",
    tier: "featured",
    status: "active",
    kind: "open-source",
    technologies: ["Blood", "MCP", "SQLite", "CLI", "TUI"],
    images: [],
    links: { repo: "https://github.com/Maty910/hemogram" },
    title: { es: "Hemogram", en: "Hemogram" },
    summary: {
      es: "Una lente de solo lectura sobre tus sesiones de OpenCode, memorias de Engram y bóveda de Obsidian, escrita en Blood.",
      en: "A read-only lens over your OpenCode sessions, Engram memories and Obsidian vault, written in Blood.",
    },
    description: {
      es: "Es un único binario nativo, sin runtime, daemon ni red. Cruza las tres fuentes por proyecto y worktree, y muestra un radar de worktrees con la rama y los archivos modificados. Incluye claims de corta duración para que tareas de agentes en paralelo no se pisen. Se usa por CLI (resume, brief, focus, usage, tasks, health), como servidor MCP por stdio y con una interfaz de terminal.",
      en: "It's a single native binary with no runtime, daemon or network. It joins the three sources by project and worktree and shows a worktree radar with the branch and dirty files. Short-lived claims keep parallel agent tasks from stepping on each other. You can use it from the CLI (resume, brief, focus, usage, tasks, health), as an MCP stdio server, or through a terminal UI.",
    },
    highlights: {
      es: [
        "Binario nativo único: sin runtime, sin daemon, sin red.",
        "Radar de worktrees con rama y archivos modificados, usando la librería git pura de Blood.",
        "Claims de corta duración para coordinar agentes en paralelo.",
        "CLI, servidor MCP por stdio e interfaz de terminal. Licencia MIT.",
      ],
      en: [
        "Single native binary: no runtime, no daemon, no network.",
        "Worktree radar with branch and dirty files, using Blood's pure git library.",
        "Short-lived claims to coordinate parallel agents.",
        "CLI, MCP stdio server and terminal UI. MIT licensed.",
      ],
    },
  },
  {
    slug: "pantheon",
    tier: "featured",
    status: "active",
    kind: "open-source",
    technologies: ["Python", "AI Agents", "Claude", "OpenCode"],
    images: [],
    links: { repo: "https://github.com/Maty910/pantheon" },
    title: { es: "Pantheon", en: "Pantheon" },
    summary: {
      es: "Colección local de prompts de agentes y skills compartidas para Claude y OpenCode.",
      en: "A local collection of agent prompts and shared skills for Claude and OpenCode.",
    },
    description: {
      es: "Es mi proyecto open source de agentes de IA. Reúne en un solo lugar los prompts de cada agente y las skills que comparten Claude y OpenCode. Lo armé para trabajar más rápido sin perder el entendimiento de lo que construyo.",
      en: "This is my open-source AI agents project. It keeps each agent's prompts and the skills shared by Claude and OpenCode in one place. I built it to move faster without losing my understanding of what I build.",
    },
    highlights: {
      es: [
        "Prompts de agentes reunidos en un solo lugar.",
        "Skills compartidas entre Claude y OpenCode.",
        "Escrito en Python.",
      ],
      en: [
        "Agent prompts kept in one place.",
        "Skills shared between Claude and OpenCode.",
        "Written in Python.",
      ],
    },
  },
  {
    slug: "odin-voice",
    tier: "selected",
    status: "active",
    kind: "open-source",
    technologies: ["TypeScript", "OpenCode"],
    images: [],
    links: { repo: "https://github.com/Maty910/odin-voice" },
    title: { es: "odin-voice", en: "odin-voice" },
    summary: {
      es: "Plugin de OpenCode que reproduce notas de voz cortas cuando termina un trabajo o pasa algo.",
      en: "An OpenCode plugin that plays short voice notifications when work finishes or something happens.",
    },
    description: {
      es: "Plugin de OpenCode escrito en TypeScript. Avisa por voz cuando un agente termina una tarea o necesita atención, así no hace falta quedarse mirando la terminal.",
      en: "An OpenCode plugin written in TypeScript. It speaks up when an agent finishes a task or needs attention, so you don't have to keep watching the terminal.",
    },
    highlights: {
      es: ["Notificaciones de voz cortas.", "Plugin de OpenCode en TypeScript."],
      en: ["Short voice notifications.", "OpenCode plugin in TypeScript."],
    },
  },
  {
    slug: "kipubank-v3",
    tier: "selected",
    status: "maintained",
    kind: "academic",
    technologies: ["Solidity", "Uniswap V2", "Ethereum"],
    images: [],
    links: {
      repo: "https://github.com/Maty910/KipuBankV3",
      extra: "https://sepolia.etherscan.io/address/0xb8634997588fb56c0178a07fc358cc40e5cd5086",
    },
    title: { es: "KipuBankV3", en: "KipuBankV3" },
    summary: {
      es: "App DeFi en Solidity que permite depositar tokens soportados por Uniswap V2.",
      en: "A DeFi app in Solidity that lets users deposit tokens supported by Uniswap V2.",
    },
    description: {
      es: "Contrato en Solidity que permite a los usuarios depositar tokens soportados por Uniswap V2. Está desplegado en la red de prueba Sepolia y se puede ver en Etherscan.",
      en: "A Solidity contract that lets users deposit tokens supported by Uniswap V2. It is deployed on the Sepolia testnet and can be inspected on Etherscan.",
    },
    highlights: {
      es: ["Depósitos de tokens soportados por Uniswap V2.", "Desplegado en Sepolia."],
      en: ["Deposits of tokens supported by Uniswap V2.", "Deployed on Sepolia."],
    },
  },
  {
    slug: "portafolio-marraccini",
    tier: "selected",
    status: "maintained",
    kind: "client",
    technologies: ["React", "Tailwind", "TypeScript"],
    images: images(
      "/images/DF-Portfolio-1.webp",
      "/images/DF-Portfolio-2.webp",
      "/images/DF-Portfolio-3.webp",
      "/images/DF-Portfolio-4.webp"
    ),
    links: {
      repo: "https://github.com/Maty910/Portafolio-Marra",
      live: "https://joaquinmarraccini.com/",
    },
    title: {
      es: "Portafolio Web - Director de Fotografía",
      en: "Portfolio Website - Director of Photography",
    },
    summary: {
      es: "Portafolio para un Director de Fotografía, con galerías optimizadas y diseño responsive.",
      en: "A portfolio for a Director of Photography, with optimized galleries and responsive design.",
    },
    description: {
      es: "Portafolio que muestra trabajo audiovisual, con diseño responsive, galerías de imágenes optimizadas y animaciones suaves. Hecho con React y TypeScript para un cliente freelance.",
      en: "A portfolio showcasing audiovisual work, with responsive design, optimized image galleries and smooth animations. Built with React and TypeScript for a freelance client.",
    },
    highlights: {
      es: [
        "Galerías de imágenes optimizadas.",
        "Diseño responsive con foco en UX.",
        "Sitio en producción con dominio propio.",
      ],
      en: [
        "Optimized image galleries.",
        "Responsive design focused on UX.",
        "Live in production on its own domain.",
      ],
    },
  },
  {
    slug: "sc-refrigeracion",
    tier: "selected",
    status: "maintained",
    kind: "client",
    technologies: ["React", "Tailwind", "TypeScript"],
    images: images(
      "/images/SC-1.webp",
      "/images/SC-2.webp",
      "/images/SC-3.webp",
      "/images/SC-4.webp"
    ),
    links: {
      repo: "https://github.com/Maty910/sachito-refrigeracion",
      live: "https://screfrigeracion.com/",
    },
    title: { es: "Sitio Web SC Refrigeración", en: "SC Refrigeración Website" },
    summary: {
      es: "Sitio para un técnico en refrigeración, con formularios de contacto y catálogo de servicios.",
      en: "A website for a refrigeration technician, with contact forms and a service catalog.",
    },
    description: {
      es: "Sitio web para una empresa de servicios de refrigeración, con formularios de contacto, catálogo de servicios y diseño mobile-first. Forma parte del trabajo freelance en apps y sitios para servicios técnicos.",
      en: "A website for a refrigeration services business, with contact forms, a service catalog and a mobile-first design. It is part of my freelance work on apps and sites for technical services.",
    },
    highlights: {
      es: ["Diseño mobile-first.", "Formularios de contacto.", "Catálogo de servicios."],
      en: ["Mobile-first design.", "Contact forms.", "Service catalog."],
    },
  },
  {
    slug: "hotel-now",
    tier: "selected",
    status: "archived",
    kind: "personal",
    technologies: ["TypeScript", "Tailwind", "Docker", "Node.js", "Express", "PostgreSQL"],
    images: images(
      "/images/HN-1.webp",
      "/images/HN-2.webp",
      "/images/HN-3.webp",
      "/images/HN-4.webp"
    ),
    links: {
      repo: "https://github.com/Maty910/proyecto-dominio",
      live: "https://hotel-now-poso.onrender.com/",
    },
    title: { es: "Plataforma Hotel Now", en: "Hotel Now Platform" },
    summary: {
      es: "Sistema full stack de reservas de hotel con API REST, PostgreSQL y Docker.",
      en: "A full stack hotel booking system with a REST API, PostgreSQL and Docker.",
    },
    description: {
      es: "Sistema de reservas hoteleras con API RESTful, base de datos PostgreSQL y contenedores Docker. Está organizado en torno al dominio, siguiendo principios de código limpio.",
      en: "A hotel booking system with a RESTful API, a PostgreSQL database and Docker containers. It is organized around the domain, following clean code principles.",
    },
    highlights: {
      es: [
        "API RESTful con PostgreSQL.",
        "Contenedores con Docker.",
        "Arquitectura orientada al dominio.",
      ],
      en: ["RESTful API with PostgreSQL.", "Docker containers.", "Domain-oriented architecture."],
    },
  },
  {
    slug: "tasklist",
    tier: "archive",
    status: "archived",
    kind: "personal",
    technologies: ["React", "Node.js", "SQLite", "Express"],
    images: images("/images/TL-1.webp", "/images/TL-2.webp", "/images/TL-3.webp"),
    links: {
      repo: "https://github.com/Maty910/tasklist",
      live: "https://tasklistmaty.netlify.app/",
    },
    title: { es: "App de Gestión de Tareas", en: "Task Management App" },
    summary: {
      es: "Herramienta de productividad full stack con operaciones CRUD y almacenamiento persistente.",
      en: "A full stack productivity tool with CRUD operations and persistent storage.",
    },
    description: {
      es: "App de tareas con operaciones CRUD y almacenamiento persistente, con un backend en Node.js y una base de datos SQLite.",
      en: "A task app with CRUD operations and persistent storage, using a Node.js backend and a SQLite database.",
    },
    highlights: {
      es: ["CRUD completo.", "Persistencia con SQLite."],
      en: ["Full CRUD.", "SQLite persistence."],
    },
  },
  {
    slug: "portafolio-lu",
    tier: "archive",
    status: "archived",
    kind: "client",
    technologies: ["React", "CSS"],
    images: images("/images/project3.webp"),
    links: { repo: "https://github.com/Maty910/Portafolio-Lu" },
    title: {
      es: "Portafolio Web - Community Manager",
      en: "Community Manager Portfolio",
    },
    summary: {
      es: "Portafolio creativo para una Community Manager, con diseño UI/UX moderno.",
      en: "A creative portfolio for a Community Manager, with a modern UI/UX design.",
    },
    description: {
      es: "Sitio creativo que destaca la gestión de redes sociales, las campañas y la estrategia de contenido, con un diseño UI/UX moderno.",
      en: "A creative site highlighting social media management, campaigns and content strategy, with a modern UI/UX design.",
    },
    highlights: {
      es: ["Diseño UI/UX moderno.", "Hecho con React y CSS."],
      en: ["Modern UI/UX design.", "Built with React and CSS."],
    },
  },
  {
    slug: "inventory",
    tier: "archive",
    status: "archived",
    kind: "academic",
    technologies: ["Python", "SQLite"],
    images: images("/images/IA.webp"),
    links: { repo: "https://github.com/Maty910/inventory" },
    title: { es: "Sistema de Inventario", en: "Inventory Management System" },
    summary: {
      es: "Aplicación de terminal en Python para controlar inventario con SQLite.",
      en: "A Python terminal application for inventory tracking, backed by SQLite.",
    },
    description: {
      es: "Aplicación de consola para llevar el inventario, con control de stock, gestión de productos y base de datos SQLite. Fue el proyecto final del curso de Python.",
      en: "A console application for inventory tracking, with stock control, product management and a SQLite database. It was the final project of my Python course.",
    },
    highlights: {
      es: ["Control de stock y productos.", "Arquitectura modular en Python."],
      en: ["Stock and product management.", "Modular Python architecture."],
    },
  },
] as const satisfies readonly ProjectData[];
