import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate, useNavigationType, type Location } from 'react-router';
import { useAnimate, stagger } from 'framer-motion';
import { ScrollTrigger } from '../motion/gsap';
import { prefersReducedMotion } from '../motion/media';
import { lockScroll, scrollToTarget } from '../motion/scroll';
import { emitPageEnter, menuStore, transitionStore } from '../motion/store';
import { projectBySlug, projectIndex } from '../content/projects';
import styles from './Transition.module.css';

/* ── Types ─────────────────────────────────────────────────────────── */

export interface ImageRequest {
  /** URL currently displayed by the source image (img.currentSrc). */
  src: string;
  /** The visible frame the image sits in. */
  frame: DOMRect;
  /** The image element's own box (object-fit: cover inside it). */
  box: DOMRect;
  naturalWidth: number;
  naturalHeight: number;
  /** How the image is anchored inside its box (object-position). Default: centre. */
  align?: 'center' | 'top';
}

interface Pending {
  image?: ImageRequest;
}

interface ShutterHandle {
  cover(label: string): Promise<void>;
  reveal(): Promise<void>;
}

interface ImageLayerHandle {
  expand(req: ImageRequest): Promise<void>;
  release(): Promise<void>;
}

interface TransitionApi {
  /** Navigate with a page transition. */
  go(to: string, pending?: Pending): void;
}

interface InternalRefs {
  pending: RefObject<Pending | null>;
  shutter: RefObject<ShutterHandle | null>;
  image: RefObject<ImageLayerHandle | null>;
}

const TransitionContext = createContext<TransitionApi>({ go: () => {} });
const InternalContext = createContext<InternalRefs | null>(null);

export const usePageTransition = () => useContext(TransitionContext);

/* ── Helpers ───────────────────────────────────────────────────────── */

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const CINE: [number, number, number, number] = [0.76, 0, 0.24, 1];

function labelFor(pathname: string): string {
  if (pathname === '/') return 'Index';
  const m = pathname.match(/^\/work\/([^/]+)/);
  if (m) {
    const p = projectBySlug(m[1]);
    if (p) return `${String(projectIndex(p.slug) + 1).padStart(2, '0')} — ${p.name}`;
  }
  if (pathname.startsWith('/privacy')) return 'Privacy';
  return 'Not found';
}

/* ── Provider ──────────────────────────────────────────────────────── */

export function TransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const pending = useRef<Pending | null>(null);
  const shutter = useRef<ShutterHandle | null>(null);
  const image = useRef<ImageLayerHandle | null>(null);

  const go = useCallback(
    (to: string, p?: Pending) => {
      if (transitionStore.get() !== 'idle') return;
      pending.current = p ?? null;
      navigate(to);
    },
    [navigate],
  );

  const api = useMemo(() => ({ go }), [go]);
  const internal = useMemo(() => ({ pending, shutter, image }), []);

  return (
    <TransitionContext.Provider value={api}>
      <InternalContext.Provider value={internal}>
        {children}
        <Shutter ref={shutter} />
        <ImageLayer ref={image} />
      </InternalContext.Provider>
    </TransitionContext.Provider>
  );
}

/* ── Route orchestration ───────────────────────────────────────────── */

/**
 * Renders `children(location)` with a *displayed* location that lags the real
 * one: the old page stays on screen until the cover animation has finished,
 * then the new route is swapped in underneath and revealed. Works the same
 * for link clicks and for the browser's back/forward buttons.
 */
