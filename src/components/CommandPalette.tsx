import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useContent, useCopy, useFormat, useLang, useUi } from '../i18n/useContent';
import { baseDict } from '../i18n/dictionary';
import { downloadCv } from '../lib/cv/downloadCv';
import { claimScreen, openChat, useChatState, useOverlayEvent } from '../lib/overlays';
import { scrollToId, scrollToY } from '../lib/scroll';
import { getLenis } from '../lib/useLenis';
import { toast } from '../lib/toast';
import { useFocusTrap } from '../lib/useFocusTrap';
import { IS_MAC } from '../lib/platform';
import { matchesAll, normalize, tokenize } from '../lib/search';
import { Icon, type IconName } from './ui/Icon';
import styles from './CommandPalette.module.scss';

type Group = 'sections' | 'projects' | 'actions' | 'links';

interface Item {
  id: string;
  group: Group;
  label: string;
  hint?: string;
  /** extra words to match on — for a project, its whole technology stack */
  keywords?: string;
  icon: IconName;
  run: () => void;
}

const GROUP_ORDER: Group[] = ['sections', 'projects', 'actions', 'links'];

const SECTION_ICONS: Record<string, IconName> = {
  work: 'grid',
  experience: 'briefcase',
  capabilities: 'layers',
  about: 'user',
  contact: 'mail',
};

const norm = normalize;

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * The command palette — ⌘K / Ctrl+K, or "/" anywhere that is not a text field.
 *
 * Search runs over every project's technology stack as well as its name, so a
 * reader screening for a skill can type "LoRa" or "PyTorch" and land on the
 * work that used it — the question a technical recruiter actually has, in
 * one keystroke rather than six case studies.
 *
 * Implemented as the ARIA combobox pattern: focus stays in the input, the
 * highlighted option is announced through aria-activedescendant.
 */
