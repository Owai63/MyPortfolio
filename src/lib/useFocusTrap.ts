import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keep Tab inside `ref` while `active`, and hand focus back to whatever had it
 * before when the trap releases. Used by the menu sheet, the command palette
 * and the full-screen assistant on phones — the three places where the page
 * underneath is covered and must not be reachable by keyboard.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, initial?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    const before = document.activeElement as HTMLElement | null;

    const focusables = () =>
      Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );

    const focusStart = window.setTimeout(() => {
      const target = initial?.current ?? focusables()[0];
      target?.focus({ preventScroll: true });
    }, 30);

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const head = items[0];
      const tail = items[items.length - 1];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    root.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(focusStart);
      root.removeEventListener('keydown', onKey);
      // only restore if focus is still inside the thing that just closed
      if (before && (root.contains(document.activeElement) || document.activeElement === document.body)) {
        before.focus?.({ preventScroll: true });
      }
    };
  }, [ref, active, initial]);
}
