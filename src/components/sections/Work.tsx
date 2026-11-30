import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useContent, useCopy, useUi, useFormat } from '../../i18n/useContent';
import type { Project } from '../../data/content';
import { IMAGE_VISUALS, ILLUSTRATIVE_SCENES } from '../../data/projectVisuals';
import { asset } from '../../lib/asset';
import { statusTone } from '../../lib/status';
import { scrollToY } from '../../lib/scroll';
import { useSceneDrag } from '../../lib/useSceneDrag';
import { useLiveScene } from '../../lib/useLiveScene';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { SectionHeading } from '../ui/SectionHeading';
import { Reveal } from '../ui/Reveal';
import { TagList } from '../ui/TagList';
import { Icon } from '../ui/Icon';
import { Led } from '../ui/Led';
import { Button } from '../ui/Button';
import { FeaturedSystem } from './FeaturedSystem';
import styles from './Work.module.scss';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');
const pad = (n: number) => String(n).padStart(2, '0');

/** Bring chapter `i` into view: centred on a wide screen, its device window
 *  just under the chapter bar on a narrow one. */
function scrollToChapter(i: number) {
  const el = document.querySelector<HTMLElement>(`#work [data-layer="${i}"]`);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  const narrow = window.innerWidth < 900;
  scrollToY(narrow ? top - 52 : top - Math.max(0, (window.innerHeight - el.offsetHeight) / 2));
}

/** Which chapter is under the middle of the viewport, and whether the reader
 *  is inside the run of chapters at all. Shared by the rail and the bar. */
function useChapterTracking(count: number) {
  const [active, setActive] = useState(0);
  const [inside, setInside] = useState(false);

  useEffect(() => {
    const zone = document.querySelector<HTMLElement>('#work [data-chapters]');
    const articles = Array.from(document.querySelectorAll<HTMLElement>('#work [data-layer]'));
    if (!zone || !articles.length) return;

    const zoneIo = new IntersectionObserver(([e]) => setInside(e.isIntersecting), {
      rootMargin: '-35% 0px -35% 0px',
    });
    zoneIo.observe(zone);

    // a thin band across the middle: whichever chapter crosses it is current
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.layer));
        }
      },
      { rootMargin: '-49% 0px -49% 0px' },
    );
    articles.forEach((a) => io.observe(a));

    return () => {
      zoneIo.disconnect();
      io.disconnect();
    };
  }, [count]);

  return { active, inside };
}

/**
 * Selected Systems.
 *
 * Each chapter is a panel of facts beside a window onto the live bench: the
 * window draws nothing itself — the device that assembles in the 3D scene
 * behind the page shows through it, and the camera is choreographed per
 * chapter (useBenchScroll) to land the object inside it. Where the live scene
 * does not run, the window shows the project's illustration instead.
 */
export function Work() {
  const { featuredSlugs, getProject, projects } = useContent();
  const copy = useCopy();
  const fmt = useFormat();
  const live = useLiveScene();
  const compact = useMediaQuery('(max-width: 899.98px)');
  const wideRail = useMediaQuery('(min-width: 1200px)');

  const featured = featuredSlugs.map(getProject).filter((p): p is Project => Boolean(p));
  const total = pad(featured.length);
  const { active, inside } = useChapterTracking(featured.length);

  /* The drag hint is an invitation, not furniture: once the reader has used
     it anywhere it is gone everywhere. */
  const [dragged, setDragged] = useState(false);
  const onUsed = useCallback(() => setDragged(true), []);

  return (
    <section id="work" className={styles.work} aria-labelledby="work-title">
      <div className={styles.intro}>
        <div className="container">
          <SectionHeading
            id="work-title"
            index="01"
            eyebrow={copy.work.eyebrow}
            title={copy.work.title}
          >
            <p className={styles.introMeta}>
              <span>{fmt(copy.work.countLine, { featured: String(featured.length), all: String(projects.length) })}</span>
              <Link to="/work" className={styles.introLink}>
                {copy.work.viewAll}
                <Icon name="arrow" size={15} />
              </Link>
            </p>
          </SectionHeading>
        </div>
      </div>

      {wideRail && (
        <WorkRail items={featured} active={active} shown={inside} label={copy.work.chapters} />
      )}

      <div className={styles.chapters} data-chapters>
        {compact && (
          <ChapterBar items={featured} active={active} label={copy.work.chapters} total={total} />
        )}
        {featured.map((p, i) => (
          <Chapter
            key={p.slug}
            p={p}
            i={i}
            total={total}
            live={live}
            compact={compact}
            showHint={!dragged}
            onUsed={onUsed}
          />
        ))}
      </div>

      <FeaturedSystem />
      <MoreBuilds />
    </section>
  );
}

