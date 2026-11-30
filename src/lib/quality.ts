/** Device performance tiering + WebGL capability detection.
 *  Drives adaptive quality for the 3D scene and the no-WebGL fallback.
 *
 *  The profile is a STARTING POINT, not a verdict. Everything that can be
 *  known before a frame is drawn (core count, memory, pointer type) is a weak
 *  proxy for GPU throughput, so the canvas measures real frame times and walks
 *  down a ladder from here: resolution first, then the heavy post passes, then
 *  the shadow pass. See BenchCanvas. */

export type QualityTier = 'high' | 'medium' | 'low';

/** `full`  depth of field, bloom, chromatic aberration, vignette
 *  `lite`  bloom and vignette only — the two passes that make LEDs and screens
 *          read as light, without the seven-pass depth-of-field chain
 *  `none`  the renderer's own tone mapping, nothing else */
export type PostLevel = 'full' | 'lite' | 'none';

export interface DeviceProfile {
  tier: QualityTier;
  webgl: boolean;
  /** [floor, ceiling] for the adaptive device pixel ratio. */
  dpr: [number, number];
  post: PostLevel;
  /** kept for callers that only need to know whether a composer is mounted. */
  postprocessing: boolean;
  /** MSAA samples on the composer's input buffer (0 when there is none). */
  msaa: number;
  /** context-level antialiasing, used only when no composer is mounted. */
  antialias: boolean;
  shadows: boolean;
  /** geometry and dressing level for the props. */
  detail: 'high' | 'low';
  /** touch-first device. */
  mobile: boolean;
}

let cached: DeviceProfile | null = null;

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/** iPhone, iPod, and iPad (which reports itself as a Mac with a touch screen). */
function isIOS(): boolean {
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * The highest pixel ratio whose framebuffer stays inside `budget` pixels.
 *
 * Fragment cost is what this scene is bound by, and it scales with the number
 * of pixels shaded — not with the pixel ratio as such. A fixed ratio cap is
 * therefore generous on a small laptop panel and punishing on a 4K monitor.
 * A pixel budget gives every screen about the same amount of work, which is
 * what lets the post chain run on large and high-density displays instead of
 * being switched off for them.
 */
function dprForBudget(budget: number, cap: number, floor: number): number {
  const cssPixels = Math.max(1, window.innerWidth * window.innerHeight);
  const fit = Math.sqrt(budget / cssPixels);
  const device = window.devicePixelRatio || 1;
  return Math.max(floor, Math.min(fit, cap, device));
}

export function getDeviceProfile(): DeviceProfile {
  if (cached) return cached;

  const webgl = detectWebGL();
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const ios = isIOS();
  const saveData =
    (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData === true;

  /* Safari does not expose `deviceMemory` and has, at various times, clamped
     `hardwareConcurrency` on iOS. Neither number can be trusted to mean
     "weak" there, so iOS devices are never demoted on them. */
  const weak = !ios && (cores <= 2 || mem <= 2);

  let tier: QualityTier = 'medium';
  if (!webgl || saveData || weak) tier = 'low';
  else if (!coarse && cores >= 8 && mem >= 8) tier = 'high';

  let profile: DeviceProfile;

  if (tier === 'low') {
    profile = {
      tier,
      webgl,
      dpr: [1, 1],
      post: 'none',
      postprocessing: false,
      msaa: 0,
      antialias: false,
      shadows: false,
      detail: 'low',
      mobile: coarse,
    };
  } else if (coarse) {
    /* Phones and tablets get the same room as a desktop: full dressing, the
       shadow pass, and the bloom that makes the LEDs and screens read as
       light. What they do not get is depth of field, which is seven
       full-screen passes on a GPU that is also driving a 3x display.
       A strong phone opens with everything on; anything else opens without
       the shadow pass and the composer, and both groups are still watched
       by the frame-time ladder in BenchCanvas. */
    const strong = ios || (cores >= 8 && mem >= 6);
    const max = dprForBudget(strong ? 1.9e6 : 1.3e6, strong ? 2 : 1.5, 1);
    profile = {
      tier,
      webgl,
      dpr: [Math.min(1, max), max],
      post: strong ? 'lite' : 'none',
      postprocessing: strong,
      // tile-based mobile GPUs resolve MSAA almost for free
      msaa: strong ? 4 : 0,
      antialias: !strong,
      shadows: strong,
      detail: 'high',
      mobile: true,
    };
  } else if (tier === 'high') {
    const max = dprForBudget(2.9e6, 1.5, 0.8);
    profile = {
      tier,
      webgl,
      dpr: [Math.max(0.7, max * 0.75), max],
      post: 'full',
      postprocessing: true,
      msaa: 4,
      antialias: false,
      shadows: true,
      detail: 'high',
      mobile: false,
    };
  } else {
    const max = dprForBudget(2.0e6, 1.25, 0.8);
    profile = {
      tier,
      webgl,
      dpr: [Math.max(0.7, max * 0.75), max],
      post: 'none',
      postprocessing: false,
      msaa: 0,
      antialias: true,
      shadows: false,
      detail: 'low',
      mobile: false,
    };
  }

  cached = profile;
  return cached;
}
