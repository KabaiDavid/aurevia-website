import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../motion/media';
import type { Frame } from './serviceVisuals';

interface Drawable {
  draw(f: Frame): void;
}

interface CanvasVisualProps {
  /** Creates the drawing; called once per mount. */
  create: () => Drawable;
  className?: string;
  /** Seconds to pre-run before the first frame shown with reduced motion. */
  stillAt?: number;
}

/**
 * Runs a 2D drawing at device resolution, only while it is on screen and the
 * tab is visible. With reduced motion it renders a single, settled frame.
 */
export function CanvasVisual({ create, className, stillAt = 3.6 }: CanvasVisualProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const visual = create();
    const reduced = prefersReducedMotion();
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = false;
    let last = 0;
    let t = 0;
    const pointer = { x: 0, y: 0, on: false };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced || !visible) paint(0);
    };

    const paint = (dt: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      visual.draw({ ctx, w, h, t, dt, px: pointer.x, py: pointer.y, pointer: pointer.on });
    };

    const loop = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      t += dt;
      paint(dt);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (raf || reduced || document.hidden || !visible) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    if (reduced) {
      // Settle the drawing, then show one still frame.
      for (let i = 0; i < Math.round(stillAt * 30); i++) {
        t += 1 / 30;
        visual.draw({ ctx, w: 1, h: 1, t, dt: 1 / 30, px: 0, py: 0, pointer: false });
      }
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      },
      { rootMargin: '60px' },
    );
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.on = true;
      if (reduced) paint(0);
    };
    const leave = () => {
      pointer.on = false;
      if (reduced) paint(0);
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointercancel', leave);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('pointercancel', leave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
