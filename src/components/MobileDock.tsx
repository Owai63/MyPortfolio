import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useContent, useUi, useLang } from '../i18n/useContent';
import { downloadCv } from '../lib/cv/downloadCv';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useActiveSection } from '../lib/useActiveSection';
import { openChat, openPalette, useChatState } from '../lib/overlays';
import { Icon, type IconName } from './ui/Icon';
import { SectionLink } from './ui/SectionLink';
import styles from './MobileDock.module.scss';

const SECTIONS: { id: string; icon: IconName }[] = [
  { id: 'work', icon: 'grid' },
  { id: 'experience', icon: 'briefcase' },
  { id: 'contact', icon: 'mail' },
];

/**
 * The phone's control strip: the three sections a recruiter jumps between,
 * the CV, and the assistant — at the bottom of the screen, where a thumb
 * already is. The top-right menu button is the hardest target on a large
 * phone; everything that matters most is duplicated here.
 *
 * On the home page it waits until the hero's own buttons have scrolled away,
 * so the first screen is never showing the same three actions twice.
 */
export function MobileDock() {
  const narrow = useMediaQuery('(max-width: 899.98px)');
  const { nav } = useContent();
  const ui = useUi();
  const { lang } = useLang();
  const chat = useChatState();
  const { pathname } = useLocation();
  const home = pathname === '/';
  const active = useActiveSection(home && narrow ? SECTIONS.map((s) => s.id) : []);
  const [pastHero, setPastHero] = useState(!home);

  useEffect(() => {
    if (!home || !narrow) {
      setPastHero(true);
      return;
    }
    setPastHero(false);
    let io: IntersectionObserver | null = null;
    // the hero mounts in the same commit; look for its actions next frame
    const raf = requestAnimationFrame(() => {
      const target = document.querySelector('[data-hero-actions]');
      if (!target) {
        setPastHero(true);
        return;
      }
      io = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting && e.boundingClientRect.top < 0));
      io.observe(target);
    });
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [home, narrow]);

  // let the rest of the page know how much room the dock takes
  useEffect(() => {
    const root = document.documentElement;
    if (narrow) root.style.setProperty('--dock-space', '76px');
    else root.style.removeProperty('--dock-space');
    return () => {
      root.style.removeProperty('--dock-space');
    };
  }, [narrow]);

  if (!narrow) return null;

  const label = (id: string) => nav.find((n) => n.href === `#${id}`)?.label ?? id;

  return (
    <nav className={`${styles.dock} ${pastHero ? styles.shown : ''}`} aria-label={ui.dockLabel}>
      <ul className={styles.list}>
        {SECTIONS.map((s) => (
          <li key={s.id}>
            <SectionLink
              id={s.id}
              className={`${styles.item} ${active === s.id ? styles.active : ''}`}
              aria-current={active === s.id ? 'location' : undefined}
            >
              <Icon name={s.icon} size={19} />
              <span>{label(s.id)}</span>
            </SectionLink>
          </li>
        ))}
        <li>
          <button type="button" className={styles.item} onClick={() => downloadCv(lang)}>
            <Icon name="download" size={19} />
            <span>{ui.cvShort}</span>
          </button>
        </li>
        <li>
          {chat === 'up' ? (
            <button type="button" className={`${styles.item} ${styles.ask}`} onClick={openChat}>
              <Icon name="spark" size={19} />
              <span>{ui.chatFab}</span>
            </button>
          ) : (
            <button type="button" className={styles.item} onClick={openPalette}>
              <Icon name="search" size={19} />
              <span>{ui.search}</span>
            </button>
          )}
        </li>
      </ul>
    </nav>
  );
}
