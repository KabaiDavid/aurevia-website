import { useSyncExternalStore } from 'react';

/** A minimal observable value, read through useSyncExternalStore. */
export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      if (Object.is(next, value)) return;
      value = next;
      listeners.forEach((l) => l());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type Store<T> = ReturnType<typeof createStore<T>>;

export function useStore<T>(store: Store<T>, serverValue?: T): T {
  return useSyncExternalStore(store.subscribe, store.get, () => (serverValue === undefined ? store.get() : serverValue));
}

/* ── App-wide stores ──────────────────────────────────────────────── */

export interface SectionMarker {
  index: string;
  label: string;
}

/** The section currently under the reading line; shown in the navigation. */
export const sectionStore = createStore<SectionMarker>({ index: '01', label: 'We create what’s next' });

export type TransitionPhase = 'idle' | 'covering' | 'covered' | 'revealing';
export const transitionStore = createStore<TransitionPhase>('idle');

/** Menu overlay open state. */
export const menuStore = createStore(false);

/* ── Page lifecycle ───────────────────────────────────────────────── */

type EnterListener = (initial: boolean) => void;
const enterListeners = new Set<EnterListener>();
let entered = false;

/**
 * Fires when the current page becomes visible: after the first-paint opening
 * on initial load, or when a page transition has revealed a new route.
 */
export function onPageEnter(listener: EnterListener): () => void {
  enterListeners.add(listener);
  return () => enterListeners.delete(listener);
}

export function emitPageEnter(initial: boolean) {
  entered = true;
  enterListeners.forEach((l) => l(initial));
}

export const hasEnteredOnce = () => entered;
