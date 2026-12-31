import type { CSSProperties, MouseEvent } from "react";
import type { Project } from "../../../../domain";
import { Cover } from "./Cover";
import type { ProjectsStrings } from "./strings";
import { buildProjectUrl } from "./route";
import {
  coverImage,
  displayFor,
  displayName,
  metaLine,
  projectLinks,
  type Display,
} from "./viewModel";
import styles from "./ProjectItem.module.css";

interface ItemStyle extends CSSProperties {
  "--wide-em": number;
}

export interface ProjectItemProps {
  readonly project: Project;
  readonly t: ProjectsStrings;
  /** Called on a plain left click of the title; modified clicks keep their native behaviour. */
  readonly onOpen: (slug: string, origin: HTMLElement) => void;
}

const isPlainClick = (e: MouseEvent): boolean =>
  !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

export function Stack({ items }: { readonly items: readonly string[] }) {
  return (
    <ul className={styles.stack}>
      {items.map((tech) => (
        <li key={tech}>{tech}</li>
      ))}
    </ul>
  );
}

export function ProjectLinks({
  project,
  t,
}: {
  readonly project: Project;
  readonly t: ProjectsStrings;
}) {
  const links = projectLinks(project, t);
  if (links.length === 0) return null;
  return (
    <ul className={styles.links}>
      {links.map((link) => (
        <li key={link.kind}>
          <a className={styles.ext} href={link.href} target="_blank" rel="noreferrer noopener">
            {link.label}
            <span aria-hidden="true" className={styles.arrow}>
              ↗
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Media({ project, t }: { readonly project: Project; readonly t: ProjectsStrings }) {
  const image = coverImage(project);
  return (
    <div className={styles.media} data-media>
      {image ? (
        <img
          src={image.src}
          width={image.width}
          height={image.height}
          alt={t.shot(project.title)}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <Cover slug={project.slug} />
      )}
    </div>
  );
}

interface OpenLinkProps {
  readonly slug: string;
  readonly onOpen: ProjectItemProps["onOpen"];
}

/** href + click handler shared by every way into a project (title, "open case"). */
function openProps({ slug, onOpen }: OpenLinkProps) {
  return {
    href: buildProjectUrl(window.location, slug),
    "data-slug": slug,
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (!isPlainClick(e)) return;
      e.preventDefault();
      onOpen(slug, e.currentTarget);
    },
  };
}

function Title({
  project,
  display,
  onOpen,
}: { readonly project: Project; readonly display: Display } & Pick<ProjectItemProps, "onOpen">) {
  return (
    <h3 className={styles.title} data-tie>
      <a className={styles.titleLink} {...openProps({ slug: project.slug, onOpen })}>
        {display.lines.map((line, i) => (
          <span key={line} className={styles.line}>
            {line}
            {i < display.lines.length - 1 ? " " : ""}
          </span>
        ))}
      </a>
    </h3>
  );
}

/** Featured and selected projects: giant title, summary, stack, links, and the wrapped thumbnail. */
export function ProjectFeature({ project, t, onOpen }: ProjectItemProps) {
  const display = displayFor(project);
  const official = project.title.trim().toLowerCase() !== displayName(display).toLowerCase();
  return (
    <li
      className={styles.item}
      data-item
      data-tier={project.tier}
      data-kind={coverImage(project) ? "photo" : "cover"}
      data-lines={display.lines.length}
      style={{ "--wide-em": display.wideEm } as ItemStyle}
    >
      <Title project={project} display={display} onOpen={onOpen} />
      <div className={styles.copy}>
        {official ? <p className={styles.official}>{project.title}</p> : null}
        <p className={styles.summary}>{project.summary}</p>
        <p className={styles.meta}>{metaLine(project, t)}</p>
        <Stack items={project.technologies} />
        <div className={styles.actions}>
          <a
            className={styles.case}
            tabIndex={-1}
            aria-hidden="true"
            {...openProps({ slug: project.slug, onOpen })}
          >
            {t.openLabel}
            <span className={styles.bead} />
          </a>
          <ProjectLinks project={project} t={t} />
        </div>
      </div>
      <Media project={project} t={t} />
    </li>
  );
}

/** Archive: one tightly wound row per project. Still a real link, still wound by the thread. */
export function ProjectRow({ project, t, onOpen }: ProjectItemProps) {
  const display = displayFor(project);
  return (
    <li
      className={styles.item}
      data-item
      data-tier="archive"
      data-kind={coverImage(project) ? "photo" : "cover"}
      style={{ "--wide-em": display.wideEm } as ItemStyle}
    >
      <Title project={project} display={display} onOpen={onOpen} />
      <div className={styles.rowText}>
        <p className={styles.summary}>{project.summary}</p>
        <p className={styles.meta}>{metaLine(project, t)}</p>
      </div>
      <Stack items={project.technologies} />
      <ProjectLinks project={project} t={t} />
      <Media project={project} t={t} />
    </li>
  );
}
