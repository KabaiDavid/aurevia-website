import { useRef, useState } from 'react';
import { process } from '../content/studio';
import { SectionLabel } from '../components/SectionLabel';
import { gsap, ScrollTrigger } from '../motion/gsap';
import { RevealLines, useIsoLayoutEffect, useReveal } from '../motion/reveal';
import styles from './Process.module.css';

/**
 * 05 — Process. Five steps read in sequence; a sticky counter rolls to the
 * step in view and a rail fills as the visitor moves through them.
 */
export function Process() {
  const root = useRef<HTMLElement>(null);
  const steps = useRef<HTMLOListElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);
  useReveal(root);

  useIsoLayoutEffect(() => {
    const ol = steps.current;
    if (!ol) return;
    const items = Array.from(ol.querySelectorAll<HTMLElement>('[data-step]'));
    // The step in view is the last one whose top has crossed the reading line;
    // deriving it on every update keeps it right even after a jump.
    const update = (progress: number) => {
      const line = window.innerHeight * 0.58;
      let index = 0;
      items.forEach((item, i) => {
        if (item.getBoundingClientRect().top <= line) index = i;
      });
      setActive(index);
      if (fill.current) fill.current.style.transform = `scaleY(${progress})`;
    };
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: ol,
        start: 'top 58%',
        end: 'bottom 58%',
        onUpdate: (self) => update(self.progress),
        onRefresh: (self) => update(self.progress),
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} id="process" className={styles.section} aria-labelledby="process-title">
      <div className={`container ${styles.grid}`}>
        <div className={styles.aside}>
          <div className={styles.sticky}>
            <SectionLabel index="05">Our process</SectionLabel>
            <h2 id="process-title" className={styles.title}>
              <RevealLines as="span">Our process</RevealLines>
            </h2>
            <div className={styles.counter} aria-hidden="true">
              <span className="chrome-text">0</span>
              <span className={styles.roll}>
                {/* percentages are of the whole strip, so one digit is 100 / count */}
                <span
                  className={styles.rollStrip}
                  style={{ transform: `translateY(${(-active * 100) / process.length}%)` }}
                >
                  {process.map((s) => (
                    <span key={s.index} className="chrome-text">
                      {s.index.slice(-1)}
                    </span>
                  ))}
                </span>
              </span>
            </div>
            <ol className={styles.rail} aria-hidden="true">
              {process.map((s, i) => (
                <li key={s.index} data-active={i === active || undefined} data-done={i < active || undefined}>
                  <span className="mono">{s.index}</span>
                  <span className={styles.railTitle}>{s.title}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className={styles.stepsWrap}>
          <span className={styles.track} aria-hidden="true">
            <span ref={fill} className={styles.trackFill} />
          </span>
          <ol ref={steps} className={styles.steps}>
          {process.map((s, i) => (
            <li key={s.index} className={styles.step} data-step data-active={i === active || undefined}>
              <span className={styles.node} aria-hidden="true" />
              <p className={`mono ${styles.kicker}`}>
                <span className={styles.kickerIndex}>{s.index}</span> — {s.kicker}
              </p>
              <h3 className={styles.stepTitle}>{s.title}</h3>
              <p className={styles.body}>{s.body}</p>
              <ul className={styles.outputs} aria-label={`${s.title} — outputs`}>
                {s.outputs.map((o) => (
                  <li key={o} className="mono">
                    {o}
                  </li>
                ))}
              </ul>
            </li>
          ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
