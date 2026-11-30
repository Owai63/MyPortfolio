import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useContent, useCopy, useUi } from '../i18n/useContent';
import { ProjectVisual } from '../components/visuals/ProjectVisual';
import { Nav } from '../components/Nav';
import { Footer } from '../components/sections/Footer';
import { TagList } from '../components/ui/TagList';
import { Icon } from '../components/ui/Icon';
import { Led } from '../components/ui/Led';
import { SectionLink } from '../components/ui/SectionLink';
import { BenchStage } from '../three/BenchStage';
import { deviceFor } from '../three/bench/devices/registry';
import { ILLUSTRATIVE_SCENES } from '../data/projectVisuals';
import { useLenis } from '../lib/useLenis';
import { useInspectScroll, useRangeScroll } from '../lib/useBenchScroll';
import { useSceneDrag } from '../lib/useSceneDrag';
import { useLiveScene } from '../lib/useLiveScene';
import { useActiveSection } from '../lib/useActiveSection';
import { statusTone } from '../lib/status';
import { scrollToId } from '../lib/scroll';
import { NotFound } from './NotFound';
import styles from './CaseStudy.module.scss';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');
const pad = (n: number) => String(n).padStart(2, '0');

/** The scrubbed band the exploded view is driven by. */
const INSPECT_BAND = 'inspect-band';
/** The scrubbed band the range sequence is driven by. */
const RANGE_BAND = 'range-band';
/** The one project whose case study is a place rather than an object. */
const RANGE_SLUG = 'shooting-range';

type Stage = 'inspect' | 'range' | 'visual';

