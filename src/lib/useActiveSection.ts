import { useEffect, useState } from 'react';

/**
 * Scroll-spy over a list of element ids. The "current" section is the last
 * one, in document order, whose box crosses a band across the upper part of
 * the viewport — so the marker advances as the reader moves down rather than
 * when a heading finally reaches the very top.
 *
 * IntersectionObserver, not a scroll handler: Lenis fires a scroll event per
 * animation frame, and measuring boxes on each of those forces layout ~60
 * times a second for the whole session.
 */
export function useActiveSection(ids: string[], rootMargin = '-18% 0px -62% 0px'): string {
  const key = ids.join('|');
  const [active, setActive] = useState('');

  useEffect(() => {
    const list = key.split('|').filter(Boolean);
    const els = list
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!els.length) return;

    const onScreen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) onScreen.add(e.target.id);
          else onScreen.delete(e.target.id);
        }
        setActive(list.filter((id) => onScreen.has(id)).pop() ?? '');
      },
      { rootMargin },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [key, rootMargin]);

  return active;
}
