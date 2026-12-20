import { useRef, useState } from 'react';

/** Light or dark interface chrome (top bar, panels, dock). The 3D scene is not themed.
    Light is the default; the choice is kept per browser. index.html applies the saved
    choice before the first paint, so a dark page never flashes light on load. */
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'bedside.theme';

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function applyTheme(t: Theme) {
  const root = document.documentElement;
  // colours ease over for a moment, then the class goes so normal transitions are untouched
  root.classList.add('theme-anim');
  root.dataset.theme = t;
  window.setTimeout(() => root.classList.remove('theme-anim'), 320);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#14191f' : '#eef0f3');
  try { localStorage.setItem(THEME_KEY, t); } catch { /* private window: this session only */ }
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The theme and a toggle that flips the icon one full turn: the old symbol turns edge-on,
    the theme and symbol swap there, and the new one turns the rest of the way round. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const iconRef = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);

  const toggle = () => {
    if (busy.current) return;
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const el = iconRef.current;
    if (!el || !el.animate || reducedMotion()) {
      applyTheme(next);
      setTheme(next);
      return;
    }
    busy.current = true;
    const first = el.animate(
      [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)' }],
      { duration: 160, easing: 'cubic-bezier(0.5, 0, 1, 1)', fill: 'forwards' },
    );
    first.onfinish = () => {
      applyTheme(next);
      setTheme(next);
      const second = el.animate(
        [{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(360deg)' }],
        { duration: 440, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      );
      first.cancel();
      second.onfinish = second.oncancel = () => { busy.current = false; };
    };
  };

  return { theme, toggle, iconRef };
}
