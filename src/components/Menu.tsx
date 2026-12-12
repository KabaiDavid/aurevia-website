import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { site } from '../content/site';
import { lockScroll } from '../motion/scroll';
import { menuStore, useStore } from '../motion/store';
import { TransitionLink } from './TransitionLink';
import { Button } from './Button';
import styles from './Menu.module.css';

const items = [
  { label: 'Index', to: '/#top', index: '01' },
  { label: 'Selected work', to: '/#work', index: '02' },
  { label: 'Capabilities', to: '/#capabilities', index: '03' },
  { label: 'Why AUREVIA', to: '/#why', index: '04' },
  { label: 'Process', to: '/#process', index: '05' },
  { label: 'Technology', to: '/#technology', index: '06' },
  { label: 'Contact', to: '/#contact', index: '07' },
];

const EASE: [number, number, number, number] = [0.76, 0, 0.24, 1];
const OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function Menu() {
  const open = useStore(menuStore, false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    lockScroll(true);
    const toggle = document.querySelector<HTMLElement>('[data-menu-toggle]');
    const focusables = () => [toggle, ...Array.from(panel.current?.querySelectorAll<HTMLElement>('a, button') ?? [])].filter(Boolean) as HTMLElement[];
    const first = window.setTimeout(() => panel.current?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true }), 350);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        menuStore.set(false);
        toggle?.focus();
      }
      if (e.key === 'Tab') {
        const list = focusables();
        const i = list.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          list[list.length - 1]?.focus();
        } else if (!e.shiftKey && i === list.length - 1) {
          e.preventDefault();
          list[0]?.focus();
        }
      }
    };
    const onResize = () => window.matchMedia('(min-width: 1100px)').matches && menuStore.set(false);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      lockScroll(false);
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panel}
          id="site-menu"
          className={styles.menu}
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          initial={{ clipPath: 'inset(0% 0% 100% 0%)' }}
          animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          exit={{ clipPath: 'inset(0% 0% 100% 0%)', transition: { duration: 0.7, ease: EASE, delay: 0.15 } }}
          transition={{ duration: 0.85, ease: EASE }}
        >
          <div className={styles.glow} aria-hidden="true" />
          <nav className={styles.nav} aria-label="Menu">
            <ol className={styles.list}>
              {items.map((item, i) => (
                <li key={item.to} className={styles.item}>
                  <motion.span
                    className={styles.itemInner}
                    initial={{ y: '110%' }}
                    animate={{ y: '0%', transition: { duration: 1, ease: OUT, delay: 0.32 + i * 0.055 } }}
                    exit={{ y: '-110%', transition: { duration: 0.45, ease: EASE, delay: i * 0.02 } }}
                  >
                    <TransitionLink to={item.to} className={styles.link}>
                      <span className={styles.index}>{item.index}</span>
                      <span className={styles.label}>{item.label}</span>
                    </TransitionLink>
                  </motion.span>
                </li>
              ))}
            </ol>
          </nav>
          <motion.footer
            className={styles.footer}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.7, duration: 0.8, ease: OUT } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          >
            <Button to="/#contact" variant="solid">
              Start a project
            </Button>
            {site.email && (
              <a className={styles.email} href={`mailto:${site.email}`}>
                {site.email}
              </a>
            )}
            <p className={`mono ${styles.manifesto}`}>{site.manifesto}</p>
          </motion.footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
