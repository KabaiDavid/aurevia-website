import { useRef } from 'react';
import { site } from '../content/site';
import { ContactForm } from '../components/ContactForm';
import { SectionLabel } from '../components/SectionLabel';
import { RevealLines, useReveal } from '../motion/reveal';
import styles from './Contact.module.css';

const NEXT = [
  { index: '01', text: 'Your message comes straight to the studio and is read in full.' },
  { index: '02', text: 'We reply to arrange a conversation about your goals, audience and timing.' },
  { index: '03', text: 'You receive a written proposal: concept, scope, plan and investment.' },
];

/** 07 — Let’s build something extraordinary. */
export function Contact() {
  const root = useRef<HTMLElement>(null);
  useReveal(root);

  return (
    <section ref={root} id="contact" className={styles.section} aria-labelledby="contact-title">
      <div className={styles.glow} aria-hidden="true" />
      <div className={`container ${styles.inner}`}>
        <SectionLabel index="07">Start a project</SectionLabel>
        <h2 id="contact-title" className={styles.title}>
          <RevealLines as="span">Let’s build something</RevealLines>
          <RevealLines as="span" delay={0.12} className={styles.chromeLine}>
            extraordinary.
          </RevealLines>
        </h2>

        <div className={styles.grid}>
          <div className={styles.aside}>
            <p className={styles.lede} data-reveal>
              Tell us about the idea, the problem or the ambition. Whether it is a new website, a store, an intelligent system
              or something that does not have a name yet — start here.
            </p>
            {site.email && (
              <p className={styles.direct} data-reveal>
                <span className="mono">Or write directly</span>
                <a href={`mailto:${site.email}`} className={styles.email} data-cursor="link">
                  {site.email}
                </a>
              </p>
            )}
            <div className={styles.next} data-reveal>
              <p className={`mono ${styles.nextTitle}`}>What happens next</p>
              <ol>
                {NEXT.map((n) => (
                  <li key={n.index}>
                    <span className="mono">{n.index}</span>
                    <span>{n.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <div className={styles.formCol} data-reveal>
            <ContactForm />
          </div>
        </div>
      </div>
    </section>
  );
}
