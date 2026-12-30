import { getContent } from "../../content";
import { useLanguage } from "../../features/i18n";
import styles from "./modern.module.css";

// Temporary placeholder: replaced by the design workstream.
export default function ModernApp() {
  const { lang } = useLanguage();
  const { profile } = getContent(lang);

  return (
    <main className={styles.page}>
      <h1 className={styles.name}>{profile.name}</h1>
      <p className={styles.role}>{profile.role}</p>
      <p className={styles.tagline}>{profile.tagline}</p>
      <ul className={styles.links}>
        {profile.socials.map((link) => (
          <li key={link.network}>
            <a href={link.url} rel="noreferrer">
              {link.network}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
