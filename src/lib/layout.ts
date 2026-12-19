// Width (px) from which the two-pane layout (navigation rail + content column) is used.
import { useSyncExternalStore } from 'react';

export const WIDE_MIN_WIDTH = 900;
export const WIDE_QUERY = `(min-width: ${WIDE_MIN_WIDTH}px)`;

const KEY = 'clearsweep.compact';

function readCache(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let compact = typeof window !== 'undefined' ? readCache() : false;
const listeners = new Set<() => void>();

export function getCompactMode(): boolean {
  return compact;
}

export function setCompactMode(value: boolean): void {
  try {
    window.localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
  }
  if (value === compact) return;
  compact = value;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia(WIDE_QUERY) : null;
  mq?.addEventListener('change', cb);
  return () => {
    listeners.delete(cb);
    mq?.removeEventListener('change', cb);
  };
}

function snapshot(): boolean {
  if (compact || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(WIDE_QUERY).matches;
}

export function useWideLayout(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

export function _resetLayoutForTests(): void {
  compact = false;
  listeners.clear();
}
