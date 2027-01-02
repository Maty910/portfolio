import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { getContent } from "../../../../content";
import { useLanguage } from "../../../../features/i18n";
import { SectionHeading } from "../../design-system/primitives";
import { useThreadSection } from "../../engine/hooks";
import { educationSkillsLayout, loomGeometry } from "../../engine/layouts/educationSkills";
import { useViewport } from "../../engine/viewport";
import { CertificateDialog, type CertificateView } from "./CertificateDialog";
import { linkEducation, nodeLevel, orderEducation, yearsLabel } from "./eduLinks";
import { preloadCertificate } from "./preloadCertificate";
import { loomStrings } from "./strings";
import { useLoom } from "./useLoom";
import styles from "./EducationSkills.module.css";

interface GeometryVars extends CSSProperties {
  "--lx": string;
  "--lw": string;
  "--pw": string;
  "--col": string;
  "--gap": string;
}

interface NodeVars extends CSSProperties {
  "--n": string;
  "--c": number;
}

interface RowVars extends CSSProperties {
  "--i": number;
}

/**
 * Education + Skills, the loom. Rows (education) are the weft; the four skill columns are the
 * warp, and every skill is a short string that rings when plucked. All the motion lives in
 * `useLoom` (direct DOM writes); this component renders the real, semantic content once.
 */
export function EducationSkills() {
  const { lang } = useLanguage();
  const t = loomStrings[lang];
  const content = useMemo(() => getContent(lang), [lang]);
  const rows = useMemo(() => orderEducation(content.education), [content]);
  const links = useMemo(() => linkEducation(content.education, content.skills), [content]);
  const skillName = useMemo(
    () => new Map(content.skills.flatMap((c) => c.skills.map((s) => [s.id, s.name] as const))),
    [content]
  );

  const vp = useViewport();
  const g = useMemo(() => loomGeometry(vp), [vp]);
  const engineRef = useThreadSection({
    id: "skills",
    layout: educationSkillsLayout,
    progress: "enter",
  });
  const loom = useLoom(links, engineRef, lang);

  const [open, setOpen] = useState<CertificateView | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const close = useCallback(() => {
    setOpen(null);
    trigger.current?.focus({ preventScroll: true });
  }, []);

  const vars: GeometryVars = {
    "--lx": `${g.x0}px`,
    "--lw": `${g.contentW}px`,
    "--pw": `${g.panelW}px`,
    "--col": `${g.colW}px`,
    "--gap": `${g.gap}px`,
  };

  return (
    <section
      id="skills"
      ref={loom.setRoot}
      className={styles.section}
      style={vars}
      aria-labelledby="skills-title"
    >
      <header className={styles.head}>
        <SectionHeading id="skills-title">{t.title}</SectionHeading>
        <p className={styles.lead}>{t.lead}</p>
      </header>

      <div className={styles.loom}>
        <ol className={styles.rows} aria-label={t.educationLabel}>
          {rows.map((item, index) => {
            const link = links.byEducation.get(item.id);
            const matched = (link?.skillIds ?? []).map((id) => skillName.get(id) ?? id);
            const extra = link?.extra ?? [];
            const rowVars: RowVars = { "--i": index };
            return (
              <li
                key={item.id}
                className={styles.row}
                style={rowVars}
                data-row={item.id}
                data-kind={item.kind}
                onPointerEnter={loom.onRowEnter}
                onPointerLeave={loom.onRowLeave}
                onFocus={loom.onRowFocus}
                onBlur={loom.onRowBlur}
              >
                <div className={styles.weft} data-weft aria-hidden="true">
                  <span className={styles.weftBase} />
                  <span className={styles.weftLit} />
                  <span className={styles.comet} />
                  {content.skills.map((cat, c) => {
                    const count = link?.perCategory[cat.id] ?? 0;
                    const nodeVars: NodeVars = { "--n": nodeLevel(count).toFixed(3), "--c": c };
                    return (
                      <span
                        key={cat.id}
                        className={styles.node}
                        style={nodeVars}
                        data-linked={count > 0 ? "" : undefined}
                      />
                    );
                  })}
                </div>

                <div className={styles.meta}>
                  <p className={styles.years}>{yearsLabel(item, t.present)}</p>
                  <p className={styles.kind}>{t.kind[item.kind]}</p>
                </div>

                <div className={styles.body}>
                  <h3 className={styles.title}>
                    <span className={styles.titleText}>{item.title}</span>
                  </h3>
                  <p className={styles.inst}>
                    {item.institution}
                    <span className={styles.where}> · {item.location}</span>
                  </p>
                  {matched.length > 0 || extra.length > 0 ? (
                    <p className={styles.fed}>
                      <span className={styles.fedLabel}>{t.skillsLabel}</span>{" "}
                      {matched.length > 0 ? (
                        <span className={styles.fedMatched}>{matched.join(" · ")}</span>
                      ) : null}
                      {matched.length > 0 && extra.length > 0 ? " · " : null}
                      {extra.length > 0 ? (
                        <span className={styles.fedExtra}>{extra.join(" · ")}</span>
                      ) : null}
                    </p>
                  ) : null}
                  {item.certificates.map((cert) =>
                    cert.image ? (
                      <button
                        key={cert.image}
                        type="button"
                        className={styles.cert}
                        aria-haspopup="dialog"
                        aria-label={t.viewCertificateOf(cert.name)}
                        onPointerEnter={() => preloadCertificate(cert.image ?? "")}
                        onFocus={() => preloadCertificate(cert.image ?? "")}
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          setOpen({
                            name: cert.name,
                            image: cert.image ?? "",
                            caption: t.certificateOf(item.institution),
                          });
                        }}
                      >
                        <span>{t.viewCertificate}</span>
                        <span className={styles.bead} aria-hidden="true" />
                      </button>
                    ) : null
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <div className={styles.panel} data-panel>
          <div className={styles.cats}>
            {content.skills.map((cat, c) => (
              <div key={cat.id} className={styles.cat}>
                <h3 id={`skills-cat-${cat.id}`} className={styles.catTitle}>
                  {cat.title}
                </h3>
                <ul className={styles.skills} aria-labelledby={`skills-cat-${cat.id}`}>
                  {cat.skills.map((skill, i) => (
                    <li
                      key={skill.id}
                      className={styles.skill}
                      data-skill={skill.id}
                      data-cat={c}
                      data-idx={i}
                      onPointerEnter={loom.onSkillEnter}
                      onPointerLeave={loom.onSkillLeave}
                      onPointerDown={loom.onSkillDown}
                    >
                      <svg
                        className={styles.string}
                        viewBox="0 0 20 100"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <path
                          className={styles.bow}
                          d="M10 0 Q26 50 10 100"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                      <span className={styles.word} data-t={skill.name}>
                        <span className={styles.light}>{skill.name}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className={styles.soft}>
            <h3 id="skills-soft" className={styles.catTitle}>
              {t.softLabel}
            </h3>
            <ul className={styles.softList} aria-labelledby="skills-soft">
              {content.softSkills.map((s) => (
                <li key={s.id}>{s.label}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <CertificateDialog certificate={open} closeLabel={t.closeCertificate} onClose={close} />
    </section>
  );
}
