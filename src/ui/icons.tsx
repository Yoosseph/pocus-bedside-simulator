/** Small line icons (inline SVG, 18 px, currentColor). */
const PATHS: Record<string, string> = {
  eye: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  'eye-off': 'M3 3l18 18 M10.6 5.6A10 10 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3 3.8 M6.4 6.5A17 17 0 0 0 2 12s3.6 6.5 10 6.5a9.6 9.6 0 0 0 4.3-1',
  layers: 'M12 3 2 8l10 5 10-5-10-5Z M2 13l10 5 10-5 M2 17.5l10 5 10-5',
  peel: 'M12 3 2 8l10 5 10-5-10-5Z M7 15l5 2.5 5-2.5 M12 13v8 M9 18l3 3 3-3',
  restore: 'M12 21 2 16l10-5 10 5-10 5Z M7 9l5-2.5L17 9 M12 11V3 M9 6l3-3 3 3',
  close: 'M6 6l12 12M18 6 6 18',
  bed: 'M3 18V8 M3 14h18v4 M21 14v-2a3 3 0 0 0-3-3h-7v5 M7 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  probe: 'M9 3h6v8l2 3a6 6 0 0 1-10 0l2-3V3Z M7 17h10',
  freeze: 'M9 5v14 M15 5v14',
  play: 'M7 5l12 7-12 7V5Z',
  label: 'M4 5h16v10H9l-5 4V5Z',
  save: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  reset: 'M4 12a8 8 0 1 0 2.3-5.7 M4 4v4h4',
  isolate: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  target: 'M12 2v4M12 18v4M2 12h4M18 12h4 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  back: 'M15 5l-7 7 7 7',
  home: 'M3 11.5 12 4l9 7.5 M5.5 9.5V20h5v-5.5h3V20h5V9.5',
  case: 'M9 4h6v3H9V4Z M7 5.5H5.5v15h13v-15H17 M8.5 11h7 M8.5 14.5h7 M8.5 18h4',
  mail: 'M3.5 6h17v12h-17V6Z M3.5 6.5 12 13l8.5-6.5',
  sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4',
  sliders: 'M4 8h9 M18 8h2 M4 16h2 M11 16h9 M15.5 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M8.5 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  moon: 'M20 14.2A8 8 0 0 1 9.8 4 8 8 0 1 0 20 14.2Z',
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}
