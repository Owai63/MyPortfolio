import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Loader } from '../components/Loader';
import { Nav } from '../components/Nav';
import { BenchStage } from '../three/BenchStage';
import { Hero } from '../components/sections/Hero';
import { Work } from '../components/sections/Work';
import { Experience } from '../components/sections/Experience';
import { Capabilities } from '../components/sections/Capabilities';
import { About } from '../components/sections/About';
import { Closing } from '../components/sections/Closing';
import { Contact } from '../components/sections/Contact';
import { Footer } from '../components/sections/Footer';
import { useLenis } from '../lib/useLenis';
import { useBenchScroll } from '../lib/useBenchScroll';
import { useLang } from '../i18n/useContent';
import { scrollToId } from '../lib/scroll';

/**
 * Homepage flow — five numbered chapters, each answering the next question a
 * reader has:
 *
 *   Hero (+ datasheet)   who, what, available?        — the bench, wide
 *   01 Work              what has been built           — the bench, chapter by chapter
 *                        + the MYMO2 schematic and the rest of the index
 *   02 Experience        where, in what role, since when
 *   03 Capabilities      what it adds up to, with links to the proof
 *   04 About             education, medals, credentials
 *      Closing           the philosophy, over the bench's last shot
 *   05 Contact           how to reach him, and for what
 */
export function Home() {
  useLenis(true);
  useBenchScroll(true);
  useHashScroll();
  useRemeasureOnLanguage();

  return (
    <>
      <Loader />
      <div className="grain" aria-hidden="true" />
      <Nav />
      <BenchStage />

      <main id="main" tabIndex={-1}>
        <Hero />
        <Work />
        <Experience />
        <Capabilities />
        <About />
        <Closing />
        <Contact />
      </main>

      <Footer />
    </>
  );
}

/** Arriving at "/#contact" from another page: wait for the layout to exist,
 *  then go there without a long animated scroll. */
function useHashScroll() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const t = window.setTimeout(() => {
      scrollToId(id, { immediate: true });
      ScrollTrigger.refresh();
    }, 120);
    return () => window.clearTimeout(t);
  }, [hash]);
}

/** Arabic copy is a different length and the page is mirrored, so every
 *  measured camera band is stale after a language switch. */
function useRemeasureOnLanguage() {
  const { lang } = useLang();
  useEffect(() => {
    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(raf);
  }, [lang]);
}
