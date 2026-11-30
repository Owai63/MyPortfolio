import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePrefersReducedMotion } from '../lib/useMediaQuery';
import { useContent, useUi } from '../i18n/useContent';
import { sceneState } from '../three/sceneState';
import { Icon } from './ui/Icon';
import styles from './Loader.module.scss';

/** Set once the opening has played. Coming back from a case study should not
 *  replay the title card at someone who has already seen it — they get a
 *  short hold while the canvas rebuilds and nothing more. */
let played = false;

/** Shortest the title card is held, so it reads as deliberate and not as a
 *  flash, and longest it is ever held, so a slow GPU or a failed chunk cannot
 *  keep anybody from the page. */
const MIN_HOLD = 900;
const MAX_HOLD = 4200;
const REVISIT_MIN = 180;
const REVISIT_MAX = 1600;

/**
 * The title card: the mark, the name, and a square-wave trace drawing itself
 * across like a scope acquiring a signal — then a curtain lift.
 *
 * The curtain is tied to the scene rather than to a timer: it lifts when the
 * room has actually drawn (the canvas raises `bench:ready`), bounded below
 * and above by the holds here. On a fixed timer the curtain went up on an
 * empty canvas whenever the 3D chunk took longer than the timer did.
 */
export function Loader() {
  const [done, setDone] = useState(false);
  const reduced = usePrefersReducedMotion();
  const { profile } = useContent();
  const ui = useUi();

  useEffect(() => {
    const revisit = played;
    const min = reduced ? 250 : revisit ? REVISIT_MIN : MIN_HOLD;
    const max = reduced ? 250 : revisit ? REVISIT_MAX : MAX_HOLD;

    // Hold the camera on its establishing shot until the curtain moves.
    if (!revisit && !reduced) sceneState.introGo = false;
    // ...and the hero's entrance with it (see Hero.module.scss).
    const root = document.documentElement;
    root.dataset.intro = 'hold';

    let held = false;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      played = true;
      sceneState.introGo = true;
      delete root.dataset.intro;
      setDone(true);
    };
    const maybe = () => {
      if (held && sceneState.ready) finish();
    };

    const tMin = setTimeout(() => {
      held = true;
      maybe();
    }, min);
    const tMax = setTimeout(finish, max);
    window.addEventListener('bench:ready', maybe);

    return () => {
      clearTimeout(tMin);
      clearTimeout(tMax);
      window.removeEventListener('bench:ready', maybe);
      // never leave the camera parked on the establishing shot, or the hero
      // held on its first frame
      sceneState.introGo = true;
      delete root.dataset.intro;
    };
  }, [reduced]);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className={styles.loader}
          initial={{ opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: '-100%' }}
          transition={{ duration: reduced ? 0.2 : 0.85, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden="true"
        >
          <div className={styles.inner}>
            <span className={styles.mark}>
              <Icon name="chip" size={26} strokeWidth={1.5} />
            </span>
            <div className={styles.eyebrow}>{ui.loaderEyebrow}</div>
            <div className={styles.name}>{profile.displayName}</div>

            <svg
              className={`${styles.trace} ${played ? styles.traceFast : ''}`}
              viewBox="0 0 240 32"
              preserveAspectRatio="none"
            >
              <path className={styles.grid} d="M0 16H240" />
              <path
                className={styles.wave}
                pathLength={1}
                d="M0 24h14V8h14v16h10V8h6v16h20V8h8v16h14V8h22v16h8V8h14v16h10V8h18v16h12V8h8v16h16V8h12v16h34"
              />
            </svg>
            <div className={styles.status}>{ui.loading}</div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
