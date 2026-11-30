import { useMemo } from 'react';
import { getDeviceProfile } from './quality';
import { usePrefersReducedMotion } from './useMediaQuery';

/**
 * Whether the live 3D bench runs on this device. The single definition shared
 * by the stage itself and by everything laid out around it — when the scene
 * does not run, the device windows show each project's illustration instead
 * of a hole onto a still photograph of a room.
 *
 * No WebGL, the low tier, or reduced motion → static.
 */
export function useLiveScene(): boolean {
  const reduced = usePrefersReducedMotion();
  const profile = useMemo(() => getDeviceProfile(), []);
  return profile.webgl && profile.tier !== 'low' && !reduced;
}
