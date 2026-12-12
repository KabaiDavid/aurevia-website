import { useRef } from 'react';
import { projects } from '../content/projects';
import { site } from '../content/site';
import { Button, ButtonIcon } from '../components/Button';
import { TransitionLink } from '../components/TransitionLink';
import { gsap } from '../motion/gsap';
import { prefersReducedMotion } from '../motion/media';
import { useIsoLayoutEffect } from '../motion/reveal';
import { scrollToTarget } from '../motion/scroll';
import styles from './Footer.module.css';

const STUDIO = [
  { label: 'Selected work', to: '/#work' },
  { label: 'Capabilities', to: '/#capabilities' },
  { label: 'Why AUREVIA', to: '/#why' },
  { label: 'Process', to: '/#process' },
  { label: 'Technology', to: '/#technology' },
  { label: 'Contact', to: '/#contact' },
];

/** 08 — Footer: the manifesto, every route, and the name set edge to edge. */
export function Footer() {
  const root = useRef<HTMLElement>(null);
  const mark = useRef<SVGTextElement>(null);

  useIsoLayoutEffect(() => {
    const el = root.current;
    const text = mark.current;
    if (!el || !text || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        text,
        { yPercent: 70 },
        { yPercent: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom bottom', scrub: true } },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <footer ref={root} className={styles.footer}>
      <div className={`container ${styles.top}`}>
        <div className={styles.lead}>
          <p className={styles.manifesto}>{site.manifesto}</p>
          <Button to="/#contact" variant="solid">
            Start a project
          </Button>
        </div>

        <nav className={styles.col} aria-label="Studio">
          <p className={`mono ${styles.colTitle}`}>Studio</p>
          <ul>
            {STUDIO.map((l) => (
              <li key={l.to}>
                <TransitionLink to={l.to} className={styles.link}>
                  {l.label}
                </TransitionLink>
              </li>
            ))}
          </ul>
        </nav>

        <nav className={styles.col} aria-label="Selected work">
          <p className={`mono ${styles.colTitle}`}>Selected work</p>
          <ul>
            {projects.map((p) => (
              <li key={p.slug}>
                <TransitionLink to={`/work/${p.slug}`} className={styles.link}>
                  {p.name}
                </TransitionLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.col}>
          <p className={`mono ${styles.colTitle}`}>Contact</p>
          <ul>
            {site.email && (
              <li>
                <a href={`mailto:${site.email}`} className={styles.link}>
                  {site.email}
                </a>
              </li>
            )}
            <li>
              <TransitionLink to="/#contact" className={styles.link}>
                Project enquiry form
              </TransitionLink>
            </li>
            <li>
              <TransitionLink to="/privacy" className={styles.link}>
                Privacy
              </TransitionLink>
            </li>
          </ul>
        </div>
      </div>

      <div className={styles.wordmark} aria-hidden="true">
        <svg viewBox="0 0 1000 158" preserveAspectRatio="xMidYMax meet">
          <defs>
            <linearGradient id="footer-chrome" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fdfdfe" />
              <stop offset="0.32" stopColor="#d9dde2" />
              <stop offset="0.5" stopColor="#8d949e" />
              <stop offset="0.53" stopColor="#5d646e" />
              <stop offset="0.74" stopColor="#b9bfc7" />
              <stop offset="1" stopColor="#3a4048" />
            </linearGradient>
          </defs>
          <text ref={mark} x="0" y="150" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="url(#footer-chrome)">
            AUREVIA
          </text>
        </svg>
      </div>

      <div className={`container ${styles.bottom}`}>
        <p className="mono">
          © {site.year} {site.legalName}
        </p>
        <p className={`mono ${styles.made}`}>Designed and engineered by AUREVIA</p>
        <button type="button" className={`mono ${styles.top_}`} onClick={() => scrollToTarget(0, { duration: 2 })}>
          Back to top <span className={styles.up}><ButtonIcon icon="arrow" /></span>
        </button>
      </div>
    </footer>
  );
}
