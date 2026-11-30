import { useUi } from '../../i18n/useContent';
import styles from './ui.module.scss';

/**
 * Technology tags. `max` keeps a row to the first few — the rest are counted
 * in a "+N" chip that names them on hover and to screen readers, so nothing
 * is hidden, only summarised.
 */
export function TagList({
  items,
  label,
  max,
  size = 'md',
}: {
  items: string[];
  label?: string;
  max?: number;
  size?: 'md' | 'sm';
}) {
  const ui = useUi();
  if (!items.length) return null;
  const shown = max && items.length > max ? items.slice(0, max) : items;
  const rest = items.slice(shown.length);

  return (
    <ul
      className={`${styles.tags} ${size === 'sm' ? styles.tagsSm : ''}`}
      aria-label={label ?? ui.technologies}
    >
      {/* data-latin keeps stacks like "C/C++" or "LTE-M / NB-IoT" in LTR order
          when the page is Arabic. Per tag: translated tags are Arabic and must
          not be forced LTR. */}
      {shown.map((t) => (
        <li key={t} className={styles.tag} data-latin={isLatin(t) || undefined}>
          {t}
        </li>
      ))}
      {rest.length > 0 && (
        <li className={`${styles.tag} ${styles.tagMore}`} title={rest.join(' · ')}>
          <span aria-hidden="true">+{rest.length}</span>
          <span className="sr-only">{rest.join(', ')}</span>
        </li>
      )}
    </ul>
  );
}

/** A tag is "Latin" when it carries no Arabic letters — an acronym or stack
 *  string the translator deliberately left in Latin script. */
export function isLatin(tag: string): boolean {
  return !/[؀-ۿ]/.test(tag);
}
