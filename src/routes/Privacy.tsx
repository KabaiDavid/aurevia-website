import { useEffect, useRef } from 'react';
import { site } from '../content/site';
import { SectionLabel } from '../components/SectionLabel';
import { TransitionLink } from '../components/TransitionLink';
import { RevealLines, useReveal } from '../motion/reveal';
import { sectionStore } from '../motion/store';
import styles from './Legal.module.css';

/** What this website does with personal data — which is very little. */
export function Privacy() {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);
  useEffect(() => sectionStore.set({ index: '—', label: 'Privacy' }), []);

  return (
    <div ref={root} className={`container ${styles.page}`}>
      <header className={styles.head}>
        <SectionLabel index="—">Privacy</SectionLabel>
        <h1 className={styles.title}>
          <RevealLines as="span" trigger="enter">
            Privacy note
          </RevealLines>
        </h1>
        <p className={styles.lede} data-reveal>
          This website collects as little as possible: only what you choose to send us through the contact form.
        </p>
      </header>

      <div className={styles.body}>
        <section data-reveal>
          <h2>What we receive</h2>
          <p>
            When you send the contact form we receive your name, your email address, your company if you give it, the services
            you selected and your message — together with the time it was sent and the page it was sent from. We use these
            details only to reply to you and to discuss your project.
          </p>
        </section>
        <section data-reveal>
          <h2>How it travels</h2>
          <p>
            The site is hosted on Cloudflare. Your message is sent over an encrypted connection to a Cloudflare Pages Function,
            which passes it to the studio’s own inbox or systems. It is never sold, shared for marketing, or used to profile
            you.
          </p>
        </section>
        <section data-reveal>
          <h2>No cookies, no tracking</h2>
          <p>
            This site sets no cookies of its own and runs no analytics, advertising or social-media trackers. Fonts are served
            from this site, not from a third party.
          </p>
        </section>
        <section data-reveal>
          <h2>Measured on your device</h2>
          <p>
            The “measured on your device” panel in the Technology section is calculated by your browser while you look at it.
            None of those readings leave your device.
          </p>
        </section>
        <section data-reveal>
          <h2>Live previews</h2>
          <p>
            Case studies link to the live preview of each project, and some can be loaded inside the page when you ask for it.
            Those previews are separate websites; once opened, their own policies apply.
          </p>
        </section>
        <section data-reveal>
          <h2>Your choices</h2>
          <p>
            You can ask us at any time to show you, correct or delete the messages you have sent us.{' '}
            {site.email ? (
              <>
                Write to <a href={`mailto:${site.email}`}>{site.email}</a>.
              </>
            ) : (
              <>
                Use the <TransitionLink to="/#contact">contact form</TransitionLink> and we will take care of it.
              </>
            )}
          </p>
        </section>
        <p className={`mono ${styles.updated}`} data-reveal>
          Last updated December 2026
        </p>
      </div>
    </div>
  );
}
