import { Link } from 'react-router-dom';
import { useContent, useCopy } from '../../i18n/useContent';
import { Icon, type IconName } from '../ui/Icon';
import { Reveal } from '../ui/Reveal';
import { isLatin } from '../ui/TagList';
import styles from './FeaturedSystem.module.scss';

/**
 * Featured system: MYMO2, drawn as the system it is rather than as a picture.
 *
 * A block schematic of the parts its record describes — the tracker on its
 * EC200U/QuecOpen firmware, the BLE configurator that provisions it, the
 * backend it reports to, the FOTA path back down — with packets moving along
 * the links. Every box and label restates the MYMO2 case study; nothing here
 * is a component, protocol or service the record does not name. Laid out
 * left-to-right on a wide screen and top-to-bottom on a phone.
 */
export function FeaturedSystem() {
  const { getProject } = useContent();
  const copy = useCopy();
  const p = getProject('mymo2');
  if (!p) return null;

  const f = copy.featured;
  const s = f.schematic;
  const facts: [string, string][] = [
    [f.facts.platform, f.factValues.platform],
    [f.facts.updates, f.factValues.updates],
    [f.facts.cloud, f.factValues.cloud],
    [f.facts.config, f.factValues.config],
  ];

  return (
    <section className={`surface ${styles.featured}`} aria-labelledby="featured-title">
      <div className="container">
        <div className={styles.head}>
          <Reveal>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              {f.eyebrow}
              {p.org}
            </p>
            <h3 id="featured-title" className={styles.title}>
              {f.headline}
            </h3>
          </Reveal>
          <Reveal delay={80}>
            <p className={styles.lead}>{p.challenge}</p>
          </Reveal>
        </div>

        <figure className={styles.figure}>
          <div className={styles.flow}>
            <Node
              icon="phone"
              title={s.configTitle}
              sub={s.configSub}
              items={[s.provisioning, s.tuning, s.monitoring]}
            />

            <Wire kind="ble" label={s.bleLink} lanes={[{ label: '', dir: 'both' }]} />

            <div className={styles.center}>
              <div className={styles.gnss}>
                <Icon name="satellite" size={16} />
                <span className={styles.gnssLabel} data-latin>
                  {s.gnss}
                </span>
                <span className={styles.gnssLink}>{s.gpsFix}</span>
              </div>
              <Node
                icon="chip"
                title={s.trackerTitle}
                sub={f.factValues.platform}
                items={[s.gps, s.lte, s.power]}
                primary
              />
            </div>

            <Wire
              kind="lte"
              label={s.lteLink}
              lanes={[
                { label: s.telemetry, dir: 'out' },
                { label: f.factValues.updates, dir: 'in' },
              ]}
            />

            <Node
              icon="layers"
              title={s.backendTitle}
              items={[f.factValues.cloud, s.ingestion, s.gcp]}
            />
          </div>
          <figcaption className={styles.caption}>{s.caption}</figcaption>
        </figure>

        <div className={styles.foot}>
          <dl className={styles.facts}>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <RouterLink slug={p.slug} label={`${f.inside} ${p.name}`} />
        </div>
      </div>
    </section>
  );
}

function RouterLink({ slug, label }: { slug: string; label: string }) {
  return (
    <Link to={`/work/${slug}`} className={styles.link}>
      <span>{label}</span>
      <Icon name="arrow" size={16} />
    </Link>
  );
}

function Node({
  icon,
  title,
  sub,
  items,
  primary,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  items: string[];
  primary?: boolean;
}) {
  return (
    <div className={`${styles.node} ${primary ? styles.nodePrimary : ''}`}>
      <div className={styles.nodeHead}>
        <span className={styles.nodeIcon} aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
        <div>
          <p className={styles.nodeTitle}>{title}</p>
          {sub && <p className={styles.nodeSub}>{sub}</p>}
        </div>
      </div>
      <ul className={styles.nodeItems}>
        {items.map((it) => (
          <li key={it}>{it}</li>
        ))}
      </ul>
    </div>
  );
}

/** A link between two blocks: its protocol label, and one lane per direction
 *  of traffic with packets travelling along it. */
function Wire({
  kind,
  label,
  lanes,
}: {
  kind: 'ble' | 'lte';
  label: string;
  lanes: { label: string; dir: 'out' | 'in' | 'both' }[];
}) {
  return (
    <div className={`${styles.wire} ${styles[`wire-${kind}`]}`} aria-hidden="true">
      <span className={styles.wireLabel} data-latin={isLatin(label) || undefined}>
        {label}
      </span>
      <div className={styles.lanes}>
        {lanes.map((lane, i) => (
          <div key={i} className={`${styles.lane} ${styles[`lane-${lane.dir}`]}`}>
            <span className={styles.track} />
            <span className={styles.packet} style={{ ['--d' as string]: `${i * 0.9}s` }} />
            <span className={styles.packet} style={{ ['--d' as string]: `${i * 0.9 + 1.4}s` }} />
            {lane.label && <span className={styles.laneLabel}>{lane.label}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
