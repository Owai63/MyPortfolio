import { useEffect, useRef } from 'react';
import { useContent, useCopy, useUi, useLang } from '../../i18n/useContent';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Led } from '../ui/Led';
import { downloadCv } from '../../lib/cv/downloadCv';
import { scrollToId } from '../../lib/scroll';
import { sceneState } from '../../three/sceneState';
import styles from './Hero.module.scss';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The first screen, laid out for someone deciding in a few seconds whether to
 * keep reading:
 *
 *   availability, name, discipline, place      (who — and can I hire them)
 *   the one-line claim, and what it covers      (what)
 *   work · CV · contact                         (the three exits)
 *   the datasheet strip                         (the evidence, at a glance)
 *
 * All of it is on screen at once on a 13" laptop; the headline is sized
 * against the viewport's height as well as its width for that reason. On a
 * phone the copy takes the top of the screen, the bench shows beneath it, and
 * the datasheet follows as the first thing scrolled to.
 */
export function Hero() {
  const { profile, impact } = useContent();
  const copy = useCopy();
  const ui = useUi();
  const { lang } = useLang();
  const ref = useRef<HTMLElement>(null);

  // Gate pointer influence on the scene to when the hero is on screen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (sceneState.heroVisible = e.isIntersecting), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="top" ref={ref} className={styles.hero} aria-labelledby="hero-title" data-scene-window>
      <div className={styles.frame}>
        <div className={styles.copy}>
          <p className={styles.status}>
            <Led tone="live" />
            <span>{profile.availability}</span>
          </p>

          <p className={styles.identity}>
            <span className={styles.name}>{profile.displayName}</span>
            <span className={styles.role}>{profile.title}</span>
            <span className={styles.place}>
              <Icon name="pin" size={14} />
              {profile.location}
            </span>
          </p>

          <h1 id="hero-title" className={styles.statement}>
            {profile.heroStatement.map((line, i) => (
              <span key={i} className={styles.line} style={{ ['--i' as string]: i }}>
                {line}
              </span>
            ))}
          </h1>

          <p className={styles.support}>{profile.supporting}</p>

          <div className={styles.actions} data-hero-actions>
            <Button
              href="#work"
              iconEnd="arrow"
              onClick={(e) => {
                e.preventDefault();
                scrollToId('work');
              }}
            >
              {copy.hero.viewWork}
            </Button>
            <Button variant="secondary" icon="download" onClick={() => downloadCv(lang)}>
              {ui.downloadCv}
            </Button>
            <Button
              variant="ghost"
              href="#contact"
              icon="mail"
              onClick={(e) => {
                e.preventDefault();
                scrollToId('contact');
              }}
            >
              {copy.hero.contact}
            </Button>
          </div>
        </div>
      </div>

      <div className={styles.sheet}>
        <div className={styles.sheetInner}>
          <span className={styles.cue} aria-hidden="true">
            {copy.hero.scroll}
            <span className={styles.cueLine} />
          </span>
          <h2 className="sr-only">{copy.impact.eyebrow}</h2>
          <dl className={styles.datasheet}>
            {impact.map((row, i) => (
              <div key={row.focus} className={styles.cell}>
                <dt>
                  <span className={styles.cellIdx}>{pad(i + 1)}</span>
                  {row.focus}
                </dt>
                <dd>{row.evidence}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
