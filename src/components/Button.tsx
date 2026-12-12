import type { MouseEventHandler, ReactNode } from 'react';
import { Magnetic } from './Magnetic';
import { TransitionLink } from './TransitionLink';
import styles from './Button.module.css';

type Icon = 'arrow' | 'external' | 'down' | 'none';

interface ButtonProps {
  children: string;
  variant?: 'solid' | 'line' | 'quiet';
  size?: 'md' | 'lg';
  icon?: Icon;
  /** Internal route — runs a page transition. */
  to?: string;
  /** External URL — opens in a new tab. */
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /**
   * Work in progress: the button stays focusable (unlike `disabled`, which
   * would drop keyboard focus to the page) but is announced as unavailable.
   * The click handler is still called, so the caller must ignore it.
   */
  busy?: boolean;
  magnetic?: boolean;
  className?: string;
  ariaLabel?: string;
  /** Extra content inside the button (e.g. a progress indicator). */
  trailing?: ReactNode;
}

export function ButtonIcon({ icon }: { icon: Icon }) {
  if (icon === 'none') return null;
  const d =
    icon === 'external'
      ? 'M5 15 15 5M7 5h8v8'
      : icon === 'down'
        ? 'M10 3v14M4 11l6 6 6-6'
        : 'M3 10h14M11 4l6 6-6 6';
  return (
    <span className={styles.icon} aria-hidden="true">
      <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
        <path d={d} />
      </svg>
    </span>
  );
}

/** A button or link with a rolling label, a filled hover state and a magnetic field. */
export function Button({
  children,
  variant = 'solid',
  size = 'md',
  icon = 'arrow',
  to,
  href,
  onClick,
  type = 'button',
  disabled,
  busy,
  magnetic = variant !== 'quiet',
  className,
  ariaLabel,
  trailing,
}: ButtonProps) {
  const cls = [styles.button, styles[variant], styles[size], className].filter(Boolean).join(' ');
  const inner = (
    <>
      <span className={styles.fill} aria-hidden="true" />
      <span className={styles.label}>
        <span className={styles.text} data-text={children}>
          {children}
        </span>
      </span>
      <ButtonIcon icon={icon} />
      {trailing}
    </>
  );

  let el;
  if (to) {
    el = (
      <TransitionLink to={to} className={cls} aria-label={ariaLabel} data-cursor="link" onClick={onClick as MouseEventHandler<HTMLAnchorElement>}>
        {inner}
      </TransitionLink>
    );
  } else if (href) {
    el = (
      <a
        href={href}
        className={cls}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel ?? `${children} (opens in a new tab)`}
        data-cursor="link"
        onClick={onClick as MouseEventHandler<HTMLAnchorElement>}
      >
        {inner}
      </a>
    );
  } else {
    el = (
      <button
        type={type}
        className={cls}
        disabled={disabled}
        aria-disabled={busy || undefined}
        aria-label={ariaLabel}
        data-cursor="link"
        onClick={onClick as MouseEventHandler<HTMLButtonElement>}
      >
        {inner}
      </button>
    );
  }
  return magnetic ? <Magnetic>{el}</Magnetic> : el;
}
