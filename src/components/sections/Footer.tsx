import { useContent, useCopy, useLang, useUi } from '../../i18n/useContent';
import { scrollToY } from '../../lib/scroll';
import { Icon } from '../ui/Icon';
import { SectionLink } from '../ui/SectionLink';
import styles from './Footer.module.scss';

export function Footer() {
  const { profile, nav } = useContent();
  const copy = useCopy();
  const ui = useUi();
  const { lang, toggleLang } = useLang();
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <span className={styles.mark} aria-hidden="true">
              <Icon name="chip" size={18} strokeWidth={1.7} />
            </span>
            <div>
              <p className={styles.name}>{profile.fullName}</p>
              <p className={styles.role}>
                {profile.title} · {profile.location}
              </p>
            </div>
          </div>

          <nav aria-label={ui.navFooter} className={styles.nav}>
            <ul>
              {nav.map((n) => (
                <li key={n.href}>
                  <SectionLink id={n.href.replace('#', '')}>{n.label}</SectionLink>
                </li>
              ))}
            </ul>
          </nav>

          <ul className={styles.social}>
            <li>
              <a href={`mailto:${profile.email}`} aria-label={copy.contact.email}>
                <Icon name="mail" size={18} />
              </a>
            </li>
            <li>
              <a href={profile.linkedin.url} target="_blank" rel="noopener noreferrer" aria-label={copy.contact.linkedin}>
                <Icon name="linkedin" size={18} />
              </a>
            </li>
            <li>
              <a href={profile.github.url} target="_blank" rel="noopener noreferrer" aria-label={copy.contact.github}>
                <Icon name="github" size={18} />
              </a>
            </li>
          </ul>
        </div>

        <div className={styles.bottom}>
          <p className={styles.note}>{copy.footer.note}</p>
          <div className={styles.meta}>
            <span className={styles.copy}>
              © {year} {profile.fullName}
            </span>
            <button
              type="button"
              className={styles.lang}
              onClick={toggleLang}
              aria-label={ui.switchLanguage}
              lang={lang === 'en' ? 'ar' : 'en'}
            >
              <Icon name="globe" size={14} />
              {ui.languageName}
            </button>
            <a
              href="#top"
              className={styles.toTop}
              onClick={(e) => {
                e.preventDefault();
                scrollToY(0);
              }}
            >
              {copy.footer.backToTop}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
