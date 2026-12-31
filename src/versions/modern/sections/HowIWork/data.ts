import type { Lang } from "../../i18n";

/**
 * Real data of the rebuild (restyled from the Pantheon prototype). The five lanes are the
 * actual `p27/*` branches that built this site. Locale-independent labels live in `branch`.
 */

export interface RoleText {
  readonly verb: string;
  readonly duty: string;
}

export interface LaneSpec {
  readonly id: string;
  readonly branch: string;
  readonly text: Readonly<Record<Lang, RoleText>>;
}

export const LANES: readonly LaneSpec[] = [
  {
    id: "tooling",
    branch: "p27/tooling",
    text: {
      es: { verb: "Implementa", duty: "TypeScript 7, Vite+, Oxlint y Oxfmt." },
      en: { verb: "Implements", duty: "TypeScript 7, Vite+, Oxlint and Oxfmt." },
    },
  },
  {
    id: "content",
    branch: "p27/content",
    text: {
      es: { verb: "Implementa", duty: "Contenido tipado, en español e inglés." },
      en: { verb: "Implements", duty: "Typed content, in Spanish and English." },
    },
  },
  {
    id: "version-switch",
    branch: "p27/version-switch",
    text: {
      es: { verb: "Implementa", duty: "Interruptor 2026 / 2027, un chunk por versión." },
      en: { verb: "Implements", duty: "2026 / 2027 switch, one chunk per version." },
    },
  },
  {
    id: "structure",
    branch: "p27/structure",
    text: {
      es: { verb: "Implementa", duty: "Dominio, contenido, features y versiones." },
      en: { verb: "Implements", duty: "Domain, content, features and versions." },
    },
  },
  {
    id: "classic-content",
    branch: "p27/classic-content",
    text: {
      es: { verb: "Implementa", duty: "La clásica lee todo del contenido compartido." },
      en: { verb: "Implements", duty: "The classic version reads the shared content." },
    },
  },
];

export const ODIN: Readonly<Record<Lang, RoleText>> = {
  es: {
    verb: "Orquesta",
    duty: "Parte el trabajo en carriles con alcance claro y decide el orden. No escribe código.",
  },
  en: {
    verb: "Orchestrates",
    duty: "Splits the work into clearly scoped lanes and decides the order. Writes no code.",
  },
};

export const HEIMDALL: Readonly<Record<Lang, RoleText>> = {
  es: {
    verb: "Revisa",
    duty: "Revisión independiente: mira el diff y la evidencia. Si no pasa, vuelve al carril.",
  },
  en: {
    verb: "Reviews",
    duty: "Independent review: looks at the diff and the evidence. If it fails, it goes back.",
  },
};

export const MERGE: Readonly<Record<Lang, RoleText>> = {
  es: {
    verb: "Integra",
    duty: "Los carriles aprobados se integran en la rama de la versión 2027.",
  },
  en: { verb: "Merges", duty: "Approved lanes are merged into the 2027 version branch." },
};

export const SAGA: Readonly<Record<Lang, RoleText>> = {
  es: {
    verb: "Documenta",
    duty: "Escribe la nota de entrega: qué cambió, cómo se validó, qué falta.",
  },
  en: {
    verb: "Documents",
    duty: "Writes the delivery note: what changed, how it was validated, what is left.",
  },
};

export const THOR: Readonly<Record<Lang, RoleText>> = {
  es: {
    verb: "Implementan",
    duty: "Cinco agentes en paralelo, cada uno en su worktree y con el test primero.",
  },
  en: {
    verb: "Implement",
    duty: "Five agents in parallel, each in its own worktree and test-first.",
  },
};