export function TransitionRoutes({ children }: { children: (location: Location) => ReactNode }) {
  const location = useLocation();
  const navType = useNavigationType();
  const internal = useContext(InternalContext)!;
  const [display, setDisplay] = useState(location);
  const displayRef = useRef(display);
  const latest = useRef({ location, navType });
  latest.current = { location, navType };
  const running = useRef(false);
  const positions = useRef(new Map<string, number>());

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  }, []);

  const swap = (next: Location) => {
    flushSync(() => setDisplay(next));
    displayRef.current = next;
  };

  const run = async () => {
    running.current = true;
    try {
      while (latest.current.location.key !== displayRef.current.key) {
        const { location: target } = latest.current;
        const from = displayRef.current;

        // Same document, different hash or query: no transition, just scroll.
        if (target.pathname === from.pathname) {
          swap(target);
          if (target.hash) scrollToTarget(target.hash);
          continue;
        }

        positions.current.set(from.key, window.scrollY);
        const request = internal.pending.current;
        internal.pending.current = null;
        menuStore.set(false);
        const reduced = prefersReducedMotion();
        const useImage = Boolean(request?.image) && !reduced;

        transitionStore.set('covering');
        lockScroll(true);
        if (useImage) await internal.image.current?.expand(request!.image!);
        else await internal.shutter.current?.cover(labelFor(target.pathname));
        transitionStore.set('covered');

        const now = latest.current.location;
        const type = latest.current.navType;
        swap(now);

        const saved = positions.current.get(now.key);
        if (type === 'POP' && saved !== undefined) scrollToTarget(saved, { immediate: true });
        else scrollToTarget(0, { immediate: true });
        await nextFrame();
        if (type !== 'POP' && now.hash) scrollToTarget(now.hash, { immediate: true });
        ScrollTrigger.refresh();
        await nextFrame();

        transitionStore.set('revealing');
        lockScroll(false);
        const leaving = useImage ? internal.image.current?.release() : internal.shutter.current?.reveal();
        // Let the new page's own entrance overlap the overlay's exit.
        window.setTimeout(() => emitPageEnter(false), useImage ? 80 : 260);
        await leaving;
        transitionStore.set('idle');
      }
    } finally {
      running.current = false;
    }
  };

  useEffect(() => {
    if (!running.current) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  return <>{children(display)}</>;
}

/* ── Shutter: graphite blades that close over the page and open again ─ */

const BLADES = 7;

const Shutter = forwardRef<ShutterHandle>(function Shutter(_, ref) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [label, setLabel] = useState('');

  useImperativeHandle(ref, () => ({
    async cover(next: string) {
      const root = scope.current;
      if (!root) return;
      flushSync(() => setLabel(next));
      root.style.visibility = 'visible';
      const blades = Array.from(root.querySelectorAll<HTMLElement>('[data-blade]'));
      blades.forEach((b) => (b.style.transformOrigin = '50% 100%'));
      if (prefersReducedMotion()) {
        await animate(root, { opacity: [0, 1] }, { duration: 0.2 });
        await animate(blades, { scaleY: 1 }, { duration: 0 });
        return;
      }
      root.style.opacity = '1';
      await animate(blades, { scaleY: [0, 1] }, { duration: 0.62, ease: CINE, delay: stagger(0.045, { from: 'center' }) });
      await animate('[data-shutter-label]', { opacity: [0, 1], y: [10, 0] }, { duration: 0.3, ease: 'easeOut' });
    },
    async reveal() {
      const root = scope.current;
      if (!root) return;
      const blades = Array.from(root.querySelectorAll<HTMLElement>('[data-blade]'));
      if (prefersReducedMotion()) {
        await animate(root, { opacity: 0 }, { duration: 0.25 });
      } else {
        await animate('[data-shutter-label]', { opacity: 0, y: -8 }, { duration: 0.2, ease: 'easeIn' });
        blades.forEach((b) => (b.style.transformOrigin = '50% 0%'));
        await animate(blades, { scaleY: 0 }, { duration: 0.7, ease: CINE, delay: stagger(0.045, { from: 'center' }) });
      }
      root.style.visibility = 'hidden';
    },
  }));

  return (
    <div ref={scope} className={styles.shutter} aria-hidden="true">
      {Array.from({ length: BLADES }, (_, i) => (
        <div key={i} data-blade className={styles.blade} />
      ))}
      <div data-shutter-label className={styles.label}>
        <span className={styles.labelMark} />
        <span className="mono">{label}</span>
      </div>
    </div>
  );
});

/* ── Image layer: a card's image opens into the next page's hero ───── */

const ImageLayer = forwardRef<ImageLayerHandle>(function ImageLayer(_, ref) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [req, setReq] = useState<ImageRequest | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useImperativeHandle(ref, () => ({
    async expand(r: ImageRequest) {
      flushSync(() => setReq(r));
      const root = scope.current;
      const img = imgRef.current;
      if (!root || !img) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const { frame, box, naturalWidth: iw, naturalHeight: ih } = r;
      const top = r.align === 'top';

      // FLIP: start with the full-screen image transformed to match exactly
      // what the card was showing, then release both clip and transform.
      // Top-anchored images scale about their top edge, centred ones about
      // their centre — the same anchoring the card and the next page use.
      const sCard = Math.max(box.width / iw, box.height / ih);
      const sFull = Math.max(vw / iw, vh / ih);
      const scale = sCard / sFull;
      const dx = box.left + box.width / 2 - vw / 2;
      const dy = top ? box.top : box.top + box.height / 2 - vh / 2;
      const clipFrom = `inset(${frame.top}px ${vw - frame.right}px ${vh - frame.bottom}px ${frame.left}px)`;
      img.style.objectPosition = top ? '50% 0%' : '50% 50%';
      img.style.transformOrigin = top ? '50% 0%' : '50% 50%';

      root.style.visibility = 'visible';
      root.style.opacity = '1';
      await Promise.all([
        animate(root, { clipPath: [clipFrom, 'inset(0px 0px 0px 0px)'] }, { duration: 1.05, ease: CINE }),
        animate(img, { x: [dx, 0], y: [dy, 0], scale: [scale, 1] }, { duration: 1.05, ease: CINE }),
      ]);
    },
    async release() {
      const root = scope.current;
      if (!root) return;
      await animate(root, { opacity: 0 }, { duration: 0.5, ease: 'easeOut' });
      root.style.visibility = 'hidden';
      setReq(null);
    },
  }));

  return (
    <div ref={scope} className={styles.imageLayer} aria-hidden="true">
      {req && (
        <img ref={imgRef} className={styles.image} src={req.src} alt="" decoding="sync" />
      )}
      <div className={styles.imageShade} />
    </div>
  );
});

/* ── First paint ───────────────────────────────────────────────────── */

/**
 * The initial page is revealed by the CSS-only aperture in index.html; this
 * waits for it to open, then announces the page so entrance animations run.
 */
export function useInitialEnter() {
  useEffect(() => {
    const reduced = prefersReducedMotion();
    const delay = reduced ? 0 : Math.max(0, 820 - performance.now());
    const t = window.setTimeout(() => {
      emitPageEnter(true);
      if (location.hash) window.setTimeout(() => scrollToTarget(location.hash, { duration: 1.4 }), reduced ? 0 : 700);
    }, delay);
    const cleanup = window.setTimeout(() => document.querySelector('.intro-aperture')?.classList.add('is-done'), Math.max(0, 1900 - performance.now()));
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(cleanup);
    };
  }, []);
}
