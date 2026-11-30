import { useContent, useCopy } from '../../i18n/useContent';
import { SectionHeading } from '../ui/SectionHeading';
import { Reveal } from '../ui/Reveal';
import { Icon } from '../ui/Icon';
import { isLatin } from '../ui/TagList';
import styles from './About.module.scss';

/**
 * Education, recognition and credentials — one section, since they are the
 * same kind of evidence to a reader. The CGPA is drawn as a meter (one ratio
 * against its limit) because "3.59 of 4.00" is read faster as a bar than as
 * two numbers.
 */
export function About() {
  const { education, awards, certifications } = useContent();
  const copy = useCopy();
  const ratio = Math.min(1, Number(education.cgpa) / Number(education.cgpaScale)) || 0;

  return (
    <section id="about" className="surface section" aria-labelledby="about-title">
      <div className="container">
        <SectionHeading
          id="about-title"
          index="04"
          eyebrow={copy.recognition.eyebrow}
          title={copy.recognition.title}
        />

        <div className={styles.top}>
          <Reveal as="article" className={styles.edu}>
            <span className={styles.tag}>
              <Icon name="cap" size={16} />
              {copy.recognition.education}
            </span>
            <h3 className={styles.degree}>
              {education.degree} {copy.recognition.degreeConnector} {education.field}
            </h3>
            <p className={styles.uni}>
              {education.university} · {education.years}
            </p>

            <div className={styles.gpa}>
              <div className={styles.gpaFigure}>
                <span className={styles.gpaNum}>{education.cgpa}</span>
                <span className={styles.gpaScale}>
                  {copy.recognition.cgpa} {education.cgpaScale}
                </span>
              </div>
              <div
                className={styles.meter}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={Number(education.cgpaScale)}
                aria-valuenow={Number(education.cgpa)}
                aria-label={`${copy.recognition.cgpa} ${education.cgpaScale}`}
              >
                <span style={{ width: `${(ratio * 100).toFixed(1)}%` }} />
              </div>
            </div>
          </Reveal>

          <div className={styles.awards}>
            <h3 className={styles.blockLabel}>{copy.recognition.awardsLabel}</h3>
            {awards.map((a, i) => (
              <Reveal as="article" key={a.rank} className={styles.medal} delay={i * 90}>
                <span className={`${styles.disc} ${i === 0 ? styles.gold : styles.silver}`} aria-hidden="true">
                  <Icon name="medal" size={22} />
                </span>
                <div>
                  <p className={styles.rank}>{a.rank}</p>
                  <p className={styles.detail}>{a.detail}</p>
                  <p className={styles.issuer}>{a.issuer}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        <div className={styles.certs}>
          <h3 className={styles.blockLabel}>{copy.recognition.certsLabel}</h3>
          <ul className={styles.certList}>
            {certifications.map((c, i) => (
              <Reveal as="li" key={c.title} delay={i * 50}>
                <a className={styles.cert} href={c.url} target="_blank" rel="noopener noreferrer">
                  <span className={styles.certIcon} aria-hidden="true">
                    <Icon name="shield" size={18} />
                  </span>
                  <span className={styles.certMain}>
                    <span className={styles.certTitle}>{c.title}</span>
                    <span className={styles.certMeta}>
                      {c.issuer} · {c.year}
                    </span>
                    <span className={styles.certSkills}>
                      {c.skills.map((s) => (
                        <span key={s} data-latin={isLatin(s) || undefined}>
                          {s}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className={styles.verify}>
                    {copy.credentials.verify}
                    <Icon name="arrowUpRight" size={14} />
                  </span>
                </a>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
