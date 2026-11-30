import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import styles from './ui.module.scss';

/** Renders the confirmations fired with `toast()` (see lib/toast.ts). One at a
 *  time, polite to screen readers, gone after two and a half seconds. */
export function Toaster() {
  const [message, setMessage] = useState<string | null>(null);
  const [key, setKey] = useState(0);

  useEffect(() => {
    let timer = 0;
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (!detail) return;
      setMessage(detail);
      setKey((k) => k + 1);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(null), 2600);
    };
    window.addEventListener('app:toast', onToast);
    return () => {
      window.removeEventListener('app:toast', onToast);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className={styles.toaster} role="status" aria-live="polite">
      {message && (
        <div key={key} className={styles.toast}>
          <Icon name="check" size={16} />
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