export function CaseStudy() {
  const { getProject, profile, projects } = useContent();
  const copy = useCopy();
  const ui = useUi();
  const { slug = '' } = useParams();
  const project = getProject(slug);

  /* Projects with a modelled device get the live inspection stage — when the
     live scene runs on this device. Otherwise they show their illustration
     like every other project, rather than a hole onto nothing. */
  const device = deviceFor(slug);
  const live = useLiveScene();
  const stage: Stage = device && live ? (slug === RANGE_SLUG ? 'range' : 'inspect') : 'visual';

  const [beat, setBeat] = useState(0);
  const onBeat = useCallback((i: number) => setBeat(i), []);

  /* The inspection band is also the handle on the device: drag across it to
     turn the object by hand (see useSceneDrag). */
  const bandRef = useRef<HTMLDivElement>(null);
  useSceneDrag(bandRef, 'spin', undefined, `${slug}-${stage}`);

  useLenis(true);
  useInspectScroll(stage === 'inspect', INSPECT_BAND);
  useRangeScroll(stage === 'range', RANGE_BAND, onBeat);

  useEffect(() => {
    if (project) document.title = `${project.name} — ${profile.displayName}`;
    return () => {
      document.title = `${profile.displayName} — ${profile.title}`;
    };
  }, [project, profile]);

  const toc = project
    ? [
        { id: 'cs-brief', label: copy.caseStudy.brief },
        ...project.sections.map((s, i) => ({ id: `cs-${i}`, label: s.heading })),
        ...(project.tech.length ? [{ id: 'cs-stack', label: copy.caseStudy.techStack }] : []),
      ]
    : [];
  const activeToc = useActiveSection(
    toc.map((t) => t.id),
    '-15% 0px -70% 0px',
  );

  if (!project) return <NotFound />;

  const at = projects.findIndex((p) => p.slug === project.slug);
  const prev = projects[(at - 1 + projects.length) % projects.length];
  const next = projects[(at + 1) % projects.length];
  const category =
    project.category === 'production' ? copy.work.catProduction : copy.work.catAcademic;

  return (
    <div className={cx(styles.page, stage !== 'visual' && styles.hasStage)}>
      {stage !== 'visual' && <BenchStage mode={stage} slug={project.slug} />}
      <Nav />

      <main id="main" tabIndex={-1}>
        <header className={styles.hero}>
          <div className={cx('container', styles.heroInner)}>
            <nav aria-label={ui.breadcrumb} className={styles.crumbs}>
              <ol>
                <li>
                  <SectionLink id="work">{copy.work.eyebrow}</SectionLink>
                </li>
                <li>
                  <Link to="/work">{copy.allProjects.eyebrow}</Link>
                </li>
                <li aria-current="page">{project.index}</li>
              </ol>
            </nav>

            <p className={styles.kicker}>
              <span className={styles.idx}>{project.index}</span>
              {project.kicker}
            </p>
            <h1 className={styles.title}>{project.name}</h1>
            <p className={styles.summary}>{project.summary}</p>

            <dl className={styles.meta}>
              <div>
                <dt>{copy.caseStudy.role}</dt>
                <dd>{project.role}</dd>
              </div>
              <div>
                <dt>{copy.caseStudy.context}</dt>
                <dd>{project.org}</dd>
              </div>
              <div>
                <dt>{copy.caseStudy.status}</dt>
                <dd className={styles.statusDd}>
                  <Led tone={statusTone(project.slug)} />
                  {project.status}
                </dd>
              </div>
              <div>
                <dt>{copy.caseStudy.category}</dt>
                <dd>{category}</dd>
              </div>
            </dl>
          </div>
        </header>

        {stage === 'range' && (
          /* The range sequence. A very tall hole in the page: the lane is
             rendered on the fixed canvas behind it, and scrolling this band
             drives the camera, the target and the case. Every caption is in
             the DOM in order — only one is visible at a time, but a reader who
             cannot see the scene still gets the whole sequence as prose. */
          <div id={RANGE_BAND} className={styles.rangeBand} data-scene-window>
            <div className={styles.rangeSticky}>
              <div className={styles.rangeCaptions}>
                {copy.rangeSequence.beats.map((b, i) => (
                  <figure
                    key={b.title}
                    className={styles.rangeCaption}
                    data-active={i === beat ? 'true' : undefined}
                  >
                    <figcaption className={styles.rangeStep}>
                      {pad(i + 1)}
                      <span aria-hidden="true"> / {pad(copy.rangeSequence.beats.length)}</span>
                    </figcaption>
                    <h2 className={styles.rangeTitle}>{b.title}</h2>
                    <p className={styles.rangeBody}>{b.body}</p>
                  </figure>
                ))}
              </div>
              <div className={styles.rangeTrack} aria-hidden="true">
                {copy.rangeSequence.beats.map((b, i) => (
                  <span key={b.title} data-on={i <= beat ? 'true' : undefined} />
                ))}
              </div>
              <span className={styles.hint} aria-hidden="true">
                {copy.rangeSequence.hint}
              </span>
            </div>
          </div>
        )}

        {stage === 'inspect' && (
          /* A hole in the page. The device renders on the fixed canvas behind
             everything; scrolling this band scrubs it apart. Deliberately tall
             — the separation needs room to read as a movement, not a jump. */
          <div ref={bandRef} id={INSPECT_BAND} className={styles.inspectBand} data-scene-window aria-hidden="true">
            <div className={styles.inspectSticky}>
              <span className={styles.marks} />
              {ILLUSTRATIVE_SCENES.has(project.slug) && (
                <span className={styles.sceneTag}>{copy.work.liveIllustrative}</span>
              )}
              <span className={styles.hint}>
                <Icon name="drag" size={16} />
                {copy.caseStudy.dragHint} · {copy.caseStudy.explodeHint}
              </span>
            </div>
          </div>
        )}

        {stage === 'visual' && (
          <div className="container">
            <figure className={cx(styles.visual, styles[`accent-${project.accent}`])}>
              <ProjectVisual slug={project.slug} />
              <figcaption className={styles.visualTag}>
                {project.heroConceptual ? copy.caseStudy.conceptualViz : copy.caseStudy.illustrative}
              </figcaption>
            </figure>
          </div>
        )}

        {/* Everything below the stage is reading matter, on an opaque ground. */}
        <div className={styles.reading}>
          <div className={cx('container', styles.layout)}>
            <aside className={styles.aside}>
              <div className={styles.asideSticky}>
                <Contents items={toc} active={activeToc} label={copy.caseStudy.contents} />
                <div className={styles.asideCard}>
                  <p className={styles.asideLabel}>{copy.caseStudy.techStack}</p>
                  <TagList items={project.tech} size="sm" label={copy.caseStudy.techStack} />
                </div>
                <Link to="/#contact" className={styles.asideCta}>
                  {copy.caseStudy.discuss}
                </Link>
              </div>
            </aside>

            <article className={styles.article}>
              <section id="cs-brief" className={styles.brief}>
                <div>
                  <h2 className={styles.briefLabel}>{copy.caseStudy.challenge}</h2>
                  <p>{project.challenge}</p>
                </div>
                <div>
                  <h2 className={styles.briefLabel}>{copy.caseStudy.ownership}</h2>
                  <p>{project.ownership}</p>
                </div>
              </section>

              {/* Without the live lane, the range sequence is still the
                  clearest account of how the system works — as a list. */}
              {project.slug === RANGE_SLUG && stage !== 'range' && (
                <section className={styles.block}>
                  <h2 className={styles.blockTitle}>{copy.caseStudy.sequence}</h2>
                  <ol className={styles.steps}>
                    {copy.rangeSequence.beats.map((b, i) => (
                      <li key={b.title}>
                        <span className={styles.stepNum}>{pad(i + 1)}</span>
                        <div>
                          <h3>{b.title}</h3>
                          <p>{b.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {project.sections.map((s, i) => (
                <section
                  key={s.heading}
                  id={`cs-${i}`}
                  className={cx(styles.block, s.conceptual && styles.conceptual)}
                >
                  <div className={styles.blockHead}>
                    <span className={styles.blockNum}>{pad(i + 1)}</span>
                    <h2 className={styles.blockTitle}>{s.heading}</h2>
                    {s.conceptual && <span className={styles.conceptTag}>{copy.caseStudy.conceptual}</span>}
                  </div>
                  {s.body && <p className={styles.blockBody}>{s.body}</p>}
                  {s.bullets && (
                    <ul className={styles.blockList}>
                      {s.bullets.map((b, j) => (
                        <li key={j}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {s.table && (
                    <div className={styles.tableWrap} tabIndex={0} role="region" aria-label={s.heading}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            {s.table.headers.map((h) => (
                              <th key={h} scope="col">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {s.table.rows.map((row, r) => (
                            <tr key={r}>
                              {row.map((cell, c) => (
                                <td key={`${r}-${c}`}>{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {s.note && <p className={styles.blockNote}>{s.note}</p>}
                </section>
              ))}

              {project.tech.length > 0 && (
                <section id="cs-stack" className={styles.block}>
                  <div className={styles.blockHead}>
                    <span className={styles.blockNum}>{pad(project.sections.length + 1)}</span>
                    <h2 className={styles.blockTitle}>{copy.caseStudy.techStack}</h2>
                  </div>
                  <TagList items={project.tech} label={copy.caseStudy.techStack} />
                </section>
              )}

              <p className={styles.note}>
                <Icon name="shield" size={16} />
                <span>
                  {project.needsSourceContent ? copy.caseStudy.disclaimerNeeds : copy.caseStudy.disclaimerNormal}
                </span>
              </p>
            </article>
          </div>

          <nav className={cx('container', styles.pager)} aria-label={copy.caseStudy.moreProjects}>
            <Link to={`/work/${prev.slug}`} className={styles.pagerLink} rel="prev">
              <span className={styles.pagerDir}>
                <span className={styles.back}>
                  <Icon name="arrow" size={15} />
                </span>
                {copy.caseStudy.previous}
              </span>
              <span className={styles.pagerName}>{prev.name}</span>
              <span className={styles.pagerKicker}>{prev.kicker}</span>
            </Link>
            <Link to={`/work/${next.slug}`} className={cx(styles.pagerLink, styles.pagerNext)} rel="next">
              <span className={styles.pagerDir}>
                {copy.caseStudy.next}
                <Icon name="arrow" size={15} />
              </span>
              <span className={styles.pagerName}>{next.name}</span>
              <span className={styles.pagerKicker}>{next.kicker}</span>
            </Link>
          </nav>
        </div>
      </main>
      <Footer />
    </div>
  );
}

/** Contents: a rail with scroll-spy on wide screens, a disclosure on phones. */
function Contents({
  items,
  active,
  label,
}: {
  items: { id: string; label: string }[];
  active: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <nav className={styles.toc} aria-label={label}>
      <button
        type="button"
        className={styles.tocToggle}
        aria-expanded={open}
        aria-controls="toc-list"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="list" size={16} />
        <span>{label}</span>
        <span className={styles.tocCount}>{items.length}</span>
        <Icon name="chevron" size={16} className={open ? styles.tocChevOpen : styles.tocChev} />
      </button>
      <p className={styles.tocLabel}>{label}</p>
      <ol id="toc-list" className={cx(styles.tocList, open && styles.tocListOpen)}>
        {items.map((t, i) => (
          <li key={t.id}>
            <a
              href={`#${t.id}`}
              className={active === t.id ? styles.tocActive : undefined}
              aria-current={active === t.id ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault();
                setOpen(false);
                scrollToId(t.id, { offset: 96 });
              }}
            >
              <span className={styles.tocNum}>{pad(i + 1)}</span>
              <span>{t.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