export function CommandPalette() {
  const content = useContent();
  const ui = useUi();
  const copy = useCopy();
  const fmt = useFormat();
  const { lang, toggleLang } = useLang();
  const chat = useChatState();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useOverlayEvent('palette', useCallback(() => setOpen(true), []));
  useFocusTrap(panel, open, input);

  // global shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.key === '/' && !open && !isTyping(e.target) && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // own the screen while open
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    claimScreen('palette', true);
    const lenis = getLenis();
    lenis?.stop();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      claimScreen('palette', false);
      lenis?.start();
      root.style.overflow = prev;
    };
  }, [open]);

  const goSection = useCallback(
    (id: string) => {
      if (pathname === '/') scrollToId(id);
      else navigate(`/#${id}`);
    },
    [pathname, navigate],
  );

  const items = useMemo<Item[]>(() => {
    const { nav, projects, profile, featuredSlugs } = content;
    const out: Item[] = [];

    nav.forEach((n) => {
      const id = n.href.replace('#', '');
      out.push({
        id: `s-${id}`,
        group: 'sections',
        label: n.label,
        icon: SECTION_ICONS[id] ?? 'list',
        keywords: baseDict.nav.find((b) => b.href === n.href)?.label,
        run: () => goSection(id),
      });
    });

    // featured first, then the rest, in index order
    const ordered = [
      ...featuredSlugs.map((s) => projects.find((p) => p.slug === s)!).filter(Boolean),
      ...projects.filter((p) => !featuredSlugs.includes(p.slug)),
    ];
    ordered.forEach((p) => {
      const en = baseDict.projects.find((b) => b.slug === p.slug);
      out.push({
        id: `p-${p.slug}`,
        group: 'projects',
        label: p.name,
        hint: `${p.index} · ${p.kicker}`,
        icon: 'cube',
        // match in both languages, and on the stack
        keywords: [p.short, p.org, p.status, ...p.tech, en?.name, en?.kicker, ...(en?.tech ?? [])]
          .filter(Boolean)
          .join(' '),
        run: () => navigate(`/work/${p.slug}`),
      });
    });

    out.push(
      {
        id: 'a-cv',
        group: 'actions',
        label: ui.downloadCv,
        icon: 'download',
        keywords: 'cv resume résumé pdf',
        run: () => downloadCv(lang),
      },
      {
        id: 'a-copy',
        group: 'actions',
        label: ui.actionCopyEmail,
        hint: profile.email,
        icon: 'copy',
        keywords: 'email mail contact',
        run: () => {
          navigator.clipboard
            ?.writeText(profile.email)
            .then(() => toast(ui.emailCopied))
            .catch(() => {
              window.location.href = `mailto:${profile.email}`;
            });
        },
      },
      {
        id: 'a-mail',
        group: 'actions',
        label: ui.actionWriteEmail,
        hint: profile.email,
        icon: 'mail',
        keywords: 'email mail contact',
        run: () => {
          window.location.href = `mailto:${profile.email}`;
        },
      },
      {
        id: 'a-call',
        group: 'actions',
        label: ui.actionCall,
        hint: profile.phone,
        icon: 'phone',
        keywords: 'phone call telephone',
        run: () => {
          window.location.href = profile.phoneHref;
        },
      },
    );
    if (chat === 'up') {
      out.push({
        id: 'a-ask',
        group: 'actions',
        label: ui.chatOpen,
        hint: ui.chatSubtitle,
        icon: 'spark',
        keywords: 'ai assistant chat ask',
        run: openChat,
      });
    }
    out.push(
      {
        id: 'a-lang',
        group: 'actions',
        label: ui.switchLanguage,
        hint: ui.languageName,
        icon: 'globe',
        keywords: 'language arabic english عربي',
        run: toggleLang,
      },
      {
        id: 'a-all',
        group: 'actions',
        label: ui.actionAllProjects,
        icon: 'list',
        keywords: 'index projects work',
        run: () => navigate('/work'),
      },
      {
        id: 'a-top',
        group: 'actions',
        label: ui.actionTop,
        icon: 'arrowUp',
        keywords: 'top start',
        run: () => (pathname === '/' ? scrollToY(0) : navigate('/')),
      },
      {
        id: 'l-in',
        group: 'links',
        label: copy.contact.linkedin,
        hint: profile.linkedin.handle,
        icon: 'linkedin',
        run: () => window.open(profile.linkedin.url, '_blank', 'noopener,noreferrer'),
      },
      {
        id: 'l-gh',
        group: 'links',
        label: copy.contact.github,
        hint: profile.github.handle,
        icon: 'github',
        run: () => window.open(profile.github.url, '_blank', 'noopener,noreferrer'),
      },
    );
    return out;
  }, [content, ui, copy, lang, chat, pathname, navigate, goSection, toggleLang]);

  const results = useMemo(() => {
    const q = norm(query);
    if (!q) {
      // the resting list: every section and action, the six featured systems
      const featured = new Set(content.featuredSlugs.map((s) => `p-${s}`));
      return items.filter((it) => it.group !== 'projects' || featured.has(it.id));
    }
    const tokens = tokenize(query);
    const scored = items
      .map((it, order) => {
        const label = norm(it.label);
        const hay = `${label} ${norm(it.hint ?? '')} ${norm(it.keywords ?? '')}`;
        if (!matchesAll(hay, tokens)) return null;
        const score = label.startsWith(q) ? 0 : label.includes(q) ? 1 : 2;
        return { it, score, order };
      })
      .filter((x): x is { it: Item; score: number; order: number } => x !== null);
    scored.sort(
      (a, b) =>
        GROUP_ORDER.indexOf(a.it.group) - GROUP_ORDER.indexOf(b.it.group) ||
        a.score - b.score ||
        a.order - b.order,
    );
    return scored.map((s) => s.it);
  }, [items, query, content.featuredSlugs]);

  useEffect(() => setActive(0), [query]);

  // keep the highlighted option in view
  useEffect(() => {
    if (!open) return;
    const el = list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const execute = (it: Item | undefined) => {
    if (!it) return;
    setOpen(false);
    // after the scroll lock and the overlay have released
    window.setTimeout(it.run, 40);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (results.length ? (a + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(Math.max(0, results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      execute(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  const groupLabel: Record<Group, string> = {
    sections: ui.paletteSections,
    projects: ui.paletteProjects,
    actions: ui.paletteActions,
    links: ui.paletteLinks,
  };

  // render with group headings, keeping one running index for the options
  let running = -1;
  const grouped = GROUP_ORDER.map((g) => ({ g, rows: results.filter((r) => r.group === g) })).filter(
    (x) => x.rows.length,
  );
  const activeId = results[active] ? `pal-${results[active].id}` : undefined;

  return (
    <div
      className={`${styles.overlay} ${open ? styles.open : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      {...(open ? {} : { inert: '' })}
    >
      <div
        ref={panel}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label={ui.searchOpen}
        onKeyDown={onKeyDown}
      >
        <div className={styles.field}>
          <Icon name="search" size={18} className={styles.fieldIcon} />
          <input
            ref={input}
            className={styles.input}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder={ui.palettePlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className={styles.esc}
            onClick={() => setOpen(false)}
            aria-label={ui.searchClose}
          >
            <kbd className={styles.escKbd} data-latin>
              {ui.kbdEsc}
            </kbd>
            <Icon name="close" size={18} className={styles.escIcon} />
          </button>
        </div>

        <div ref={list} id="palette-list" className={styles.list} role="listbox" aria-label={ui.searchOpen}>
          {grouped.length === 0 && (
            <p className={styles.empty}>{fmt(ui.paletteEmpty, { q: query.trim() })}</p>
          )}
          {grouped.map(({ g, rows }) => (
            <div key={g} role="group" aria-labelledby={`pal-g-${g}`} className={styles.group}>
              <div id={`pal-g-${g}`} className={styles.groupLabel} role="presentation">
                {groupLabel[g]}
              </div>
              {rows.map((it) => {
                running += 1;
                const idx = running;
                const on = idx === active;
                return (
                  <div
                    key={it.id}
                    id={`pal-${it.id}`}
                    role="option"
                    aria-selected={on}
                    data-index={idx}
                    className={`${styles.option} ${on ? styles.optionOn : ''}`}
                    onMouseMove={() => active !== idx && setActive(idx)}
                    onClick={() => execute(it)}
                  >
                    <span className={styles.optionIcon}>
                      <Icon name={it.icon} size={17} />
                    </span>
                    <span className={styles.optionText}>
                      <span className={styles.optionLabel}>{it.label}</span>
                      {it.hint && <span className={styles.optionHint}>{it.hint}</span>}
                    </span>
                    <Icon name="enter" size={15} className={styles.optionEnter} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className={styles.foot} aria-hidden="true">
          <span>
            <kbd data-latin>↑</kbd>
            <kbd data-latin>↓</kbd> {ui.paletteMove}
          </span>
          <span>
            <kbd data-latin>↵</kbd> {ui.paletteOpen}
          </span>
          <span>
            <kbd data-latin>{ui.kbdEsc}</kbd> {ui.paletteClose}
          </span>
          <span className={styles.footShortcut}>
            <kbd data-latin>{IS_MAC ? '⌘' : ui.kbdCtrl}</kbd>
            <kbd data-latin>K</kbd>
          </span>
        </div>
      </div>
    </div>
  );
}
