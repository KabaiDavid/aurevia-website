import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { heroPoster, POSTER_SIZES } from '../content/poster';
import { srcSet, pick } from '../content/media';
import { site } from '../content/site';
import { gsap, ScrollTrigger } from '../motion/gsap';
import { prefersReducedMotion } from '../motion/media';
import { RevealLines, useIsoLayoutEffect, usePageEnter } from '../motion/reveal';
import { createStageState } from '../three/state';
import { detectTier, type Tier } from '../three/tier';
import styles from './Hero.module.css';

const HeroStage = lazy(() => import('../three/HeroStage'));

/**
 * 01 — Hero. A real-time, machined aperture framed by the headline. The DOM
 * decides where the object sits (the anchor); the 3D stage follows it, so
 * every breakpoint gets its own composition without a second scene.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const stage = useRef(createStageState());
  // undefined: not decided yet (server render); null: the still poster; a Tier: the live stage.
  const [tier, setTier] = useState<Tier | null | undefined>(undefined);
  const [mountStage, setMountStage] = useState(false);
  const [live, setLive] = useState(false);

  // Decide on the client whether this device runs the 3D stage, and start
  // fetching it straight away.
  useEffect(() => {
    const t = detectTier();
    setTier(t);
    if (t) void import('../three/HeroStage');
  }, []);

  usePageEnter(() => {
    stage.current.enteredAt = performance.now();
    root.current?.setAttribute('data-entered', '');
    // The headline lands first. The stage then prepares (lighting, textures,
    // shader compiles) in a quiet moment, so it never competes with the type.
    window.setTimeout(() => {
      const go = () => setMountStage(true);
      if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 450 });
      else go();
    }, 850);
    const el = root.current;
    if (!el) return;
    const fades = el.querySelectorAll<HTMLElement>('[data-reveal]');
    const scramble = el.querySelector<HTMLElement>('[data-scramble]');
    if (prefersReducedMotion()) {
      fades.forEach((f) => f.classList.add('is-revealed'));
      return;
    }
    fades.forEach((f) => f.classList.add('is-revealed'));
    gsap.fromTo(fades, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 1.3, stagger: 0.09, delay: 0.55, ease: 'aurevia.out' });
    if (scramble) {
      gsap.to(scramble, {
        duration: 1.4,
        delay: 0.25,
        scrambleText: { text: scramble.dataset.scramble ?? '', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/—', speed: 0.5, revealDelay: 0.2 },
      });
    }
  });

  // Pointer, relative to the object, for the stage to respond to.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const s = stage.current;
    const move = (e: PointerEvent) => {
      const a = anchor.current;
      if (!a) return;
      const r = a.getBoundingClientRect();
      const half = Math.min(r.width, r.height) / 2 || 1;
      s.px = (e.clientX - (r.left + r.width / 2)) / half;
      s.py = (e.clientY - (r.top + r.height / 2)) / half;
      s.pointer = true;
    };
    const leave = () => (s.pointer = false);
    const up = (e: PointerEvent) => e.pointerType !== 'mouse' && leave();
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointercancel', leave);
    el.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointercancel', leave);
      el.removeEventListener('pointerup', up);
    };
  }, []);

  // Leaving the hero: the aperture opens (in 3D) while the type lifts away.
  useIsoLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const s = stage.current;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom top',
        onUpdate: (self) => (s.exit = self.progress),
      });
      if (prefersReducedMotion()) return;
      gsap
        .timeline({ scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true } })
        .to('[data-hero-title]', { yPercent: -22, ease: 'none' }, 0)
        .to('[data-hero-copy]', { y: -90, opacity: 0, ease: 'none' }, 0)
        .to('[data-hero-meta]', { opacity: 0, ease: 'none', duration: 0.4 }, 0);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={root}
      id="top"
      className={styles.hero}
      aria-labelledby="hero-title"
      data-live={live || undefined}
      data-still={tier === null || undefined}
    >
      <div className={styles.stage} aria-hidden="true">
        {tier && mountStage && (
          <Suspense fallback={null}>
            <HeroStage
              tier={tier}
              state={stage}
              anchor={anchor}
              onReady={() => setLive(true)}
              onFallback={() => {
                setLive(false);
                setTier(null);
              }}
            />
          </Suspense>
        )}
      </div>
      <div className={styles.shade} aria-hidden="true" />

      <div className={`container ${styles.layout}`}>
        <h1 id="hero-title" className={styles.title} data-hero-title>
          <RevealLines as="span" trigger="enter" delay={0.1} stagger={0.1} duration={1.4} className={styles.lineA}>
            We create
          </RevealLines>
          <RevealLines as="span" trigger="enter" delay={0.22} stagger={0.1} duration={1.4} className={styles.lineB}>
            what’s next.
          </RevealLines>
        </h1>

        <p className={`mono ${styles.kicker}`}>
          <span className={styles.kickerIndex}>01</span>
          <span className={styles.kickerRule} aria-hidden="true" />
          <span data-reveal data-scramble="Creative technology studio">
            Creative technology studio
          </span>
        </p>

        <div ref={anchor} className={styles.anchor} aria-hidden="true" data-hero-anchor>
          {tier === null && heroPoster && (
            <picture>
              <source type="image/avif" srcSet={srcSet(heroPoster.avif)} sizes={POSTER_SIZES} />
              <source type="image/webp" srcSet={srcSet(heroPoster.webp)} sizes={POSTER_SIZES} />
              <img
                className={styles.poster}
                src={pick(heroPoster, 960)}
                width={heroPoster.width}
                height={heroPoster.height}
                alt=""
                fetchPriority="high"
                decoding="async"
              />
            </picture>
          )}
        </div>

        <div className={styles.copy} data-hero-copy>
          <p className={styles.lede} data-reveal>
            {site.description}
          </p>
          <div className={styles.ctas} data-reveal>
            <Button to="/#work" variant="solid" icon="down">
              Explore our work
            </Button>
            <Button to="/#contact" variant="line">
              Start a project
            </Button>
          </div>
        </div>

        <div className={`mono ${styles.meta}`} data-hero-meta data-reveal>
          <span className={styles.hint}>Real-time render — move to interact</span>
          <span className={styles.scroll}>
            Scroll
            <span className={styles.scrollLine} aria-hidden="true" />
          </span>
        </div>
      </div>
    </section>
  );
}
