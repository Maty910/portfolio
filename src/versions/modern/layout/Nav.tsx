import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../../features/i18n";
import { useFrame } from "../engine/hooks";
import { activeSectionIndex } from "../engine/scene";
import { strings } from "../i18n";
import styles from "./Nav.module.css";

const LINKS = ["how", "projects", "experience", "skills", "contact"] as const;
type LinkId = (typeof LINKS)[number];

export function Nav() {
  const { lang, toggleLanguage } = useLanguage();
  const t = strings[lang];
  const [open, setOpen] = useState(false);
  const linkRefs = useRef<Partial<Record<LinkId, HTMLAnchorElement | null>>>({});
  const active = useRef<string>("");

  // Mark the section the reader is in (cheap: cached metrics, only the DOM attribute changes).
  useFrame((frame) => {
    const { metrics, scrollY, viewport } = frame;
    const section = metrics[activeSectionIndex(metrics, scrollY, viewport.h)]?.id ?? "";
    // The finale is the tail of the contact section: keep "Contact" current down to the footer.
    const id = section === "finale" ? "contact" : section;
    if (id === active.current) return;
    active.current = id;
    for (const key of LINKS) {
      const el = linkRefs.current[key];
      if (!el) continue;
      if (key === id) el.setAttribute("aria-current", "location");
      else el.removeAttribute("aria-current");
    }
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    // A tap anywhere that is not a control (the bar, the sheet's empty area) closes the menu.
    const onClick = (event: MouseEvent): void => {
      if (!(event.target as Element).closest("a, button")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
    };
  }, [open]);

  const labels: Record<LinkId, string> = {
    how: t.nav.how,
    projects: t.nav.projects,
    experience: t.nav.experience,
    skills: t.nav.skills,
    contact: t.nav.contact,
  };

  return (
    <header className={styles.bar}>
      <a className={styles.brand} href="#top" aria-label={t.brandLabel}>
        <img src="/Logo Mati.svg" alt="" width="34" height="26" />
      </a>

      <nav className={styles.links} aria-label={t.nav.label}>
        <ul>
          {LINKS.map((id) => (
            <li key={id}>
              <a
                href={`#${id}`}
                ref={(node) => {
                  linkRefs.current[id] = node;
                }}
              >
                {labels[id]}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className={styles.tools}>
        <button
          type="button"
          className={styles.lang}
          onClick={toggleLanguage}
          aria-label={t.lang.switchTo}
          lang={lang === "es" ? "en" : "es"}
        >
          {t.lang.short}
        </button>
        <button
          type="button"
          className={styles.menu}
          aria-expanded={open}
          aria-controls="hilos-index"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? t.nav.close : t.nav.menu}
        </button>
      </div>

      <nav
        id="hilos-index"
        className={styles.sheet}
        data-open={open}
        aria-label={t.nav.sheetLabel}
        hidden={!open}
      >
        <ul>
          {LINKS.map((id) => (
            <li key={id}>
              <a href={`#${id}`} onClick={() => setOpen(false)}>
                {labels[id]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
