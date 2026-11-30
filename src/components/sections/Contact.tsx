import { useState } from 'react';
import { useContent, useCopy, useFormat, useLang, useUi } from '../../i18n/useContent';
import { downloadCv } from '../../lib/cv/downloadCv';
import { openChat, useChatState } from '../../lib/overlays';
import { useRiyadhTime } from '../../lib/useLocalTime';
import { toast } from '../../lib/toast';
import { SectionHeading } from '../ui/SectionHeading';
import { Reveal } from '../ui/Reveal';
import { Button } from '../ui/Button';
import { Icon, type IconName } from '../ui/Icon';
import { Led } from '../ui/Led';
import styles from './Contact.module.scss';

/**
 * Contact — and the roles that are worth contacting about, in one place,
 * because they are one decision for the reader.
 */
export function Contact() {
  const { profile, contactLine, openTo } = useContent();
  const copy = useCopy();
  const ui = useUi();
  const fmt = useFormat();
  const { lang } = useLang();
  const chat = useChatState();
  const time = useRiyadhTime();
  const [copied, setCopied] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      toast(ui.emailCopied);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  };

  const channels: { icon: IconName; k: string; v: string; href: string; external?: boolean }[] = [
    { icon: 'mail', k: copy.contact.email, v: profile.email, href: `mailto:${profile.email}` },
    { icon: 'phone', k: copy.contact.phone, v: profile.phone, href: profile.phoneHref },
    { icon: 'linkedin', k: copy.contact.linkedin, v: profile.linkedin.handle, href: profile.linkedin.url, external: true },
    { icon: 'github', k: copy.contact.github, v: profile.github.handle, href: profile.github.url, external: true },
  ];

  return (
    <section id="contact" className={`surface section ${styles.contact}`} aria-labelledby="contact-title">
      <div className="container">
        <SectionHeading
          id="contact-title"
          index="05"
          eyebrow={copy.contact.eyebrow}
          title={contactLine}
          size="lg"
        />

        <div className={styles.grid}>
          <Reveal className={styles.primary}>
            <div className={styles.emailRow}>
              <a href={`mailto:${profile.email}`} className={styles.email}>
                {profile.email}
              </a>
              <button
                type="button"
                className={`${styles.copy} ${copied ? styles.copied : ''}`}
                onClick={copyEmail}
                aria-label={ui.actionCopyEmail}
              >
                <Icon name={copied ? 'check' : 'copy'} size={16} />
                <span>{copied ? copy.contact.copied : copy.contact.copy}</span>
              </button>
            </div>

            <ul className={styles.status}>
              <li>
                <Led tone="live" />
                {profile.availability}
              </li>
              <li>
                <Icon name="pin" size={15} />
                {profile.location}
              </li>
              <li>
                <Icon name="clock" size={15} />
                <time>{fmt(copy.contact.localTime, { time })}</time>
              </li>
            </ul>

            <div className={styles.actions}>
              <Button icon="download" onClick={() => downloadCv(lang)}>
                {ui.downloadCv}
              </Button>
              {chat === 'up' && (
                <Button variant="secondary" icon="spark" onClick={openChat}>
                  {copy.contact.ask}
                </Button>
              )}
            </div>
          </Reveal>

          <Reveal className={styles.side} delay={100}>
            <h3 className={styles.blockLabel}>{copy.contact.direct}</h3>
            <ul className={styles.channels}>
              {channels.map((c) => (
                <li key={c.k}>
                  <a
                    href={c.href}
                    className={styles.channel}
                    {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    <span className={styles.channelIcon} aria-hidden="true">
                      <Icon name={c.icon} size={17} />
                    </span>
                    <span className={styles.channelK}>{c.k}</span>
                    <span className={styles.channelV} data-latin>
                      {c.v}
                    </span>
                    <Icon name={c.external ? 'arrowUpRight' : 'arrow'} size={15} className={styles.channelArrow} />
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <div className={styles.openTo}>
          <h3 className={styles.blockLabel}>{copy.contact.openTo}</h3>
          <ol className={styles.roles}>
            {openTo.primary.map((o, i) => (
              <Reveal as="li" key={o.title} className={styles.roleItem} delay={i * 80}>
                <span className={styles.roleNum}>0{i + 1}</span>
                <h4 className={styles.roleTitle}>{o.title}</h4>
                <p className={styles.roleLine}>{o.line}</p>
              </Reveal>
            ))}
          </ol>
          <p className={styles.also}>
            <span>{copy.opportunities.also}</span>
            {openTo.secondary}
          </p>
        </div>
      </div>
    </section>
  );
}
