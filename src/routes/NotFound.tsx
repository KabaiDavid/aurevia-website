import { useEffect, useRef } from 'react';
import { projects } from '../content/projects';
import { Button } from '../components/Button';
import { TransitionLink } from '../components/TransitionLink';
import { RevealLines, useReveal } from '../motion/reveal';
import { sectionStore } from '../motion/store';
import styles from './Legal.module.css';

/** 404. Rendered for any unknown path, and prerendered as 404.html. */
export function NotFound() {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);
  useEffect(() => sectionStore.set({ index: '404', label: 'Not found' }), []);

  return (
    <div ref={root} className={`container ${styles.page} ${styles.notFound}`}>
      <p className={`mono ${styles.code}`}>Error 404</p>
      <h1 className={styles.giant}>
        <RevealLines as="span" trigger="enter" className={styles.giantChrome}>
          Not here.
        </RevealLines>
      </h1>
      <p className={styles.lede} data-reveal>
        The page you were looking for does not exist, or it has moved. Everything we have made is one step away.
      </p>
      <div className={styles.actions} data-reveal>
        <Button to="/" variant="solid">
          Back to the index
        </Button>
        <Button to="/#work" variant="line">
          Selected work
        </Button>
      </div>
      <ul className={styles.quick} data-reveal aria-label="Case studies">
        {projects.map((p) => (
          <li key={p.slug}>
            <TransitionLink to={`/work/${p.slug}`}>{p.name}</TransitionLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
