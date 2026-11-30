import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import styles from './ui.module.scss';

interface Props {
  children: ReactNode;
  /** primary: the one thing to do here · secondary: outlined · ghost: text */
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'md' | 'sm';
  icon?: IconName;
  iconEnd?: IconName;
  /** a router route ("/work") */
  to?: string;
  /** a plain href: mailto:, tel:, an external URL, or an in-page hash */
  href?: string;
  external?: boolean;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  className?: string;
  ariaLabel?: string;
  /** stretch to the width of the container (phones) */
  block?: boolean;
}

/**
 * The site's one button. Renders a router <Link>, an <a>, or a real <button>
 * depending on what it does — navigation is a link, an action (generating
 * the CV, opening the assistant) is a button — so assistive technology and
 * middle-click both behave the way they should.
 */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconEnd,
  to,
  href,
  external,
  onClick,
  className,
  ariaLabel,
  block,
}: Props) {
  const cls = [
    styles.btn,
    styles[`btn-${variant}`],
    size === 'sm' ? styles.btnSm : '',
    block ? styles.btnBlock : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} className={styles.btnIcon} />}
      <span className={styles.btnLabel}>{children}</span>
      {iconEnd && (
        <Icon name={iconEnd} size={size === 'sm' ? 15 : 17} className={styles.btnIconEnd} />
      )}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={cls} onClick={onClick} aria-label={ariaLabel}>
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a
        href={href}
        className={cls}
        onClick={onClick}
        aria-label={ariaLabel}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {inner}
      </a>
    );
  }
  return (
    <button type="button" className={cls} onClick={onClick} aria-label={ariaLabel}>
      {inner}
    </button>
  );
}
