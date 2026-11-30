import type { Tone } from '../../lib/status';
import styles from './ui.module.scss';

/** A status LED. Decorative: the status is always spelled out beside it, so
 *  colour is never the only carrier of meaning. `progress` pulses. */
export function Led({ tone }: { tone: Tone }) {
  return <span className={`${styles.led} ${styles[`led-${tone}`]}`} aria-hidden="true" />;
}
