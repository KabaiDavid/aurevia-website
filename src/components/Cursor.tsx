import { useEffect, useRef } from 'react';
import { gsap } from '../motion/gsap';
import { useFinePointer, useReducedMotion } from '../motion/media';
import styles from './Cursor.module.css';

type CursorState = 'default' | 'link' | 'view' | 'drag' | 'external' | 'text' | 'hidden';

const LABELS: Partial<Record<CursorState, string>> = { view: 'View', drag: 'Drag', external: 'Open' };

/**
 * Desktop-only cursor: a precise dot and a lagging ring that grows into a
 * labelled disc over work, and disappears over text fields. Elements opt in
 * with `data-cursor="view|drag|external|link|hidden"` and `data-cursor-label`.
 */
export function Cursor() {
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const enabled = fine && !reduced;
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!enabled || !el) return;
    const ring = el.querySelector<HTMLElement>('[data-ring]')!;
    const dot = el.querySelector<HTMLElement>('[data-dot]')!;
    document.documentElement.classList.add('has-cursor');

    const dotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3.out' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3.out' });
    const ringX = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3.out' });
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3.out' });
    let visible = false;

    const setState = (state: CursorState, text?: string) => {
      el.dataset.state = state;
      if (label.current) label.current.textContent = text ?? LABELS[state] ?? '';
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      dotX(e.clientX);
      dotY(e.clientY);
      ringX(e.clientX);
      ringY(e.clientY);
      if (!visible) {
        visible = true;
        gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
        el.classList.add(styles.visible);
      }
    };

    const over = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest) return;
      const field = target.closest('input, textarea, select, [contenteditable="true"]');
      if (field) return setState('text');
      if (target.closest('iframe')) return setState('hidden');
      const tagged = target.closest<HTMLElement>('[data-cursor]');
      if (tagged) {
        const s = tagged.dataset.cursor as CursorState;
        return setState(s, tagged.dataset.cursorLabel);
      }
      if (target.closest('a, button, [role="button"], label, summary')) return setState('link');
      setState('default');
    };

    const leave = () => {
      visible = false;
      el.classList.remove(styles.visible);
    };
    const down = () => el.classList.add(styles.pressed);
    const up = () => el.classList.remove(styles.pressed);

    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    return () => {
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div ref={root} className={styles.cursor} data-state="default" aria-hidden="true">
      <div data-ring className={styles.ring}>
        <span className={styles.disc} />
        <span ref={label} className={styles.label} />
      </div>
      <div data-dot className={styles.dot} />
    </div>
  );
}
