import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent, useCopy } from '../../i18n/useContent';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { SectionHeading } from '../ui/SectionHeading';
import { Reveal } from '../ui/Reveal';
import { Icon } from '../ui/Icon';
import { isLatin } from '../ui/TagList';
import styles from './Capabilities.module.scss';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Capabilities as a spec sheet: six groups, each with what it covers and —
 * the part a skills list usually leaves out — where it was proven, linked to
 * the case studies. No proficiency percentages; the evidence does that job.
 *
 * Wide screens show every group at once. On a phone the groups become an
 * accordion with one open at a time, which turns six screens of tags into
 * one screen of headings.
 */
export function Capabilities() {
  const { capabilities, getProject } = useContent();
  const copy = useCopy();
  const compact = useMediaQuery('(max-width: 899.98px)');
  const [open, setOpen] = useState<string>(capabilities[0]?.id ?? '');

  return (
    <section id="capabilities" className="surface section" aria-labelledby="cap-title">
      <div className="container">
        <SectionHeading
          id="cap-title"
          index="03"
          eyebrow={copy.capabilities.eyebrow}
          title={copy.capabilities.title}
        />

        <div className={styles.grid}>
          {capabilities.map((c, i) => {
            const isOpen = !compact || open === c.id;
            const bodyId = `cap-${c.id}`;
            const head = (
              <>
                <span className={styles.num}>{pad(i + 1)}</span>
                <span className={styles.titleText}>{c.title}</span>
              </>
            );
            return (
              <Reveal as="article" key={c.id} className={`${styles.card} ${isOpen ? styles.open : ''}`} delay={compact ? 0 : (i % 3) * 70}>
                {compact ? (
                  <h3 className={styles.title}>
                    <button
                      type="button"
                      className={styles.toggle}
                      aria-expanded={isOpen}
                      aria-controls={bodyId}
                      onClick={() => setOpen(isOpen ? '' : c.id)}
                    >
                      {head}
                      <Icon name="chevron" size={18} className={styles.chev} />
                    </button>
                  </h3>
                ) : (
                  <h3 className={styles.title}>{head}</h3>
                )}

                <p className={styles.line}>{c.line}</p>

                <div id={bodyId} className={styles.body} hidden={!isOpen}>
                  <ul className={styles.items}>
                    {c.items.map((it) => (
                      <li key={it} data-latin={isLatin(it) || undefined}>
                        {it}
                      </li>
                    ))}
                  </ul>

                  {c.slugs.length > 0 && (
                    <div className={styles.evidence}>
                      <span className={styles.evidenceLabel}>{copy.capabilities.evidence}</span>
                      <ul>
                        {c.slugs.map((slug) => {
                          const p = getProject(slug);
                          if (!p) return null;
                          return (
                            <li key={slug}>
                              <Link to={`/work/${slug}`} className={styles.proof}>
                                <span>{p.short}</span>
                                <Icon name="arrowUpRight" size={13} />
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
