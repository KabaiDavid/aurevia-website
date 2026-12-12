import {
  createElement,
  useEffect,
  useLayoutEffect,
  useRef,
  type ElementType,
  type ReactNode,
  type RefObject,
  type HTMLAttributes,
} from 'react';
import { gsap, ScrollTrigger, SplitText } from './gsap';
import { prefersReducedMotion } from './media';
import { hasEnteredOnce, onPageEnter, transitionStore } from './store';

export const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Runs `fn` when the page this component belongs to becomes visible —
 * immediately if it already is.
 */
export function usePageEnter(fn: (initial: boolean) => void) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let fired = false;
    const run = (initial: boolean) => {
      if (fired) return;
      fired = true;
      fnRef.current(initial);
    };
    const off = onPageEnter(run);
    if (hasEnteredOnce() && transitionStore.get() === 'idle') run(false);
    return () => {
      off();
    };
  }, []);
}

type RevealTrigger = 'scroll' | 'enter';

interface RevealLinesProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  children: ReactNode;
  /** `scroll`: when scrolled into view. `enter`: when the page is revealed. */
  trigger?: RevealTrigger;
  delay?: number;
  stagger?: number;
  duration?: number;
  start?: string;
}

/**
 * Text that rises line by line out of its own mask. Lines are measured by
 * SplitText and re-split automatically when the layout changes.
 */
export function RevealLines({
  as = 'div',
  children,
  trigger = 'scroll',
  delay = 0,
  stagger = 0.085,
  duration = 1.25,
  start = 'top 88%',
  className,
  ...rest
}: RevealLinesProps) {
  const ref = useRef<HTMLElement>(null);
  const playRef = useRef<(() => void) | null>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.classList.add('is-split');
      return;
    }
    let entered = trigger === 'scroll';
    let current: gsap.core.Tween | null = null;
    const split = SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      tag: 'span',
      linesClass: 'split-line',
      autoSplit: true,
      // Lines only: words stay whole, so assistive technology reads the
      // split text as it is. ('auto' would hide the lines and put an
      // aria-label on a plain span, where it is not allowed.)
      aria: 'none',
      onSplit(self: SplitText) {
        el.classList.add('is-split');
        const tween = gsap.fromTo(
          self.lines,
          { yPercent: 115 },
          {
            yPercent: 0,
            duration,
            delay,
            stagger,
            ease: 'aurevia.out',
            paused: trigger === 'enter' && !entered,
            scrollTrigger: trigger === 'scroll' ? { trigger: el, start, once: true } : undefined,
          },
        );
        current = tween;
        return tween;
      },
    });
    playRef.current = () => {
      entered = true;
      current?.play();
    };
    return () => {
      playRef.current = null;
      split.revert();
      current?.scrollTrigger?.kill();
      current?.kill();
    };
  }, []);

  usePageEnter(() => {
    if (trigger === 'enter') playRef.current?.();
  });

  return createElement(as, { ref, className, 'data-reveal-lines': '', ...rest }, children);
}

interface RevealOptions {
  selector?: string;
  y?: number;
  stagger?: number;
  start?: string;
}

/** Fades and lifts `[data-reveal]` descendants of `scope` as they enter the viewport. */
export function useReveal(scope: RefObject<HTMLElement | null>, { selector = '[data-reveal]', y = 36, stagger = 0.08, start = 'top 90%' }: RevealOptions = {}) {
  useIsoLayoutEffect(() => {
    const root = scope.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (!targets.length) return;
    if (prefersReducedMotion()) {
      targets.forEach((t) => t.classList.add('is-revealed'));
      return;
    }
    const ctx = gsap.context(() => {
      gsap.set(targets, { y, opacity: 0 });
      ScrollTrigger.batch(targets, {
        start,
        once: true,
        onEnter: (batch) => {
          batch.forEach((b) => b.classList.add('is-revealed'));
          gsap.to(batch, { y: 0, opacity: 1, duration: 1.1, stagger, ease: 'aurevia.out', overwrite: true });
        },
      });
    }, root);
    return () => ctx.revert();
  }, []);
}

/** Vertical parallax for `[data-parallax]` descendants (value = travel in %). */
export function useParallax(scope: RefObject<HTMLElement | null>) {
  useIsoLayoutEffect(() => {
    const root = scope.current;
    if (!root || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      root.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
        const amount = Number(el.dataset.parallax || 10);
        gsap.fromTo(
          el,
          { yPercent: -amount },
          {
            yPercent: amount,
            ease: 'none',
            scrollTrigger: { trigger: el.parentElement ?? el, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
    }, root);
    return () => ctx.revert();
  }, []);
}
