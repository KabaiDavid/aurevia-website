import type { ReactNode } from 'react';
import styles from './SectionLabel.module.css';

/** The mono index line that opens every section: "02 —— Selected work". */
export function SectionLabel({ index, children, className }: { index: string; children: ReactNode; className?: string }) {
  return (
    <p className={`mono ${styles.label} ${className ?? ''}`}>
      <span className={styles.index}>{index}</span>
      <span className={styles.rule} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
