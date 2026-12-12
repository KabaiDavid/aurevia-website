import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { navLinks } from '../content/site';
import { menuStore, sectionStore, transitionStore, useStore } from '../motion/store';
import { Button } from './Button';
import { Logo } from './Logo';
import { TransitionLink } from './TransitionLink';
import styles from './Nav.module.css';

export function Nav() {
  const section = useStore(sectionStore);
  const open = useStore(menuStore, false);
  const ref = useRef<HTMLElement>(null);

  // Hide while the visitor scrolls down, return on the slightest scroll up.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lastY = window.scrollY;
    let lastInput = 0;
    const markInput = () => (lastInput = performance.now());
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      const userDriven = performance.now() - lastInput < 1200;
      el.classList.toggle(styles.scrolled, y > 40);
      if (menuStore.get() || transitionStore.get() !== 'idle' || y < 160) el.classList.remove(styles.hidden);
      else if (delta > 6 && userDriven) el.classList.add(styles.hidden);
      else if (delta < -6) el.classList.remove(styles.hidden);
      lastY = y;
    };
    const events = ['wheel', 'touchmove', 'keydown'] as const;
    events.forEach((ev) => window.addEventListener(ev, markInput, { passive: true }));
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markInput));
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <header ref={ref} className={styles.nav} data-menu-open={open || undefined}>
      <div className={styles.inner}>
        <TransitionLink to="/" className={styles.brand} aria-label="AUREVIA Development Technologies — home">
          <Logo />
        </TransitionLink>

        <div className={styles.section} aria-hidden="true">
          <span className={styles.sectionIndex}>{section.index}</span>
          <span className={styles.sectionRule} />
          <span className={styles.sectionLabelWrap}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={section.label}
                className={styles.sectionLabel}
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                exit={{ y: '-100%', opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                {section.label}
              </motion.span>
            </AnimatePresence>
          </span>
        </div>

        <nav className={styles.links} aria-label="Primary">
          <ul>
            {navLinks.map((link) => (
              <li key={link.href}>
                <TransitionLink to={link.href} className={styles.link}>
                  <span className={styles.linkIndex}>{link.index}</span>
                  <span className={styles.linkText}>
                    <span data-text={link.label}>{link.label}</span>
                  </span>
                </TransitionLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.actions}>
          <Button to="/#contact" variant="line" className={styles.cta}>
            Start a project
          </Button>
          <button
            type="button"
            className={styles.menuButton}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            data-menu-toggle
            onClick={() => menuStore.set(!open)}
          >
            <span className={styles.menuLabel}>{open ? 'Close' : 'Menu'}</span>
            <span className={styles.burger} aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
