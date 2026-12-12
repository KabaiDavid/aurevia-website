import data from './poster.json';
import type { MediaEntry } from './media';

/**
 * A still frame of the real-time hero, rendered from the same scene by
 * scripts/render-poster.mjs. It paints immediately, stands in while the 3D
 * stage loads, and replaces it on devices that should not run WebGL.
 */
export const heroPoster = data as MediaEntry | null;

/** The poster is drawn at 1.5× the stage anchor (the glow needs room). */
export const POSTER_SIZES = '(max-width: 820px) 135vw, 92vh';
