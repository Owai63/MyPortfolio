import { Suspense, lazy, useEffect, useLayoutEffect, useMemo } from 'react';
import { getDeviceProfile } from '../lib/quality';
import { useLiveScene } from '../lib/useLiveScene';
import { SceneFallback } from './SceneFallback';
import { resetSceneState, sceneState } from './sceneState';
import type { StageMode } from './bench/BenchCanvas';

// Lazy-load the whole 3D bundle so it never blocks first paint or ships to
// devices that fall back.
const BenchCanvas = lazy(() =>
  import('./bench/BenchCanvas').then((m) => ({ default: m.BenchCanvas })),
);

/**
 * Chooses the live workbench or the static fallback based on device capability
 * and motion preference (see useLiveScene — the same rule the page layout
 * uses to decide what its device windows show).
 *
 * `mode="inspect"` puts a single device on the case study's inspection stage,
 * `mode="range"` dresses the shooting-range lane, and the default shows the
 * whole bench.
 */
export function BenchStage({
  mode = 'bench',
  slug,
}: {
  mode?: StageMode;
  slug?: string;
}) {
  const live = useLiveScene();
  const profile = useMemo(() => getDeviceProfile(), []);

  // A route change swaps which page the scene is serving; clear the pose so
  // the new one never inherits the old page's camera station or explosion.
  useEffect(() => {
    resetSceneState(mode);
  }, [mode, slug]);

  /* Whether there is a scene to wait for. A layout effect, so it has run
     before the loader's own effect asks: with no live scene the page is ready
     the moment it paints, and with one it is ready when the canvas says so
     (see ReadySignal in BenchCanvas). Cleared on every mount because the
     canvas is rebuilt when the reader comes back from a case study. */
  useLayoutEffect(() => {
    sceneState.ready = !live;
    if (!live) window.dispatchEvent(new Event('bench:ready'));
  }, [live, mode, slug]);

  if (!live) return <SceneFallback />;

  return (
    <Suspense fallback={<SceneFallback />}>
      <BenchCanvas profile={profile} mode={mode} slug={slug} />
    </Suspense>
  );
}
