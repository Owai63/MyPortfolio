import { useMemo, useState } from 'react';
import { useContent, useCopy, useUi, useFormat } from '../../i18n/useContent';
import { baseDict } from '../../i18n/dictionary';
import type { Role } from '../../data/content';
import { monthNow, parsePeriod, type Span } from '../../lib/periods';
import { scrollToId } from '../../lib/scroll';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { SectionHeading } from '../ui/SectionHeading';
import { Reveal } from '../ui/Reveal';
import { TagList } from '../ui/TagList';
import { Icon } from '../ui/Icon';
import styles from './Experience.module.scss';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

interface Entry {
  role: Role; // localized
  en: Role; // English record — dates are parsed from this one
  span: Span;
  additional: boolean;
  anchor: string;
}

function entries(localized: Role[], english: Role[], additional: boolean): Entry[] {
  return localized
    .map((role, i) => {
      const span = parsePeriod(english[i]?.period ?? '');
      return span ? { role, en: english[i], span, additional, anchor: `role-${additional ? 'a' : 'c'}${i}` } : null;
    })
    .filter((e): e is Entry => e !== null);
}

const byStartDesc = (a: Entry, b: Entry) => b.span.start - a.span.start;

/**
 * Experience, newest first. Roles held at the same company over the same
 * period (Palmlabs: embedded engineer and systems administrator) are one
 * entry with two roles, because that is what they were.
 *
 * The career-span chart above the list answers "how long, where, and with
 * what overlap" at a glance; each bar is a link to the role it represents,
 * and the list itself is the chart's table view.
 */
