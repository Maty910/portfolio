import type { ReactNode } from "react";
import { getContent } from "../../../../content";
import { useLanguage } from "../../../../features/i18n";
import { Label, SectionHeading } from "../../design-system/primitives";
import {
  contactLayout,
  experienceLayout,
  projectsLayout,
  skillsLayout,
} from "../../engine/layouts";
import { useThreadSection } from "../../engine/hooks";
import type { ProgressMode } from "../../engine/scene";
import type { ThreadLayout } from "../../engine/threads/skeleton";
import { strings } from "../../i18n";
import styles from "./Stubs.module.css";

interface StubProps {
  readonly id: string;
  readonly layout: ThreadLayout;
  readonly progress: ProgressMode;
  readonly title: string;
  readonly size: "tall" | "base";
  readonly children?: ReactNode;
}

/**
 * Minimal real section: a real heading and anchor, registered with the engine so the threads
 * already morph into this section's configuration. Each stub is replaced by its own agent.
 */
function Stub({ id, layout, progress, title, size, children }: StubProps) {
  const ref = useThreadSection({ id, layout, progress });
  const { lang } = useLanguage();
  return (
    <section
      id={id}
      ref={ref}
      className={styles.stub}
      data-size={size}
      aria-labelledby={`${id}-title`}
    >
      <div className={styles.inner}>
        <SectionHeading id={`${id}-title`}>{title}</SectionHeading>
        {children ?? <p className={styles.note}>{strings[lang].stub}</p>}
      </div>
    </section>
  );
}

export function ProjectsStub() {
  const { lang } = useLanguage();
  const t = strings[lang];
  return (
    <Stub
      id="projects"
      layout={projectsLayout}
      progress="enter"
      title={t.projects.title}
      size="tall"
    >
      <p className={styles.teaser}>{t.projects.teaser}</p>
      <p className={styles.note}>{t.stub}</p>
    </Stub>
  );
}

export function ExperienceStub() {
  const { lang } = useLanguage();
  return (
    <Stub
      id="experience"
      layout={experienceLayout}
      progress="enter"
      title={strings[lang].experience.title}
      size="base"
    />
  );
}

export function SkillsStub() {
  const { lang } = useLanguage();
  return (
    <Stub
      id="skills"
      layout={skillsLayout}
      progress="enter"
      title={strings[lang].skills.title}
      size="base"
    />
  );
}

const NETWORK_NAMES: Readonly<Record<string, string>> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  email: "Email",
};

export function ContactStub() {
  const { lang } = useLanguage();
  const t = strings[lang];
  const { profile } = getContent(lang);
  return (
    <Stub id="contact" layout={contactLayout} progress="enter" title={t.contact.title} size="tall">
      <p className={styles.teaser}>{t.contact.lead}</p>
      <a className={styles.mail} href={`mailto:${profile.email}`}>
        {profile.email}
      </a>
      <ul className={styles.socials}>
        {profile.socials
          .filter((s) => s.network !== "email")
          .map((s) => (
            <li key={s.network}>
              <Label as="a" href={s.url} rel="noreferrer" className={styles.social}>
                {NETWORK_NAMES[s.network] ?? s.network}
              </Label>
            </li>
          ))}
      </ul>
    </Stub>
  );
}
