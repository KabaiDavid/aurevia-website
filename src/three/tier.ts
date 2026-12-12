import { prefersReducedMotion } from '../motion/media';

export interface Tier {
  name: 'high' | 'medium' | 'low';
  /** Outer kinetic ring. */
  blades: number;
  /** Inner counter-rotating ring. */
  innerBlades: number;
  dpr: [number, number];
  shadows: boolean;
  antialias: boolean;
  envResolution: number;
  bezelSegments: number;
  /** Set when the tier came from `?tier=` (QA): the stage then never falls back on its own. */
  forced?: boolean;
}

const TIERS: Record<Tier['name'], Tier> = {
  high: { name: 'high', blades: 72, innerBlades: 44, dpr: [1, 2], shadows: true, antialias: true, envResolution: 256, bezelSegments: 256 },
  medium: { name: 'medium', blades: 64, innerBlades: 38, dpr: [1, 1.5], shadows: false, antialias: true, envResolution: 256, bezelSegments: 192 },
  low: { name: 'low', blades: 48, innerBlades: 30, dpr: [1, 1.5], shadows: false, antialias: true, envResolution: 128, bezelSegments: 128 },
};

interface NavigatorHints {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

/**
 * Picks a rendering tier for this device, or `null` to show the still poster
 * instead (no WebGL 2, a software rasteriser, Save-Data, 2G, or reduced motion).
 */
export function detectTier(): Tier | null {
  if (typeof window === 'undefined') return null;
  const forced = new URLSearchParams(window.location.search).get('tier');
  if (forced === 'off') return null;
  if (forced && forced in TIERS) return { ...TIERS[forced as Tier['name']], forced: true };

  const nav = navigator as Navigator & NavigatorHints;
  if (nav.connection?.saveData || /(^|-)2g$/.test(nav.connection?.effectiveType ?? '')) return null;
  if (prefersReducedMotion()) return null;

  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = document.createElement('canvas').getContext('webgl2');
  } catch {
    gl = null;
  }
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  // A CPU rasteriser (blocklisted GPU, some VMs) would draw a few frames a
  // second and stall the page with them: the still frame serves it better.
  if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) return null;

  const memory = nav.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 8;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = window.matchMedia('(max-width: 820px)').matches;

  if (memory < 4 || cores < 4) return TIERS.low;
  if (coarse || small) return TIERS.low;
  if (cores >= 8 && memory >= 8) return TIERS.high;
  return TIERS.medium;
}
