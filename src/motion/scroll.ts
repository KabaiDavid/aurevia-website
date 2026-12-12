import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './media';

/**
 * Smooth scrolling. One Lenis instance for the whole app, driven by GSAP's
 * ticker so scroll position and every ScrollTrigger update in the same frame.
 * With reduced motion the browser's native scrolling is used untouched.
 */

let lenis: Lenis | null = null;
let tick: ((time: number) => void) | null = null;

export function startSmoothScroll(): Lenis | null {
  if (lenis || typeof window === 'undefined' || prefersReducedMotion()) return lenis;
  lenis = new Lenis({
    lerp: 0.095,
    wheelMultiplier: 0.9,
    smoothWheel: true,
    syncTouch: false,
    anchors: false,
  });
  lenis.on('scroll', ScrollTrigger.update);
  tick = (time: number) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export function stopSmoothScroll() {
  if (tick) gsap.ticker.remove(tick);
  lenis?.destroy();
  lenis = null;
  tick = null;
}

export const getLenis = () => lenis;

export function lockScroll(locked: boolean) {
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
  document.documentElement.classList.toggle('scroll-locked', locked);
}

interface ScrollOptions {
  immediate?: boolean;
  offset?: number;
  duration?: number;
  onComplete?: () => void;
}

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

/** Scrolls to a y position, an element, or a `#hash`. */
export function scrollToTarget(target: number | string | HTMLElement, opts: ScrollOptions = {}) {
  const el =
    typeof target === 'string' ? (document.getElementById(target.replace(/^#/, '')) as HTMLElement | null) : target;
  if (el === null) return;
  const { immediate = false, offset = 0, duration = 1.6, onComplete } = opts;

  if (lenis) {
    lenis.scrollTo(el as number | HTMLElement, { offset, immediate, duration, easing: easeOutQuart, force: true, onComplete });
    return;
  }
  const y = typeof el === 'number' ? el : el.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top: y, behavior: immediate || prefersReducedMotion() ? 'auto' : 'smooth' });
  onComplete?.();
}
