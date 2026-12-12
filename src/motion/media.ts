import { useSyncExternalStore } from 'react';

const isBrowser = typeof window !== 'undefined';

interface MediaStore {
  subscribe: (cb: () => void) => () => void;
  get: () => boolean;
}
const stores = new Map<string, MediaStore>();

function mediaStore(query: string): MediaStore {
  let store = stores.get(query);
  if (!store) {
    store = {
      subscribe(cb: () => void) {
        if (!isBrowser) return () => {};
        const mql = window.matchMedia(query);
        mql.addEventListener('change', cb);
        return () => mql.removeEventListener('change', cb);
      },
      get: () => (isBrowser ? window.matchMedia(query).matches : false),
    };
    stores.set(query, store);
  }
  return store;
}

/** Subscribes to a media query. Always `serverValue` during SSR and hydration. */
export function useMedia(query: string, serverValue = false): boolean {
  const store = mediaStore(query);
  return useSyncExternalStore(store.subscribe, store.get, () => serverValue);
}

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
export const FINE_POINTER = '(hover: hover) and (pointer: fine)';
export const MOBILE = '(max-width: 820px)';

export const prefersReducedMotion = () => isBrowser && window.matchMedia(REDUCED_MOTION).matches;
export const hasFinePointer = () => isBrowser && window.matchMedia(FINE_POINTER).matches;
export const isMobileViewport = () => isBrowser && window.matchMedia(MOBILE).matches;

export const useReducedMotion = () => useMedia(REDUCED_MOTION);
export const useFinePointer = () => useMedia(FINE_POINTER);
export const useIsMobile = () => useMedia(MOBILE);
