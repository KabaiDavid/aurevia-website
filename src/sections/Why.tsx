import { useRef } from 'react';
import { principles } from '../content/studio';
import { site } from '../content/site';
import { SectionLabel } from '../components/SectionLabel';
import { gsap } from '../motion/gsap';
import { prefersReducedMotion } from '../motion/media';
import { useIsoLayoutEffect, useReveal } from '../motion/reveal';
import styles from './Why.module.css';

/**
 * 04 — Why AUREVIA. The manifesto lights up word by word as it is read,
 * followed by the four principles behind it. No numbers, no testimonials —
 * the work above is the evidence.
 */
export function Why() {
  const root = useRef<HTMLElement>(null);
  const statement = useRef<HTMLParagraphElement>(null);
  useReveal(root);

  useIsoLayoutEffect(() => {
    const p = statement.current;
    if (!p) return;
    const words = p.querySelectorAll<HTMLElement>('[data-word]');
    if (prefersReducedMotion()) {
      words.forEach((w) => (w.style.opacity = '1'));
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { opacity: 0.12 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: p, start: 'top 82%', end: 'bottom 45%', scrub: true },
        },
      );
      gsap.fromTo(
        '[data-rule]',
        { scaleX: 0 },
        { scaleX: 1, duration: 1.4, stagger: 0.12, ease: 'aurevia.out', scrollTrigger: { trigger: '[data-principles]', start: 'top 85%', once: true } },
      );
    }, root);
    return () => ctx.revert();
  }, []);

  const [first, second] = site.manifesto.split('. ');
  const wordsOf = (text: string, chrome = false) =>
    text.split(' ').map((w, i, all) => (
      <span key={`${w}-${i}`} data-word className={chrome && i >= all.length - 2 ? styles.chrome : undefined}>
        {w}
        {i < all.length - 1 ? ' ' : ''}
      </span>
    ));

  return (
    <section ref={root} id="why" className={styles.section} aria-labelledby="why-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <SectionLabel index="04">Why AUREVIA</SectionLabel>
          <h2 id="why-title" className="visually-hidden">
            Why AUREVIA
          </h2>
        </div>

        <p ref={statement} className={styles.statement}>
          {wordsOf(`${first}.`)} {wordsOf(second, true)}
        </p>

        <p className={styles.note} data-reveal>
          AUREVIA is a creative technology studio. We design and engineer websites, commerce and intelligent systems as one
          discipline — for brands that would rather lead than follow.
        </p>

        <ol className={styles.principles} data-principles>
          {principles.map((p) => (
            <li key={p.index} className={styles.principle} data-reveal>
              <span className={styles.rule} data-rule aria-hidden="true" />
              <span className={`${styles.numeral} chrome-text`}>{p.index}</span>
              <h3 className={styles.principleTitle}>{p.title}</h3>
              <p className={styles.principleBody}>{p.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
