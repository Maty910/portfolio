import type {
  Education,
  EducationData,
  Experience,
  ExperienceData,
  Locale,
  Profile,
  ProfileData,
  Project,
  ProjectData,
  ProjectTier,
  SkillCategory,
  SkillCategoryData,
  SoftSkill,
  SoftSkillData,
} from "../domain";
import { educationData } from "./education";
import { experienceData } from "./experience";
import { profileData } from "./profile";
import { projectsData } from "./projects";
import { skillCategoriesData, softSkillsData } from "./skills";

export interface Content {
  readonly locale: Locale;
  readonly profile: Profile;
  readonly experience: readonly Experience[];
  readonly projects: readonly Project[];
  readonly education: readonly Education[];
  readonly skills: readonly SkillCategory[];
  readonly softSkills: readonly SoftSkill[];
}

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

export const resolveExperience = (data: ExperienceData, locale: Locale): Experience => ({
  id: data.id,
  company: data.company,
  companyUrl: data.companyUrl,
  logo: data.logo,
  employmentType: data.employmentType,
  workMode: data.workMode,
  start: data.start,
  end: data.end,
  position: data.position[locale],
  location: data.location[locale],
  summary: data.summary[locale],
  highlights: data.highlights[locale],
  technologies: data.technologies,
});

export const resolveProject = (data: ProjectData, locale: Locale): Project => ({
  slug: data.slug,
  tier: data.tier,
  status: data.status,
  kind: data.kind,
  technologies: data.technologies,
  images: data.images,
  links: data.links,
  title: data.title[locale],
  summary: data.summary[locale],
  description: data.description[locale],
  highlights: data.highlights[locale],
});

export const resolveEducation = (data: EducationData, locale: Locale): Education => ({
  id: data.id,
  kind: data.kind,
  institution: data.institution,
  institutionUrl: data.institutionUrl,
  logo: data.logo,
  field: data.field,
  start: data.start,
  end: data.end,
  location: data.location[locale],
  title: data.title[locale],
  status: data.status?.[locale],
  description: data.description[locale],
  skills: data.skills,
  certificates: data.certificates,
});

export const resolveSkillCategory = (data: SkillCategoryData, locale: Locale): SkillCategory => ({
  id: data.id,
  title: data.title[locale],
  skills: data.skills,
});

export const resolveSoftSkill = (data: SoftSkillData, locale: Locale): SoftSkill => ({
  id: data.id,
  label: data.label[locale],
});

export const getProfile = (locale: Locale): Profile => resolveProfile(profileData, locale);

export const getExperience = (locale: Locale): readonly Experience[] =>
  experienceData.map((item) => resolveExperience(item, locale));

export const getProjects = (locale: Locale): readonly Project[] =>
  projectsData.map((item) => resolveProject(item, locale));

export const getProjectsByTier = (locale: Locale, tier: ProjectTier): readonly Project[] =>
  getProjects(locale).filter((project) => project.tier === tier);

export const getProject = (locale: Locale, slug: string): Project | undefined =>
  getProjects(locale).find((project) => project.slug === slug);

export const getEducation = (locale: Locale): readonly Education[] =>
  educationData.map((item) => resolveEducation(item, locale));

export const getSkills = (locale: Locale): readonly SkillCategory[] =>
  skillCategoriesData.map((item) => resolveSkillCategory(item, locale));

export const getSoftSkills = (locale: Locale): readonly SoftSkill[] =>
  softSkillsData.map((item) => resolveSoftSkill(item, locale));

export const getContent = (locale: Locale): Content => ({
  locale,
  profile: getProfile(locale),
  experience: getExperience(locale),
  projects: getProjects(locale),
  education: getEducation(locale),
  skills: getSkills(locale),
  softSkills: getSoftSkills(locale),
});
