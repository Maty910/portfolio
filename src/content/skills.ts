import type { SkillCategoryData, SoftSkillData } from "../domain";

const skill = (name: string, id: string = name.toLowerCase().replace(/[^a-z0-9]+/g, "-")) =>
  ({ id, name }) as const;

export const skillCategoriesData = [
  {
    id: "frontend_ui",
    title: { es: "Frontend y UI", en: "Frontend & UI" },
    skills: [
      skill("React"),
      skill("TypeScript"),
      skill("Next.js"),
      skill("React Native"),
      skill("Tailwind"),
      skill("HTML5"),
      skill("CSS3"),
      skill("JavaScript"),
      skill("Figma"),
      skill("Canva"),
    ],
  },
  {
    id: "backend_data",
    title: { es: "Backend y Datos", en: "Backend & Data" },
    skills: [
      skill("Node.js"),
      skill("Express"),
      skill("Python"),
      skill("Django"),
      skill("GraphQL"),
      skill("PostgreSQL"),
      skill("MongoDB"),
      skill("SQLite"),
      skill("Solidity"),
    ],
  },
  {
    id: "tools_devops",
    title: { es: "Herramientas y DevOps", en: "Tools & DevOps" },
    skills: [
      skill("Git"),
      skill("GitHub"),
      skill("Docker"),
      skill("Postman"),
      skill("Netlify"),
      skill("Prisma"),
      skill("typeORM"),
      skill("VS Code"),
    ],
  },
  {
    id: "ai_agents",
    title: { es: "Agentes de IA", en: "AI Agents" },
    skills: [skill("Claude"), skill("OpenCode"), skill("MCP"), skill("Copilot")],
  },
] as const satisfies readonly SkillCategoryData[];

export const softSkillsData = [
  {
    id: "problemSolving",
    label: { es: "Resolución de problemas", en: "Problem Solving" },
  },
  { id: "teamWork", label: { es: "Trabajo en equipo", en: "Team Work" } },
  { id: "fastLearning", label: { es: "Aprendizaje rápido", en: "Fast Learning" } },
  { id: "adaptability", label: { es: "Adaptabilidad", en: "Adaptability" } },
] as const satisfies readonly SoftSkillData[];
