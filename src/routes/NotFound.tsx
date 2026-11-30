import { useUi, useCopy } from '../i18n/useContent';
import { Nav } from '../components/Nav';
import { Footer } from '../components/sections/Footer';
import { Button } from '../components/ui/Button';

export function NotFound() {
  const ui = useUi();
  const copy = useCopy();
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <Nav />
      <main
        id="main"
        tabIndex={-1}
        className="container"
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'flex-start',
          gap: '1.25rem',
          paddingBlock: 'calc(var(--header-h) + 4rem) 4rem',
        }}
      >
        <p className="label" style={{ color: 'var(--cyan)' }}>
          {ui.notFoundKicker}
        </p>
        <h1 className="display" style={{ fontSize: 'clamp(2rem, 1.2rem + 3.5vw, 4.2rem)', maxWidth: '16ch' }}>
          {ui.notFoundTitle}
        </h1>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '0.75rem' }}>
          <Button to="/" iconEnd="arrow">
            {ui.backHome.replace(/^[←→]\s*/, '')}
          </Button>
          <Button to="/work" variant="secondary">
            {copy.work.viewAll}
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
