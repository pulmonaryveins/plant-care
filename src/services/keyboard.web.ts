import { useSyncExternalStore } from 'react';

// iPhone Safari does not shrink the page when the keyboard opens: it pans the whole page up instead, which
// pushes headers off screen and leaves the floating nav stranded above the keyboard. Instead we size the app
// to the visible area (CSS var --app-height, used by #root in public/index.html) and undo the pan.

const listeners = new Set<() => void>();
let open = false;
let started = false;

function update() {
  const vv = window.visualViewport;
  if (!vv) return;
  document.documentElement.style.setProperty('--app-height', `${Math.round(vv.height)}px`);
  if (window.scrollY !== 0) window.scrollTo(0, 0);
  // Anything taller than an accessory bar counts as a keyboard.
  const next = window.innerHeight - vv.height > 120;
  if (next !== open) {
    open = next;
    listeners.forEach((l) => l());
  }
}

function start() {
  if (started || typeof window === 'undefined' || !window.visualViewport) return;
  started = true;
  window.visualViewport.addEventListener('resize', update);
  window.visualViewport.addEventListener('scroll', update);
  update();
}

function subscribe(l: () => void) {
  start();
  listeners.add(l);
  return () => listeners.delete(l);
}

/** True while the on-screen keyboard is up. Also keeps the app sized to the visible area. */
export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open, () => false);
}
