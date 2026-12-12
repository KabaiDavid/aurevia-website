import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { services } from '../content/services';
import { SectionLabel } from '../components/SectionLabel';
import { gsap, ScrollTrigger } from '../motion/gsap';
import { useIsMobile } from '../motion/media';
import { RevealLines, useIsoLayoutEffect, useReveal } from '../motion/reveal';
import { CanvasVisual } from '../visuals/CanvasVisual';
import { createVisual } from '../visuals/serviceVisuals';
import styles from './Capabilities.module.css';

/**
 * 03 — Capabilities. An index of six disciplines; the one under the reading
 * line lights up and its live drawing plays in the sticky stage beside it.
 * On phones every discipline carries its own drawing inline.
 */
export function Capabilities() {
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const mobile = useIsMobile();

  useReveal(root);

  useIsoLayoutEffect(() => {
    const ol = list.current;
    if (!ol) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 821px)', () => {
      const items = Array.from(ol.querySelectorAll<HTMLElement>('[data-service]'));
      // One trigger for the whole index: the active item is the last one whose top
      // has crossed the reading line, so jumps (anchors, End key) never skip one.
      const pick = () => {
        const line = window.innerHeight * 0.62;
        let index = 0;
        items.forEach((item, i) => {
          if (item.getBoundingClientRect().top <= line) index = i;
        });
        setActive(index);
      };
      const trigger = ScrollTrigger.create({ trigger: ol, start: 'top 62%', end: 'bottom 62%', onUpdate: pick, onRefresh: pick });
      return () => trigger.kill();
    });
    return () => mm.revert();
  }, []);

  const current = services[active];

  return (
    <section ref={root} id="capabilities" className={styles.section} aria-labelledby="capabilities-title">
      <header className={`container ${styles.head}`}>
        <SectionLabel index="03">Our capabilities</SectionLabel>
        <h2 id="capabilities-title" className={styles.title}>
          <RevealLines as="span">Our capabilities</RevealLines>
        </h2>
        <p className={styles.intro} data-reveal>
          Six disciplines, practised together — so strategy, design and engineering never drift apart.
        </p>
      </header>

      <div className={`container ${styles.body}`}>
        <ol ref={list} className={styles.list}>
          {services.map((s, i) => (
            <li
              key={s.id}
              className={styles.item}
              data-service={s.id}
              data-active={i === active || undefined}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
            >
              <div className={styles.itemHead}>
                <span className={`mono ${styles.index}`}>{s.index}</span>
                <h3 className={styles.itemTitle}>{s.title}</h3>
              </div>
              {mobile && (
                <figure className={styles.inline}>
                  <CanvasVisual create={() => createVisual(s.visual)} className={styles.canvas} />
                  <figcaption className={`mono ${styles.caption}`}>{s.caption}</figcaption>
                </figure>
              )}
              <div className={styles.itemBody}>
                <p className={styles.line}>{s.line}</p>
                <p className={styles.desc}>{s.description}</p>
                <ul className={styles.deliverables} aria-label={`${s.title} — what we deliver`}>
                  {s.deliverables.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>

        {!mobile && (
          <div className={styles.stage}>
            <div className={styles.sticky}>
              <div className={styles.frame}>
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.div
                    key={current.id}
                    className={styles.layer}
                    initial={{ opacity: 0, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, filter: 'blur(0px)', transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }}
                    exit={{ opacity: 0, transition: { duration: 0.35 } }}
                  >
                    <CanvasVisual create={() => createVisual(current.visual)} className={styles.canvas} />
                  </motion.div>
                </AnimatePresence>
                <span className={`mono ${styles.frameIndex}`} aria-hidden="true">
                  03.{current.index}
                </span>
                <span className={`mono ${styles.frameTitle}`} aria-hidden="true">
                  {current.title}
                </span>
                <span className={styles.cornerTL} aria-hidden="true" />
                <span className={styles.cornerBR} aria-hidden="true" />
              </div>
              <p className={`mono ${styles.caption}`} aria-live="polite">
                {current.caption}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