/* --- one chapter --------------------------------------------------------- */

function Chapter({
  p,
  i,
  total,
  live,
  compact,
  showHint,
  onUsed,
}: {
  p: Project;
  i: number;
  total: string;
  live: boolean;
  compact: boolean;
  showHint: boolean;
  onUsed: () => void;
}) {
  const copy = useCopy();
  const ui = useUi();
  const fmt = useFormat();
  const [open, setOpen] = useState(false);
  const detailsId = `ch-${p.slug}-details`;
  const tone = statusTone(p.slug);

  const toggle = () => {
    setOpen((o) => !o);
    // the chapter changed height: the camera's bands must be re-measured
    requestAnimationFrame(() => ScrollTrigger.refresh());
  };

  return (
    <article
      className={cx(styles.chapter, i % 2 === 1 && styles.flip)}
      data-layer={i}
      aria-labelledby={`ch-${p.slug}`}
    >
      <div className={cx('container', styles.grid)}>
        <div className={styles.panel}>
          <Reveal className={styles.panelBody}>
            <div className={styles.panelTop}>
              <span className={styles.num}>
                {p.index}
                <span className={styles.of}> / {total}</span>
              </span>
              <span className={styles.kicker}>{p.kicker}</span>
            </div>

            <h3 id={`ch-${p.slug}`} className={styles.name}>
              {p.name}
            </h3>

            <p className={styles.status}>
              <Led tone={tone} />
              <span className={styles.statusText}>{p.status}</span>
              <span className={styles.sep} aria-hidden="true">
                /
              </span>
              <span className={styles.cat}>
                {p.category === 'production' ? copy.work.catProduction : copy.work.catAcademic}
              </span>
            </p>

            <p className={styles.summary}>{p.summary}</p>

            <div id={detailsId} className={cx(styles.details, open && styles.detailsOpen)}>
              <dl className={styles.specs}>
                <div>
                  <dt>{copy.work.role}</dt>
                  <dd>{p.role}</dd>
                </div>
                <div>
                  <dt>{copy.work.context}</dt>
                  <dd>{p.org}</dd>
                </div>
                <div className={styles.specWide}>
                  <dt>{copy.work.ownership}</dt>
                  <dd>{p.ownership}</dd>
                </div>
              </dl>
            </div>

            <TagList
              items={p.tech}
              max={compact ? 4 : 7}
              size="sm"
              label={fmt(ui.technologiesOf, { subject: p.name })}
            />

            <div className={styles.actions}>
              <Link to={`/work/${p.slug}`} className={styles.cta}>
                <span>{copy.work.read}</span>
                <Icon name="arrow" size={16} />
              </Link>
              <button
                type="button"
                className={styles.more}
                aria-expanded={open}
                aria-controls={detailsId}
                onClick={toggle}
              >
                {open ? copy.work.lessDetails : copy.work.details}
                <Icon name="chevron" size={15} className={open ? styles.flipIcon : undefined} />
              </button>
            </div>
          </Reveal>
        </div>

        <div className={styles.visual}>
          <DeviceWindow p={p} live={live} showHint={showHint} onUsed={onUsed} />
        </div>
      </div>
    </article>
  );
}

/**
 * The visual column is a hole in the page, not a picture. The bench renders on
 * a fixed canvas behind all content; this element only reserves the space the
 * device occupies and frames it with viewfinder marks. It is also the handle
 * on the scene: dragging here swings the camera round the device.
 */
