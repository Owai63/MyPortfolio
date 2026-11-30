/* ============================================================================
   useSceneDrag — take hold of the 3D scene through a hole in the page
   ----------------------------------------------------------------------------
   The canvas is fixed behind the content with pointer events off, which is
   what lets the page scroll over it. So the scene cannot be dragged directly;
   instead the DOM elements it shows THROUGH (the chapter windows on the home
   page, the inspection band on a case study) take the drag and write the
   result into the shared scene state, where the camera rig and the turntable
   read it on their next frame.

     orbit   swing the bench camera round its subject; springs home on release
     spin    turn the inspected device; a flick keeps turning and bleeds away

   Touch gets the horizontal axis only, and the element is `touch-action:
   pan-y`, so a vertical swipe still scrolls the page — a scene window that
   swallowed the scroll gesture on a phone would be a trap, not a feature.
   ========================================================================== */

import { useEffect, type RefObject } from 'react';
import { sceneState } from '../three/sceneState';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Pixels of travel before a press becomes a drag, so a click or a tap that
 *  wobbles is not mistaken for one. */
const SLOP = 5;

export function useSceneDrag(
  ref: RefObject<HTMLElement | null>,
  kind: 'orbit' | 'spin',
  onFirstDrag?: () => void,
  /** Re-attach when this changes — for a ref whose element is swapped out
   *  without the component remounting (one case study to the next). */
  rebind?: unknown,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let id = -1;
    let active = false;
    let touch = false;
    let x0 = 0;
    let y0 = 0;
    let lastX = 0;
    let lastT = 0;
    let yaw0 = 0;

    const release = () => {
      if (id === -1) return;
      try {
        el.releasePointerCapture(id);
      } catch {
        /* already released */
      }
      id = -1;
      if (!active) return;
      active = false;
      sceneState.dragging = false;
      el.removeAttribute('data-dragging');
      // the bench camera goes home; the turntable keeps whatever angle it has
      if (kind === 'orbit') sceneState.orbitYaw = 0;
      sceneState.orbitPitch = 0;
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (id !== -1) return;
      id = e.pointerId;
      touch = e.pointerType === 'touch';
      x0 = lastX = e.clientX;
      y0 = e.clientY;
      lastT = e.timeStamp;
      yaw0 = sceneState.orbitYaw;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;

      if (!active) {
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
        // a mostly-vertical touch is a scroll; leave it to the browser
        if (touch && Math.abs(dy) > Math.abs(dx)) {
          id = -1;
          return;
        }
        active = true;
        sceneState.dragging = true;
        sceneState.spinVel = 0;
        el.setAttribute('data-dragging', 'true');
        try {
          el.setPointerCapture(id);
        } catch {
          /* capture is a nicety, not a requirement */
        }
        onFirstDrag?.();
      }

      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);

      if (kind === 'orbit') {
        // dragging right pulls the scene round to the right, as if held
        sceneState.orbitYaw = clamp(yaw0 - (dx / w) * 1.5, -0.62, 0.62);
        if (!touch) sceneState.orbitPitch = clamp((dy / h) * 0.7, -0.1, 0.32);
      } else {
        const step = (e.clientX - lastX) * 0.0085;
        const dt = Math.max(1, e.timeStamp - lastT) / 1000;
        sceneState.turntable += step;
        sceneState.spinVel = clamp(step / dt, -7, 7);
        if (!touch) sceneState.orbitPitch = clamp((dy / h) * 0.5, -0.3, 0.3);
      }
      lastX = e.clientX;
      lastT = e.timeStamp;
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);

    return () => {
      release();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', release);
      el.removeEventListener('pointercancel', release);
      el.removeEventListener('lostpointercapture', release);
    };
  }, [ref, kind, onFirstDrag, rebind]);
}
