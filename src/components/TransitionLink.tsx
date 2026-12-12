import { forwardRef, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { usePageTransition, type ImageRequest } from '../transition/Transition';
import { scrollToTarget } from '../motion/scroll';
import { menuStore } from '../motion/store';

interface TransitionLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
  children: ReactNode;
  /** Return an image to expand into the next page instead of the blade shutter. */
  image?: () => ImageRequest | null;
}

const isModified = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

/**
 * An internal link that runs a page transition. Same-page hash links scroll
 * smoothly instead. Modified clicks (new tab, etc.) behave natively.
 */
export const TransitionLink = forwardRef<HTMLAnchorElement, TransitionLinkProps>(function TransitionLink(
  { to, image, onClick, children, ...rest },
  ref,
) {
  const { go } = usePageTransition();
  const location = useLocation();

  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || isModified(e) || rest.target === '_blank') return;
    const url = new URL(to, window.location.origin);
    e.preventDefault();
    if (url.pathname === location.pathname) {
      const wasOpen = menuStore.get();
      menuStore.set(false);
      const run = () => (url.hash ? scrollToTarget(url.hash) : scrollToTarget(0));
      if (wasOpen) window.setTimeout(run, 420);
      else run();
      if (url.hash !== location.hash) window.history.replaceState(window.history.state, '', url.pathname + url.hash);
      return;
    }
    go(url.pathname + url.search + url.hash, { image: image?.() ?? undefined });
  };

  return (
    <Link ref={ref} to={to} onClick={handle} {...rest}>
      {children}
    </Link>
  );
});
