import { useUi } from '../i18n/useContent';

/** Shown for the moment a lazily-loaded route takes to arrive. */
export function RouteFallback() {
  const ui = useUi();
  return (
    <div
      role="status"
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'var(--bg)',
        color: 'var(--text-mute)',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.7rem',
        fontStretch: '87.5%',
        letterSpacing: 'calc(0.2em * var(--track-k))',
        textTransform: 'uppercase',
      }}
    >
      {ui.loading}
    </div>
  );
}