function DeviceWindow({
  p,
  live,
  showHint,
  onUsed,
}: {
  p: Project;
  live: boolean;
  showHint: boolean;
  onUsed: () => void;
}) {
  const copy = useCopy();
  const ref = useRef<HTMLDivElement>(null);
  useSceneDrag(ref, 'orbit', live ? onUsed : undefined);
  const image = IMAGE_VISUALS[p.slug];

  return (
    <div
      ref={ref}
      className={cx(styles.window, !live && styles.windowStill)}
      data-scene-window
      aria-hidden="true"
    >
      {!live && image && (
        <img className={styles.still} src={asset(image.src)} alt="" loading="lazy" decoding="async" />
      )}
      <span className={styles.marks} />
      <span className={styles.hud}>
        <span className={styles.hudDot} />
        {live
          ? ILLUSTRATIVE_SCENES.has(p.slug)
            ? copy.work.liveIllustrative
            : copy.work.liveModel
          : copy.work.tagConcept}
      </span>
      <span className={styles.hudIndex}>{p.index}</span>
      {live && (
        <span className={cx(styles.hint, !showHint && styles.hintGone)}>
          <Icon name="drag" size={16} />
          {copy.work.dragHint}
        </span>
      )}
    </div>
  );
}

/* --- navigation within the chapters -------------------------------------- */

/** Wide screens: a rail in the page gutter, one tick per chapter, the
 *  project's name on hover. */
function WorkRail({
  items,
  active,
  shown,
  label,
}: {
  items: Project[];
  active: number;
  shown: boolean;
  label: string;
}) {
  return (
    <nav
      className={cx(styles.rail, shown && styles.railShown)}
      aria-label={label}
      {...(shown ? {} : { inert: '' })}
    >
      <ol>
        {items.map((it, i) => (
          <li key={it.slug}>
            <button
              type="button"
              className={i === active ? styles.railActive : ''}
              aria-current={i === active ? 'step' : undefined}
              onClick={() => scrollToChapter(i)}
            >
              <span className={styles.railName}>{it.short}</span>
              <span className={styles.railNum}>{it.index}</span>
              <span className={styles.railTick} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Narrow screens: a bar that sticks under the header while the chapters
 *  scroll past — which one this is, how many there are, and a dot per
 *  chapter to jump with. */
function ChapterBar({
  items,
  active,
  label,
  total,
}: {
  items: Project[];
  active: number;
  label: string;
  total: string;
}) {
  const current = items[active] ?? items[0];
  return (
    <nav className={styles.chapterBar} aria-label={label}>
      <div className={styles.chapterBarInner}>
        <span className={styles.cbIndex}>
          {current.index}
          <span> / {total}</span>
        </span>
        <span className={styles.cbName}>{current.short}</span>
        <ol className={styles.cbDots}>
          {items.map((it, i) => (
            <li key={it.slug}>
              <button
                type="button"
                aria-label={it.name}
                aria-current={i === active ? 'step' : undefined}
                className={i === active ? styles.cbDotOn : ''}
                onClick={() => scrollToChapter(i)}
              />
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

/* --- everything else, briefly --------------------------------------------- */

function MoreBuilds() {
  const { projects, featuredSlugs } = useContent();
  const copy = useCopy();
  const fmt = useFormat();
  const rest = projects.filter((p) => !featuredSlugs.includes(p.slug));

  return (
    <div className={cx('surface', styles.moreWrap)}>
      <div className="container">
        <div className={styles.moreHead}>
          <h3 className={styles.moreTitle}>{copy.work.moreTitle}</h3>
          <p className={styles.moreIntro}>{copy.work.moreIntro}</p>
        </div>
        <ul className={styles.moreList}>
          {rest.map((p) => (
            <li key={p.slug}>
              <Link to={`/work/${p.slug}`} className={styles.moreRow}>
                <span className={styles.moreIdx}>{p.index}</span>
                <span className={styles.moreName}>{p.name}</span>
                <span className={styles.moreKicker}>{p.kicker}</span>
                <span className={styles.moreCat}>
                  {p.category === 'production' ? copy.allProjects.filterProduction : copy.allProjects.filterAcademic}
                </span>
                <Icon name="arrow" size={16} className={styles.moreArrow} />
              </Link>
            </li>
          ))}
        </ul>
        <div className={styles.moreFoot}>
          <Button to="/work" variant="secondary" iconEnd="arrow">
            {fmt(copy.work.viewAllCount, { n: String(projects.length) })}
          </Button>
        </div>
      </div>
    </div>
  );
}
