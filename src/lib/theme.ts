// Color theme helpers: check, apply and load the saved theme.
import type { Settings, Theme } from '../api/settings';
import { setCompactMode } from './layout';
import { call } from './transport';

const KEY = 'clearsweep.theme';

export function isTheme(v: unknown): v is Theme {
  return v === 'system' || v === 'light' || v === 'dark';
}

export function applyTheme(theme: Theme): void {
  const el = document.documentElement;
  if (theme === 'system') el.removeAttribute('data-theme');
  else el.setAttribute('data-theme', theme);
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
  }
}

export function initTheme(): void {
  try {
    const cached = window.localStorage.getItem(KEY);
    if (isTheme(cached)) applyTheme(cached);
  } catch {
  }
  void call<Settings>('settings.get')
    .then((s) => {
      if (isTheme(s.theme)) applyTheme(s.theme);
      setCompactMode(s.compactMode === true);
    })
    .catch(() => undefined);
}
