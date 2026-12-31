import { useLanguage } from "../../../features/i18n";
import { strings } from "../i18n";
import { getCommitCount } from "../lib/buildInfo";
import styles from "./Footer.module.css";

export function Footer() {
  const { lang } = useLanguage();
  const t = strings[lang];
  const commits = getCommitCount();
  return (
    <footer className={styles.footer}>
      <p>{t.footer.made}</p>
      {commits !== null ? <p className={styles.mono}>{t.footer.commits(commits)}</p> : null}
    </footer>
  );
}
