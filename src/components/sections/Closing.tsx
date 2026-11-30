import { useContent, useCopy } from '../../i18n/useContent';
import { Reveal } from '../ui/Reveal';
import styles from './Closing.module.scss';

/**
 * The last look at the bench. The camera has walked round to the far end of
 * the room for this shot (station N+1 in cameraPath.ts — useBenchScroll aims
 * at this element's id), and the page opens a window onto it with the
 * engineering philosophy laid over the top: the argument the whole site has
 * been making, said once, plainly.
 */
export function Closing() {
  const { philosophy } = useContent();
  const copy = useCopy();

  return (
    <section
      id="interlude-close"
      className={styles.closing}
      aria-labelledby="philosophy-title"
      data-scene-window
    >
      <div className={`container ${styles.inner}`}>
        <Reveal className={styles.statement}>
          <p className={styles.label}>{copy.philosophy.eyebrow}</p>
          <h2 id="philosophy-title" className={styles.quote}>
            {philosophy.lead}
          </h2>
        </Reveal>

        <ol className={styles.principles}>
          {philosophy.principles.map((p, i) => (
            <Reveal as="li" key={p.k} className={styles.principle} delay={i * 80}>
              <span className={styles.k}>{p.k}</span>
              <h3 className={styles.t}>{p.t}</h3>
              <p className={styles.d}>{p.d}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
