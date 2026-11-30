import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useContent, useCopy, useUi, useLang } from '../i18n/useContent';
import { downloadCv } from '../lib/cv/downloadCv';
import { useActiveSection } from '../lib/useActiveSection';
import { claimScreen, openChat, openPalette, useChatState } from '../lib/overlays';
import { useFocusTrap } from '../lib/useFocusTrap';
import { getLenis } from '../lib/useLenis';
import { useMediaQuery } from '../lib/useMediaQuery';
import { scrollToY } from '../lib/scroll';
import { IS_MAC } from '../lib/platform';
import { Icon } from './ui/Icon';
import { SectionLink } from './ui/SectionLink';
import styles from './Nav.module.scss';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The site header.
 *
 *   wide     brand · the five sections (with scroll-spy) · search · language · CV
 *   narrow   brand · language · menu — the sections, CV and contact move to the
 *            menu sheet and to the dock at the foot of the screen, where a
 *            thumb can reach them
 *
 * On a phone the bar tucks itself away while the reader scrolls down and comes
 * back the moment they scroll up — a fixed 60px bar is a big share of a small
 * screen to spend on chrome while reading.
 */
export function Nav() {
  const { nav, profile } = useContent();
  const ui = useUi();
  const copy = useCopy();
  const { lang, toggleLang } = useLang();
  const { pathname } = useLocation();
  const home = pathname === '/';
  const chat = useChatState();
  const wide = useMediaQuery('(min-width: 900px)');

  const [open, setOpen] = useState(false);
  const ids = nav.map((n) => n.href.replace('#', ''));
  const active = useActiveSection(home ? ids : []);
  const { scrolled, hidden } = useHeaderMotion(open);

  const progress = useRef<HTMLSpanElement>(null);
  useReadingProgress(progress);

  // the sheet is a phone affordance; leaving the breakpoint or the page closes it
  useEffect(() => {
    if (wide) setOpen(false);
  }, [wide]);
  useEffect(() => setOpen(false), [pathname]);

  const sheet = useRef<HTMLDivElement>(null);
  useFocusTrap(sheet, open);
  useEffect(() => {
    if (!open) return;
    claimScreen('menu', true);
    const lenis = getLenis();
    lenis?.stop();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      claimScreen('menu', false);
      lenis?.start();
      root.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const after = (fn: () => void) => () => {
    setOpen(false);
    window.setTimeout(fn, 60);
  };

  const onBrand = (e: React.MouseEvent) => {
    if (!home) return;
    e.preventDefault();
    scrollToY(0);
    window.history.replaceState(null, '', window.location.pathname);
  };

  return (
    <>
      <header
        className={cx(
          styles.bar,
          (scrolled || !home) && styles.scrolled,
          hidden && !open && styles.hidden,
          open && styles.sheetIsOpen,
        )}
      >
        <div className={styles.inner}>
          <Link to="/" className={styles.brand} aria-label={ui.navHome} onClick={onBrand}>
            <span className={styles.mark} aria-hidden="true">
              <Icon name="chip" size={18} strokeWidth={1.7} />
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandName} data-latin>
                MOI
              </span>
              <span className={styles.brandSub}>{ui.brandSub}</span>
            </span>
          </Link>

          <nav className={styles.links} aria-label={ui.navPrimary}>
            <ul>
              {nav.map((n) => {
                const id = n.href.replace('#', '');
                const on = active === id;
                return (
                  <li key={id}>
                    <SectionLink
                      id={id}
                      className={cx(styles.link, on && styles.linkActive)}
                      aria-current={on ? 'location' : undefined}
                    >
                      {n.label}
                    </SectionLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className={styles.tools}>
            <button
              type="button"
              className={styles.searchBtn}
              onClick={openPalette}
              aria-label={ui.searchOpen}
              aria-keyshortcuts={IS_MAC ? 'Meta+K' : 'Control+K'}
              title={ui.searchOpen}
            >
              <Icon name="search" size={16} />
              <span className={styles.searchLabel}>{ui.search}</span>
              <kbd className={styles.kbd} data-latin>
                {IS_MAC ? '⌘' : ui.kbdCtrl} K
              </kbd>
            </button>

            <button
              type="button"
              className={styles.langBtn}
              onClick={toggleLang}
              aria-label={ui.switchLanguage}
              lang={lang === 'en' ? 'ar' : 'en'}
            >
              <Icon name="globe" size={15} />
              <span>{ui.languageName}</span>
            </button>

            <button type="button" className={styles.cvBtn} onClick={() => downloadCv(lang)}>
              <Icon name="download" size={16} />
              <span>{ui.downloadCv}</span>
            </button>

            <button
              type="button"
              className={cx(styles.burger, open && styles.burgerOpen)}
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label={open ? ui.menuClose : ui.menuOpen}
              onClick={() => setOpen((o) => !o)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
        <span ref={progress} className={styles.progress} aria-hidden="true" />
      </header>

      <div
        id="site-menu"
        ref={sheet}
        className={cx(styles.sheet, open && styles.sheetOpen)}
        role="dialog"
        aria-modal="true"
        aria-label={ui.navMobile}
        {...(open ? {} : { inert: '' })}
      >
        <div className={styles.sheetInner}>
          <nav aria-label={ui.navMobile}>
            <ol className={styles.sheetLinks}>
              {nav.map((n, i) => {
                const id = n.href.replace('#', '');
                return (
                  <li key={id} style={{ ['--i' as string]: i }}>
                    <SectionLink
                      id={id}
                      onNavigate={() => setOpen(false)}
                      className={cx(styles.sheetLink, active === id && styles.sheetLinkActive)}
                      aria-current={active === id ? 'location' : undefined}
                    >
                      <span className={styles.sheetIdx}>{pad(i + 1)}</span>
                      <span className={styles.sheetLabel}>{n.label}</span>
                      <Icon name="arrow" size={18} className={styles.sheetArrow} />
                    </SectionLink>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className={styles.sheetActions}>
            <button type="button" onClick={after(() => downloadCv(lang))}>
              <Icon name="download" size={18} />
              <span>{ui.downloadCv}</span>
            </button>
            <a href={`mailto:${profile.email}`} onClick={() => setOpen(false)}>
              <Icon name="mail" size={18} />
              <span>{copy.contact.email}</span>
            </a>
            <button type="button" onClick={after(openPalette)}>
              <Icon name="search" size={18} />
              <span>{ui.search}</span>
            </button>
            {chat === 'up' ? (
              <button type="button" onClick={after(openChat)}>
                <Icon name="spark" size={18} />
                <span>{ui.chatFab}</span>
              </button>
            ) : (
              <a href={profile.phoneHref} onClick={() => setOpen(false)}>
                <Icon name="phone" size={18} />
                <span>{copy.contact.phone}</span>
              </a>
            )}
          </div>

          <div className={styles.sheetFoot}>
            <button
              type="button"
              className={styles.sheetLang}
              onClick={toggleLang}
              aria-label={ui.switchLanguage}
              lang={lang === 'en' ? 'ar' : 'en'}
            >
              <Icon name="globe" size={16} />
              {ui.languageName}
            </button>
            <div className={styles.sheetSocial}>
              <a href={profile.linkedin.url} target="_blank" rel="noopener noreferrer" aria-label={copy.contact.linkedin}>
                <Icon name="linkedin" size={18} />
              </a>
              <a href={profile.github.url} target="_blank" rel="noopener noreferrer" aria-label={copy.contact.github}>
                <Icon name="github" size={18} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/** `scrolled` once the page has left the very top; `hidden` while a phone
 *  reader is scrolling down past the first screen. Mirrored onto
 *  <html data-header> so sticky elements can take the header's place. */
function useHeaderMotion(locked: boolean) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 899.98px)');
    let last = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      setScrolled(y > 24);
      if (!narrow.matches || locked) {
        setHidden(false);
        last = y;
        return;
      }
      const dy = y - last;
      if (y < window.innerHeight * 0.6) setHidden(false);
      else if (dy > 8) setHidden(true);
      else if (dy < -8) setHidden(false);
      if (Math.abs(dy) > 8) last = y;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [locked]);

  useEffect(() => {
    const root = document.documentElement;
    if (hidden) root.dataset.header = 'hidden';
    else delete root.dataset.header;
    return () => {
      delete root.dataset.header;
    };
  }, [hidden]);

  return { scrolled, hidden };
}

/** A hairline along the foot of the bar showing how far down the page the
 *  reader is. Written straight to the element's transform from a
 *  frame-throttled listener — no React state, so no re-render on scroll. */
function useReadingProgress(ref: RefObject<HTMLSpanElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.transform = `scaleX(${p.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref]);
}