export function Experience() {
  const { experience, additionalExperience } = useContent();
  const copy = useCopy();
  const compact = useMediaQuery('(max-width: 899.98px)');

  const core = useMemo(
    () => entries(experience, baseDict.experience, false).sort(byStartDesc),
    [experience],
  );
  const extra = useMemo(
    () => entries(additionalExperience, baseDict.additionalExperience, true).sort(byStartDesc),
    [additionalExperience],
  );
  const groups = useMemo(() => {
    const out: { key: string; head: Entry; roles: Entry[] }[] = [];
    for (const e of core) {
      const key = `${e.en.company}|${e.en.period}`;
      const last = out[out.length - 1];
      if (last && last.key === key) last.roles.push(e);
      else out.push({ key, head: e, roles: [e] });
    }
    return out;
  }, [core]);

  return (
    <section id="experience" className="surface section" aria-labelledby="exp-title">
      <div className="container">
        <SectionHeading
          id="exp-title"
          index="02"
          eyebrow={copy.experience.eyebrow}
          title={copy.experience.title}
        />

        <Reveal>
          <CareerChart rows={[...core, ...extra].sort(byStartDesc)} />
        </Reveal>

        <ol className={styles.groups}>
          {groups.map((g, gi) => (
            <Reveal as="li" key={g.key} className={styles.group}>
              <div className={styles.when}>
                <span className={styles.period}>{g.head.role.period}</span>
                <span className={styles.loc}>
                  <Icon name="pin" size={13} />
                  {g.head.role.location}
                </span>
              </div>
              <div className={styles.body}>
                <h3 className={styles.company}>{g.head.role.company}</h3>
                {g.roles.map((r) => (
                  <RoleBlock
                    key={r.anchor}
                    entry={r}
                    compact={compact}
                    many={g.roles.length > 1}
                    // on a phone the current employer keeps two bullets,
                    // earlier roles lead with one
                    limit={gi === 0 ? 2 : 1}
                  />
                ))}
              </div>
            </Reveal>
          ))}
        </ol>

        <Reveal className={styles.additional}>
          <h3 className={styles.addTitle}>{copy.experience.additional}</h3>
          <ul className={styles.addList}>
            {extra.map((e) => (
              <li key={e.anchor} id={e.anchor} tabIndex={-1} className={styles.addItem}>
                <div className={styles.addHead}>
                  <span className={styles.addRole}>{e.role.role}</span>
                  <span className={styles.addPeriod}>{e.role.period}</span>
                </div>
                <div className={styles.addCompany}>
                  {e.role.company} · {e.role.location}
                </div>
                <p className={styles.addDesc}>{e.role.bullets[0]}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

function RoleBlock({
  entry,
  compact,
  many,
  limit,
}: {
  entry: Entry;
  compact: boolean;
  many: boolean;
  limit: number;
}) {
  const copy = useCopy();
  const ui = useUi();
  const fmt = useFormat();
  const [open, setOpen] = useState(false);
  const bullets = entry.role.bullets;
  const LIMIT = limit;
  const clipped = compact && !open && bullets.length > LIMIT;
  const listId = `${entry.anchor}-list`;

  return (
    <div id={entry.anchor} tabIndex={-1} className={cx(styles.role, many && styles.roleMany)}>
      <h4 className={styles.roleTitle}>{entry.role.role}</h4>
      <ul id={listId} className={styles.bullets}>
        {(clipped ? bullets.slice(0, LIMIT) : bullets).map((b, j) => (
          <li key={j}>{b}</li>
        ))}
      </ul>
      {compact && bullets.length > LIMIT && (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? copy.experience.showLess : fmt(copy.experience.showMore, { n: String(bullets.length - LIMIT) })}
          <Icon name="chevron" size={14} className={open ? styles.up : undefined} />
        </button>
      )}
      <TagList
        items={entry.role.tags}
        size="sm"
        max={compact ? 4 : undefined}
        label={fmt(ui.technologiesOf, { subject: entry.role.company })}
      />
    </div>
  );
}

/* --- the career-span chart ---------------------------------------------------
   Form: emphasis. Core roles in the accent, additional roles in the
   de-emphasis neutral (the pair is validated for the dark surface — see the
   --chart-* tokens in global.scss). Every bar is directly labelled with its
   role and company, a legend names the two tones, and a hover/focus tooltip
   gives the exact period, so colour never carries identity alone. */

function CareerChart({ rows }: { rows: Entry[] }) {
  const copy = useCopy();
  if (!rows.length) return null;

  const now = monthNow() + 1;
  const first = Math.min(...rows.map((r) => r.span.start));
  const last = Math.max(now, ...rows.map((r) => r.span.end));
  const startYear = Math.floor(first / 12);
  const endYear = Math.ceil(last / 12);
  const from = startYear * 12;
  const span = endYear * 12 - from;
  const pct = (m: number) => ((m - from) / span) * 100;
  const years: number[] = [];
  for (let y = startYear; y <= endYear; y++) years.push(y);

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.chartHead}>
        <span className={styles.chartTitle}>{copy.experience.chartTitle}</span>
        <span className={styles.legend}>
          <span>
            <i className={styles.swCore} aria-hidden="true" />
            {copy.experience.chartCore}
          </span>
          <span>
            <i className={styles.swExtra} aria-hidden="true" />
            {copy.experience.chartAdditional}
          </span>
        </span>
      </figcaption>

      <div className={styles.plot}>
        <div className={styles.gridLayer} aria-hidden="true">
          {years.map((y) => (
            <span key={y} className={styles.gridLine} style={{ insetInlineStart: `${pct(y * 12)}%` }} />
          ))}
          <span className={styles.nowLine} style={{ insetInlineStart: `${pct(now)}%` }} />
        </div>

        <ol className={styles.rows}>
          {rows.map((r) => {
            const start = pct(r.span.start);
            const width = Math.max(0.9, pct(r.span.end) - start);
            return (
              <li key={r.anchor} className={styles.row}>
                <span className={styles.rowLabel}>
                  <span className={styles.rowRole}>{r.role.role}</span>
                  <span className={styles.rowCompany}>{r.role.company}</span>
                </span>
                <span className={styles.track}>
                  <a
                    href={`#${r.anchor}`}
                    className={cx(
                      styles.bar,
                      r.additional && styles.barExtra,
                      r.span.ongoing && styles.barOngoing,
                    )}
                    style={{ insetInlineStart: `${start}%`, width: `${width}%` }}
                    aria-label={`${r.role.role} — ${r.role.company} — ${r.role.period}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToId(r.anchor, { offset: 96 });
                    }}
                  >
                    <span className={cx(styles.tip, start > 50 && styles.tipEnd)} aria-hidden="true">
                      {r.role.period}
                    </span>
                  </a>
                </span>
              </li>
            );
          })}
        </ol>

        <div className={styles.axis} aria-hidden="true">
          {/* a year label that would sit on top of "Now" gives way to it */}
          {years
            .filter((y) => Math.abs(pct(y * 12) - pct(now)) > 7)
            .map((y) => (
              <span key={y} style={{ insetInlineStart: `${pct(y * 12)}%` }}>
                {y}
              </span>
            ))}
          <span className={styles.nowLabel} style={{ insetInlineStart: `${pct(now)}%` }}>
            {copy.experience.now}
          </span>
        </div>
      </div>
    </figure>
  );
}
