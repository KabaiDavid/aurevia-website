import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { nextProject, projectBySlug, projectIndex, projects, type Project } from '../content/projects';
import { Button, ButtonIcon } from '../components/Button';
import { ProjectImage, imageRequestFrom } from '../components/ProjectImage';
import { SectionLabel } from '../components/SectionLabel';
import { TransitionLink } from '../components/TransitionLink';
import { gsap } from '../motion/gsap';
import { prefersReducedMotion, useFinePointer, useMedia } from '../motion/media';
import { RevealLines, useIsoLayoutEffect, useParallax, usePageEnter, useReveal } from '../motion/reveal';
import { sectionStore } from '../motion/store';
import { NotFound } from './NotFound';
import styles from './CaseStudy.module.css';

const pad = (n: number) => String(n).padStart(2, '0');
const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Readable text colour on a swatch. */
function inkFor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return l > 0.36 ? '#0c0e11' : '#f6f7f8';
}

export function CaseStudy() {
  const { slug = '' } = useParams();
  const project = projectBySlug(slug);
  if (!project) return <NotFound />;
  return <Study key={project.slug} project={project} />;
}

function Study({ project: p }: { project: Project }) {
  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const i = projectIndex(p.slug);
  const next = nextProject(p.slug);
  useReveal(root);
  useParallax(root);

  // The page opens on the live site's own first screen (the image the visitor
  // clicked lands here). Then that screen recedes — a soft, dimmed veil fades
  // over it — and the case study's type comes forward.
  usePageEnter(() => {
    const el = hero.current;
    if (!el) return;
    const veil = el.querySelectorAll<HTMLElement>('[data-hero-veil]');
    const items = el.querySelectorAll<HTMLElement>('[data-enter-reveal]');
    const lead = el.querySelectorAll<HTMLElement>('[data-enter-reveal="lead"]');
    const rest = el.querySelectorAll<HTMLElement>('[data-enter-reveal]:not([data-enter-reveal="lead"])');
    items.forEach((item) => item.classList.add('is-revealed'));
    if (prefersReducedMotion()) {
      gsap.set(veil, { opacity: 1 });
      return;
    }
    gsap
      .timeline()
      .to(veil, { opacity: 1, duration: 1.5, ease: 'power2.out' }, 0.05)
      .fromTo(lead, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 1, ease: 'aurevia.out' }, 0.3)
      .fromTo(rest, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1.2, stagger: 0.1, ease: 'aurevia.out' }, 0.75);
  });

  // Leaving the hero, the screen behind drifts slower than the page.
  useIsoLayoutEffect(() => {
    const el = hero.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.to('[data-hero-media]', {
        yPercent: 14,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
      });
    }, el);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    sectionStore.set({ index: pad(i + 1), label: p.name });
  }, [i, p.name]);

  return (
    <div ref={root} className={styles.page} style={{ ['--accent' as string]: p.accent }}>
      {/* ── Hero: the capture the visitor clicked opens into this ───── */}
      <section ref={hero} className={styles.hero} aria-labelledby="case-title">
        <div className={styles.heroMedia} data-hero-media>
          <ProjectImage
            slug={p.slug}
            kind="desktop"
            smallKind="mobile"
            priority
            sizes="100vw"
            alt={`${p.name} — the opening screen of the live site`}
            className={styles.heroImage}
            fallbackWidth={2400}
          />
          {/* Same image and sources (already loaded), blurred once and faded in:
              opacity is all that animates, so phones keep up. */}
          <div className={styles.heroVeil} data-hero-veil aria-hidden="true">
            <ProjectImage
              slug={p.slug}
              kind="desktop"
              smallKind="mobile"
              priority
              sizes="100vw"
              alt=""
              className={styles.heroImage}
              fallbackWidth={2400}
            />
          </div>
          <div className={styles.heroShade} data-hero-veil />
        </div>
        <div className={`container ${styles.heroContent}`}>
          <p className={`mono ${styles.heroKicker}`} data-enter-reveal="lead">
            <span className={styles.accentDot} aria-hidden="true" />
            Case study {pad(i + 1)} / {pad(projects.length)} — {p.type}
          </p>
          <h1 id="case-title" className={styles.heroTitle}>
            <RevealLines as="span" trigger="enter" delay={0.3} duration={1.35}>
              {p.name}
            </RevealLines>
          </h1>
          <div className={styles.heroRow}>
            <p className={styles.heroSummary} data-enter-reveal>
              {p.summary}
            </p>
            <div className={styles.heroActions} data-enter-reveal>
              {p.live ? (
                <Button href={p.liveUrl} variant="solid" icon="external">
                  Open live preview
                </Button>
              ) : (
                <p className={`mono ${styles.offline}`}>Live preview offline — captures below</p>
              )}
              <Button to="/#work" variant="quiet" icon="arrow">
                All work
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Facts ───────────────────────────────────────────────────── */}
      <section className={`container ${styles.facts}`} aria-label="Project facts">
        <dl className={styles.factList}>
          {[
            ['Client', p.name],
            ['Sector', p.sector],
            ['Location', p.location],
            ['Year', p.year],
            ['Work', p.type],
            ['Reimagining', p.source],
          ].map(([k, v]) => (
            <div key={k} className={styles.fact} data-reveal>
              <dt className="mono">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── The idea ────────────────────────────────────────────────── */}
      <section className={`container ${styles.idea}`} aria-labelledby="idea-title">
        <div className={styles.ideaHead}>
          <SectionLabel index="A">The idea</SectionLabel>
          <h2 id="idea-title" className={styles.ideaTitle}>
            <RevealLines as="span">{p.concept}</RevealLines>
          </h2>
          <figure className={styles.line} data-reveal>
            <blockquote>“{p.headline}”</blockquote>
            <figcaption className="mono">The headline on the new site</figcaption>
          </figure>
        </div>
        <div className={styles.ideaBody}>
          {p.idea.map((para, k) => (
            <p key={k} data-reveal>
              {para}
            </p>
          ))}
        </div>
      </section>

      {/* ── The live site ───────────────────────────────────────────── */}
      <section className={styles.preview} aria-labelledby="preview-title">
        <div className="container">
          <div className={styles.previewHead}>
            <SectionLabel index="B">The live site</SectionLabel>
            <h2 id="preview-title" className="visually-hidden">
              The live site
            </h2>
          </div>
          <div className={styles.previewGrid}>
            <BrowserFrame project={p} />
            <figure className={styles.phone} data-reveal>
              <div className={styles.phoneBody}>
                <ProjectImage
                  slug={p.slug}
                  kind="mobile"
                  alt={`${p.name} on a phone — the opening screen`}
                  sizes="(min-width: 1100px) 22vw, 60vw"
                  className={styles.phoneImage}
                  fallbackWidth={780}
                />
              </div>
              <figcaption className="mono">Phone, 390 px</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ── What was built ──────────────────────────────────────────── */}
      <section className={`container ${styles.highlights}`} aria-labelledby="built-title">
        <SectionLabel index="C">What was built</SectionLabel>
        <h2 id="built-title" className="visually-hidden">
          What was built
        </h2>
        <ol className={styles.highlightGrid}>
          {p.highlights.map((h, k) => (
            <li key={h.title} className={styles.highlight} data-reveal>
              <span className={`mono ${styles.highlightIndex}`}>{pad(k + 1)}</span>
              <h3 className={styles.highlightTitle}>{h.title}</h3>
              <p>{h.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Design system ───────────────────────────────────────────── */}
      <section className={`container ${styles.system}`} aria-labelledby="system-title">
        <SectionLabel index="D">Design system</SectionLabel>
        <h2 id="system-title" className="visually-hidden">
          Design system
        </h2>
        <ul className={styles.palette} aria-label="Colour palette">
          {p.palette.map((s) => (
            <li key={s.hex + s.name} className={styles.swatch} style={{ background: s.hex, color: inkFor(s.hex) }} data-reveal>
              <span className={styles.swatchName}>{s.name}</span>
              <span className="mono">{s.hex.toUpperCase()}</span>
            </li>
          ))}
        </ul>
        <div className={styles.specs}>
          <div className={styles.spec} data-reveal>
            <p className="mono">Typefaces</p>
            <ul>
              {p.typefaces.map((t) => (
                <li key={t} className={styles.typeface}>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.spec} data-reveal>
            <p className="mono">Built with</p>
            <ul className={styles.stack}>
              {p.stack.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <NextProject project={next} />
    </div>
  );
}

/**
 * A browser window holding the site. The full-page capture scrolls as the
 * visitor scrolls past; on desktop, sites that allow framing can be loaded
 * live in place, on request.
 */
function BrowserFrame({ project: p }: { project: Project }) {
  const fine = useFinePointer();
  const wide = useMedia('(min-width: 1100px)');
  const canEmbed = p.live && p.embeddable && fine && wide;
  const [embedded, setEmbedded] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const capture = useRef<HTMLImageElement>(null);

  useIsoLayoutEffect(() => {
    const vp = viewport.current;
    const img = capture.current;
    if (!vp || !img || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.to(img, {
        y: () => -Math.max(0, img.offsetHeight - vp.offsetHeight),
        ease: 'none',
        scrollTrigger: { trigger: vp, start: 'top 75%', end: 'bottom 15%', scrub: 0.4, invalidateOnRefresh: true },
      });
    }, vp);
    return () => ctx.revert();
  }, [embedded]);

  return (
    <figure className={styles.browser} data-reveal>
      <div className={styles.browserBar}>
        <span className={styles.dots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className={`mono ${styles.url}`}>{host(p.liveUrl)}</span>
        {p.live ? (
          <a
            href={p.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`mono ${styles.barLink}`}
            data-cursor="external"
            aria-label={`Open ${p.name} live preview (opens in a new tab)`}
          >
            Open <ButtonIcon icon="external" />
          </a>
        ) : (
          <span className={`mono ${styles.barOffline}`}>Offline</span>
        )}
      </div>
      <div ref={viewport} className={styles.browserViewport} data-lenis-prevent={embedded || undefined}>
        {embedded ? (
          <iframe className={styles.iframe} src={p.liveUrl} title={`${p.name} — live site`} referrerPolicy="no-referrer" />
        ) : (
          <>
            <ProjectImage
              slug={p.slug}
              kind="page"
              alt={`${p.name} — full-page capture of the site`}
              sizes="(min-width: 1100px) 64vw, 92vw"
              className={styles.pageImage}
              imgRef={capture}
              fallbackWidth={1200}
            />
            {canEmbed && (
              <button type="button" className={styles.embed} onClick={() => setEmbedded(true)} data-cursor="link">
                <span className={styles.embedDot} aria-hidden="true" />
                Load the live site here
              </button>
            )}
          </>
        )}
      </div>
      <figcaption className={`mono ${styles.browserCaption}`}>
        {embedded
          ? 'Live site, embedded — scroll and click inside the window.'
          : p.live
            ? 'Full-page capture of the live site. It scrolls as you do.'
            : 'The preview deployment is not responding at the moment. These captures were made from the project’s own build.'}
      </figcaption>
    </figure>
  );
}

function NextProject({ project: n }: { project: Project }) {
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const k = projectIndex(n.slug);
  return (
    <section className={styles.next} aria-label="Next project">
      <TransitionLink
        to={`/work/${n.slug}`}
        image={() => imageRequestFrom(img.current, frame.current)}
        className={styles.nextLink}
        data-cursor="view"
        data-cursor-label="Next"
      >
        <div ref={frame} className={styles.nextMedia}>
          <ProjectImage
            slug={n.slug}
            kind="desktop"
            smallKind="mobile"
            alt=""
            sizes="100vw"
            className={styles.nextImage}
            imgRef={img}
            fallbackWidth={1600}
          />
        </div>
        <div className={`container ${styles.nextContent}`}>
          <p className="mono">
            Next project — {pad(k + 1)} / {pad(projects.length)}
          </p>
          <p className={styles.nextName}>{n.name}</p>
          <p className={`mono ${styles.nextMeta}`}>
            {n.type} · {n.location} <ButtonIcon icon="arrow" />
          </p>
        </div>
      </TransitionLink>
    </section>
  );
}
