import type { ReactNode } from 'react';
import styles from './ui.module.scss';

/**
 * Section masthead: a numbered readout line ("01 — SELECTED SYSTEMS") over a
 * ruler, then the title. The number is the strongest cue that a new chapter
 * has started; the ruler ties every section to the same instrument.
 */
export function SectionHeading({
  id,
  index,
  eyebrow,
  title,
  intro,
  children,
  size = 'md',
}: {
  id: string;
  index: string;
  eyebrow: string;
  title: string;
  intro?: string;
  children?: ReactNode;
  size?: 'md' | 'lg';
}) {
  return (
    <header className={`${styles.heading} ${size === 'lg' ? styles.headingLg : ''}`}>
      <div className={styles.headingMeta}>
        <span className={styles.headingIndex}>{index}</span>
        <span className={styles.headingLabel}>{eyebrow}</span>
      </div>
      <h2 id={id} className={styles.headingTitle}>
        {title}
      </h2>
      {intro && <p className={styles.headingIntro}>{intro}</p>}
      {children}
    </header>
  );
}
