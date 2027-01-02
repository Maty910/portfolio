import type { Localized } from "./locale";

export type SkillCategoryId = "frontend_ui" | "backend_data" | "tools_devops" | "ai_agents";

export interface Skill {
  /** Stable identifier, also used to map to an icon in the UI layer. */
  readonly id: string;
  readonly name: string;
}

export interface SkillCategoryData {
  readonly id: SkillCategoryId;
  readonly title: Localized<string>;
  readonly skills: readonly Skill[];
}

export interface SkillCategory {
  readonly id: SkillCategoryId;
  readonly title: string;
  readonly skills: readonly Skill[];
}

export type SoftSkillId = "problemSolving" | "teamWork" | "fastLearning" | "adaptability";

export interface SoftSkillData {
  readonly id: SoftSkillId;
  readonly label: Localized<string>;
}

export interface SoftSkill {
  readonly id: SoftSkillId;
  readonly label: string;
}
