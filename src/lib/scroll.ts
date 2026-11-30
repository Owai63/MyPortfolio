/* ============================================================================
   scroll — move the page to a section, the same way on every route
   ----------------------------------------------------------------------------
   Lenis owns the scroll position while it is running, so a native
   scrollIntoView would fight it; this goes through Lenis when it exists and
   falls back to the browser otherwise (reduced motion, touch-only pages).
   ========================================================================== */

import { getLenis } from './useLenis';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Header height in px, read from the live CSS variable. */
export function headerHeight(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--header-h');
  return parseFloat(v) || 60;
}

export function scrollToY(y: number, opts: { immediate?: boolean } = {}) {
  const immediate = opts.immediate || reduced();
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(y, { immediate, duration: 1.15 });
  else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' });
}

/**
 * Scroll to the element with `id`. Sections carry their own top padding, so
 * only a small allowance is left for the fixed header. Focus follows the
 * scroll (without a second jump) so keyboard and screen-reader users land
 * where the eye does.
 */
export function scrollToId(id: string, opts: { immediate?: boolean; offset?: number } = {}) {
  const el = document.getElementById(id);
  if (!el) return false;
  const offset = opts.offset ?? (id === 'top' ? 0 : Math.min(headerHeight(), 24));
  const y = id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY - offset;
  scrollToY(Math.max(0, y), opts);

  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  return true;
}
