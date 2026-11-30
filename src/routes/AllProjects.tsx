import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent, useCopy, useUi, useFormat } from '../i18n/useContent';
import { baseDict } from '../i18n/dictionary';
import { deviceFor } from '../three/bench/devices/registry';
import { statusTone } from '../lib/status';
import { matchesAll, normalize, tokenize } from '../lib/search';
import { Nav } from '../components/Nav';
import { Footer } from '../components/sections/Footer';
import { Reveal } from '../components/ui/Reveal';
import { TagList } from '../components/ui/TagList';
import { Icon } from '../components/ui/Icon';
import { Led } from '../components/ui/Led';
import styles from './AllProjects.module.scss';

type Filter = 'all' | 'production' | 'academic';

const norm = normalize;

/**
 * The full index. Filter by kind, or search — by name, by what it is, or by
 * technology, in either language: "LoRa", "PyTorch" and "Zephyr" all find the
 * work that used them.
 */
export function AllProjects() {
  const { projects, profile } = useContent();
  const copy = useCopy();
  const ui = useUi();
  const fmt = useFormat();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = `${copy.allProjects.title} — ${profile.displayName}`;
    return () => {
      document.title = `${profile.displayName} — ${profile.title}`;
    };
  }, [copy, profile]);

  const counts = useMemo(
    () => ({
      all: projects.length,
      production: projects.filter((p) => p.category === 'production').length,
      academic: projects.filter((p) => p.category === 'academic').length,
    }),
    [projects],
  );

  // one haystack per project, in both languages
  const haystacks = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      const en = baseDict.projects.find((b) => b.slug === p.slug);
      map.set(
        p.slug,
        norm(
          [p.name, p.short, p.kicker, p.org, p.status, ...p.tech, en?.name, en?.kicker, en?.org, ...(en?.tech ?? [])]
            .filter(Boolean)
            .join(' '),
        ),
      );
    }
    return map;
  }, [projects]);

  const tokens = tokenize(query);
  const visible = projects.filter(
    (p) =>
      (filter === 'all' || p.category === filter) &&
      matchesAll(haystacks.get(p.slug) ?? '', tokens),
  );

  const labels: Record<Filter, string> = {
    all: copy.allProjects.filterAll,
    production: copy.allProjects.filterProduction,
    academic: copy.allProjects.filterAcademic,
  };

  return (
    <div className={styles.page}>
      <Nav />
      <main id="main" tabIndex={-1}>
        <section className={`container ${styles.hero}`}>
          <div className={styles.headingMeta}>
            <span className={styles.headingNum}>00</span>
            <span className={styles.headingLabel}>{copy.allProjects.eyebrow}</span>
          </div>
          <h1 className={styles.title}>{copy.allProjects.title}</h1>
          <p className={styles.intro}>{copy.allProjects.intro}</p>

          <div className={styles.controls}>
            <div className={styles.filters} role="group" aria-label={ui.filterProjects}>
              {(['all', 'production', 'academic'] as Filter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  className={`${styles.filterBtn} ${filter === f ? styles.active : ''}`}
                  onClick={() => setFilter(f)}
                >
                  <span>{labels[f]}</span>
                  <em>{counts[f]}</em>
                </button>
              ))}
            </div>

            <label className={styles.search}>
              <Icon name="search" size={17} />
              <span className="sr-only">{copy.allProjects.searchLabel}</span>
              <input
                ref={input}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.allProjects.searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
              />
              {query && (
                <button
                  type="button"
                  className={styles.clear}
                  onClick={() => {
                    setQuery('');
                    input.current?.focus();
                  }}
                  aria-label={copy.allProjects.clear}
                >
                  <Icon name="close" size={15} />
                </button>
              )}
            </label>
          </div>

          <p className={styles.count} role="status">
            {fmt(copy.allProjects.showing, { n: String(visible.length), total: String(projects.length) })}
          </p>
        </section>

        <section className={`container ${styles.gridWrap}`} aria-label={copy.allProjects.title}>
          {visible.length === 0 ? (
            <p className={styles.empty}>{copy.allProjects.empty}</p>
          ) : (
            <ul className={styles.grid}>
              {visible.map((p, i) => (
                <Reveal as="li" key={p.slug} delay={(i % 3) * 60}>
                  <Link to={`/work/${p.slug}`} className={styles.card}>
                    <div className={styles.cardTop}>
                      <span className={styles.index}>{p.index}</span>
                      <span className={`${styles.catTag} ${p.category === 'production' ? styles.catProd : styles.catAcad}`}>
                        {labels[p.category]}
                      </span>
                      {deviceFor(p.slug) && (
                        <span className={styles.badge}>
                          <Icon name="cube" size={13} />
                          {copy.allProjects.model3d}
                        </span>
                      )}
                    </div>
                    <p className={styles.kicker}>{p.kicker}</p>
                    <h2 className={styles.name}>{p.name}</h2>
                    <p className={styles.summary}>{p.summary}</p>
                    <p className={styles.status}>
                      <Led tone={statusTone(p.slug)} />
                      <span>{p.status}</span>
                      <span className={styles.org}>· {p.org}</span>
                    </p>
                    <TagList items={p.tech} max={4} size="sm" label={fmt(ui.technologiesOf, { subject: p.name })} />
                    <span className={styles.read}>
                      {copy.work.read}
                      <Icon name="arrow" size={15} />
                    </span>
                  </Link>
                </Reveal>
              ))}
            </ul>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
