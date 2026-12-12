import { useRef, useState } from 'react';
import { projects, type Project } from '../content/projects';
import { Button, ButtonIcon } from '../components/Button';
import { ProjectImage, imageRequestFrom } from '../components/ProjectImage';
import { SectionLabel } from '../components/SectionLabel';
import { TransitionLink } from '../components/TransitionLink';
import { gsap } from '../motion/gsap';
import { RevealLines, useIsoLayoutEffect, useReveal } from '../motion/reveal';
import styles from './Work.module.css';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * 02 — Selected work. On desktop the section pins and the reel travels
 * sideways as you scroll, each capture drifting inside its frame. Below
 * 820px (and with reduced motion) it becomes a native swipe carousel.
 */
export function Work() {
  const root = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<'scroll' | 'pin'>('scroll');

  useReveal(root);

  useIsoLayoutEffect(() => {
    const el = root.current;
    const vp = viewport.current;
    const tr = track.current;
    if (!el || !vp || !tr) return;
    const mm = gsap.matchMedia();

    mm.add({ pin: '(min-width: 821px) and (prefers-reduced-motion: no-preference)' }, (ctx) => {
      if (!ctx.conditions?.pin) {
        el.dataset.mode = 'scroll';
        setMode('scroll');
        return;
      }
      // Switch the layout before measuring anything.
      el.dataset.mode = 'pin';
      setMode('pin');
      const slides = Array.from(tr.querySelectorAll<HTMLElement>('[data-slide]'));
      const distance = () => Math.max(0, tr.scrollWidth - vp.clientWidth);

      const reel = gsap.to(tr, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: vp,
          pin: true,
          start: 'top top',
          end: () => `+=${distance()}`,
          scrub: true,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate(self) {
            const i = Math.min(projects.length - 1, Math.round(self.progress * (slides.length - 1)));
            if (counter.current) counter.current.textContent = pad(i + 1);
            if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
          },
        },
      });

      // Each capture drifts against the reel's travel, inside its frame.
      tr.querySelectorAll<HTMLElement>('[data-drift]').forEach((img) => {
        gsap.fromTo(
          img,
          { xPercent: -6 },
          {
            xPercent: 6,
            ease: 'none',
            scrollTrigger: { trigger: img.closest('[data-slide]'), containerAnimation: reel, start: 'left right', end: 'right left', scrub: true },
          },
        );
      });

      // Keyboard users: bring a slide into view when focus moves into it. Only for
      // keyboard focus — a mouse press also focuses the link, and scrolling then
      // would move the card out from under the pointer and swallow the click.
      const onFocus = (e: FocusEvent) => {
        const el = e.target as HTMLElement;
        if (!el.matches(':focus-visible')) return;
        const slide = el.closest<HTMLElement>('[data-slide]');
        const st = reel.scrollTrigger;
        if (!slide || !st) return;
        // Already fully on screen: leave the scroll alone.
        const r = slide.getBoundingClientRect();
        if (r.left >= 0 && r.right <= window.innerWidth) return;
        const target = Math.min(distance(), Math.max(0, slide.offsetLeft - (vp.clientWidth - slide.offsetWidth) / 2));
        const y = st.start + (distance() ? (target / distance()) * (st.end - st.start) : 0);
        window.scrollTo({ top: y });
      };
      tr.addEventListener('focusin', onFocus);
      return () => tr.removeEventListener('focusin', onFocus);
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="work" className={styles.work} data-mode={mode} aria-labelledby="work-title">
      <header className={`container ${styles.head}`}>
        <SectionLabel index="02">Selected work</SectionLabel>
        <div className={styles.headRow}>
          <h2 id="work-title" className={styles.title}>
            <RevealLines as="span">Selected work</RevealLines>
            <sup className={`mono ${styles.count}`} aria-label={`${projects.length} projects`}>
              ({pad(projects.length)})
            </sup>
          </h2>
          <p className={styles.intro} data-reveal>
            Nine hospitality brands from Louisville, Kentucky — each reimagined around a single idea. Every capture is the real
            site; open any of them live.
          </p>
        </div>
      </header>

      <div ref={viewport} className={styles.viewport}>
        <div ref={track} className={styles.track}>
          {projects.map((p, i) => (
            <Slide key={p.slug} project={p} index={i} />
          ))}
          <div className={styles.end} data-slide>
            <p className="mono">{pad(projects.length + 1)} — Yours</p>
            <p className={styles.endTitle}>The next one could be yours.</p>
            <Button to="/#contact" variant="solid" size="lg">
              Start a project
            </Button>
          </div>
        </div>

        <div className={`mono ${styles.hud}`} aria-hidden="true">
          <span>
            <span ref={counter} className={styles.hudIndex}>
              01
            </span>{' '}
            / {pad(projects.length)}
          </span>
          <span className={styles.hudBar}>
            <span ref={bar} />
          </span>
          <span className={styles.hudHint}>Scroll to travel</span>
        </div>
      </div>
    </section>
  );
}

function Slide({ project: p, index }: { project: Project; index: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const peekImg = useRef<HTMLImageElement>(null);
  const [peek, setPeek] = useState(false);
  const to = `/work/${p.slug}`;
  const image = () => imageRequestFrom(img.current, frame.current);

  // Hover: the full page scrolls past inside the frame — a living preview.
  const enter = () => {
    if (!peek) setPeek(true);
    const f = frame.current;
    const pi = peekImg.current;
    if (!f || !pi) return;
    const travel = Math.max(0, pi.offsetHeight - f.offsetHeight);
    pi.style.transitionDuration = `${Math.max(4, travel / 260)}s`;
    pi.style.transform = `translate3d(0, ${-travel}px, 0)`;
  };
  const leave = () => {
    const pi = peekImg.current;
    if (!pi) return;
    pi.style.transitionDuration = '1.1s';
    pi.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <article className={styles.slide} data-slide style={{ ['--accent' as string]: p.accent }}>
      <TransitionLink
        to={to}
        image={image}
        className={styles.frameLink}
        aria-label={`${p.type}: ${p.name} case study`}
        data-cursor="view"
        data-cursor-label="View case"
        onPointerEnter={(e) => e.pointerType === 'mouse' && enter()}
        onPointerLeave={leave}
      >
        <div ref={frame} className={styles.frame}>
          <div className={styles.drift} data-drift>
            <ProjectImage
              slug={p.slug}
              kind="desktop"
              smallKind="mobile"
              alt={`${p.name} — opening screen of the live site`}
              sizes="(min-width: 821px) 70vw, 84vw"
              smallSizes="84vw"
              className={styles.image}
              imgRef={img}
              fallbackWidth={1600}
            />
          </div>
          {peek && (
            <div className={styles.peek} aria-hidden="true">
              <ProjectImage slug={p.slug} kind="page" alt="" sizes="70vw" className={styles.peekImage} imgRef={peekImg} fallbackWidth={1200} onLoad={enter} />
            </div>
          )}
          <span className={styles.frameShade} aria-hidden="true" />
          <span className={`mono ${styles.frameTag}`}>{p.type}</span>
        </div>
      </TransitionLink>

      <div className={styles.caption}>
        <span className={`mono ${styles.index}`}>{pad(index + 1)}</span>
        <div className={styles.nameBlock}>
          <h3 className={styles.name}>
            <TransitionLink to={to} image={image} data-cursor="link">
              {p.name}
            </TransitionLink>
          </h3>
          <p className={`mono ${styles.meta}`}>
            {p.sector} — {p.location}
          </p>
        </div>
        <p className={styles.concept}>
          <span className={styles.conceptName}>{p.concept}.</span> {p.summary}
        </p>
        <div className={styles.links}>
          <TransitionLink to={to} image={image} className={styles.textLink} data-cursor="link">
            Case study <ButtonIcon icon="arrow" />
          </TransitionLink>
          {p.live ? (
            <a
              href={p.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.textLink}
              data-cursor="external"
              aria-label={`${p.name} live preview (opens in a new tab)`}
            >
              Live preview <ButtonIcon icon="external" />
            </a>
          ) : (
            <span className={`${styles.textLink} ${styles.offline}`} title="The live preview is not responding at the moment.">
              Preview offline
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
