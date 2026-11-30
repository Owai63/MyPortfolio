import type { MouseEvent, ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { scrollToId } from '../../lib/scroll';

/**
 * A link to a section of the home page that works from every route.
 *
 * On the home page it scrolls (through Lenis, so the move is smooth and the
 * 3D camera follows it); anywhere else it navigates to "/#id" and the home
 * page scrolls on arrival. It is a real link either way, so it can be opened
 * in a new tab and is announced as one.
 */
export function SectionLink({
  id,
  children,
  className,
  onNavigate,
  ...rest
}: {
  id: string;
  children: ReactNode;
  className?: string;
  /** called after the click is handled — e.g. to close a menu */
  onNavigate?: () => void;
  'aria-current'?: 'location' | undefined;
  'aria-label'?: string;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onHome = pathname === '/';

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate?.();
    if (onHome) {
      // let a closing menu release the scroll lock first
      requestAnimationFrame(() => scrollToId(id));
      window.history.replaceState(null, '', id === 'top' ? window.location.pathname : `#${id}`);
    } else {
      navigate(id === 'top' ? '/' : `/#${id}`);
    }
  };

  return (
    <Link to={id === 'top' ? '/' : `/#${id}`} className={className} onClick={onClick} {...rest}>
      {children}
    </Link>
  );
}
