import { useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { Engine } from '../engine/Engine';
import { actions, getState, store, useApp } from '../state/store';
import { EngineContext } from './context';
import { LayersPanel } from './LayersPanel';
import { RegionDock } from './RegionDock';
import { UltrasoundPanel } from './UltrasoundPanel';
import { Icon } from './icons';
import { CaseButton, CaseDrawer } from './CaseDrawer';
import { ContactButton } from './ContactDialog';
import { SCANS } from '../scans/registry';
import { PROJECT_NAME, SOURCE_URL } from '../meta/project';
import { useTheme } from './theme';

declare global {
  interface Window {
    /** test hook (tools/shots.mjs) */
    __bedside?: { engine: Engine; getState: typeof getState; actions: typeof actions; store: typeof store };
  }
}

export function App() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const region = useApp((s) => s.region);
  const sex = useApp((s) => s.sex);

  // one engine per patient: switching the sex disposes it and starts the other body
  useEffect(() => {
    const e = new Engine(sceneRef.current!, labelsRef.current!);
    window.__bedside = { engine: e, getState, actions, store };
    setEngine(e);
    e.start();
    return () => {
      e.dispose();
      delete window.__bedside;
    };
  }, [sex]);

  return (
    <EngineContext.Provider value={engine}>
      <div className={`app ${region ? 'inspecting' : ''}`}>
        <div className="scene" ref={sceneRef}>
          <div className="label-layer" ref={labelsRef} />
        </div>
        <TopBar />
        <PhoneIntro />
        <LayersPanel />
        <CaseDrawer />
        <RegionDock />
        <div className="view-bar">
          <ResetView />
          <QualityToggle />
        </div>
        {region && <UltrasoundPanel key={region} />}
        <StatusToast />
      </div>
      <Analytics />
    </EngineContext.Provider>
  );
}

function TopBar() {
  const sex = useApp((s) => s.sex);
  const scan = useApp((s) => (s.region || s.dockScan === 'all' ? s.scan : s.dockScan));
  const allScans = useApp((s) => !s.region && s.dockScan === 'all');
  return (
    <header className="topbar">
      <div className="topbar-start">
        <ThemeToggle />
        <div className="brand">
          <span className="brand-name">{PROJECT_NAME}</span>
          {!allScans && <span className="brand-sub">{scan === 'renal' ? 'Renal · bladder POCUS' : `${SCANS[scan].label} POCUS · ${SCANS[scan].sub.toLowerCase()}`}</span>}
        </div>
      </div>
      <nav className="topbar-nav" aria-label="Main">
        <CaseButton />
        <ContactButton />
        <a className="nav-btn" href={SOURCE_URL} target="_blank" rel="noopener noreferrer"
          title="Open source (AGPL-3.0). For education only: not medical advice and not a diagnostic device.">
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>
          <span className="nav-label">Source</span>
        </a>
        <span className="nav-sep" aria-hidden />
        <div className="segmented nav-patient" role="group" aria-label="Patient">
          <button type="button" className={sex === 'male' ? 'on' : ''} aria-pressed={sex === 'male'} onClick={() => actions.setSex('male')}>Male</button>
          <button type="button" className={sex === 'female' ? 'on' : ''} aria-pressed={sex === 'female'} onClick={() => actions.setSex('female')}>Female</button>
        </div>
      </nav>
    </header>
  );
}

/** Phones only (app.css): the top bar has no room for the name, so it sits over the scene with
    what to do first; gone once a region is open. */
function PhoneIntro() {
  const region = useApp((s) => s.region);
  if (region) return null;
  return (
    <div className="phone-intro">
      <h1>{PROJECT_NAME}</h1>
      <p>Tap a numbered spot to scan</p>
      <p className="phone-note">
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1.75" y="2.5" width="12.5" height="8.5" rx="1.5" /><path d="M5.5 14h5M8 11v3" /></svg>
        Works best on a computer
      </p>
    </div>
  );
}

/** Left of the name: sun in the light theme, moon in the dark one. */
function ThemeToggle() {
  const { theme, toggle, iconRef } = useTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-pressed={dark}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'}>
      <span className="theme-icon" ref={iconRef}><Icon name={dark ? 'moon' : 'sun'} size={17} /></span>
    </button>
  );
}

/** Bottom left: back to the opening view from anywhere (key H / Home). */
function ResetView() {
  return (
    <button type="button" className="reset-view" onClick={() => actions.resetView()} title="Back to the start: bedside view, default layers (H)">
      <Icon name="home" /> <span>Reset view</span> <kbd>H</kbd>
    </button>
  );
}

const TIP_KEY = 'bedside.qualityTip';

/** Show the Performance tip once per browser, after the body has loaded. Not in test runs (?quality=). */
function useQualityTip() {
  const loading = useApp((s) => s.loading);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (loading) return;
    try {
      if (new URLSearchParams(location.search).has('quality') || localStorage.getItem(TIP_KEY)) return;
    } catch { return; }
    // wait until the scene has been idle a moment, so the tip doesn't appear between loading steps
    const t = setTimeout(() => setShow(true), 4000);
    return () => clearTimeout(t);
  }, [loading]);
  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem(TIP_KEY, '1'); } catch { /* private window: this session only */ }
  };
  return [show, dismiss] as const;
}

/** Next to Reset view: Quality (full resolution while moving, the default) or Performance
    (lower resolution while moving, for slower computers). */
function QualityToggle() {
  const quality = useApp((s) => s.quality);
  const region = useApp((s) => s.region);
  // phones, with a region open: folded into one button (app.css), so it doesn't cover the body
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [region]);
  const [tip, dismissTip] = useQualityTip();
  const choose = (q: 'standard' | 'high') => { actions.setQuality(q); dismissTip(); setOpen(false); };
  return (
    <div className={`quality-wrap ${open ? 'open' : ''}`}>
      {tip && (
        <div className="quality-tip" role="status">
          <p>Experiencing lag? Switch to <strong>Performance</strong> for smoother movement.</p>
          <div className="quality-tip-actions">
            <button type="button" className="quality-tip-primary" onClick={() => choose('standard')}>Use Performance</button>
            <button type="button" className="quality-tip-dismiss" onClick={dismissTip}>Got it</button>
          </div>
        </div>
      )}
      <button type="button" className="quality-fold" aria-expanded={open} aria-label="Graphics quality" onClick={() => setOpen(!open)}>
        <Icon name={open ? 'close' : 'sliders'} />
      </button>
      <div className="segmented quality-toggle" role="group" aria-label="Graphics">
        <span className="quality-label" aria-hidden>Graphics</span>
        <button type="button" className={quality === 'high' ? 'on' : ''} aria-pressed={quality === 'high'} onClick={() => choose('high')} title="Quality: full resolution all the time (best on fast computers)">
          Quality
        </button>
        <button type="button" className={quality === 'standard' ? 'on' : ''} aria-pressed={quality === 'standard'} onClick={() => choose('standard')} title="Performance: lower resolution while moving, sharp when still (smoother on slower computers)">
          Performance
        </button>
      </div>
    </div>
  );
}

function StatusToast() {
  const loading = useApp((s) => s.loading);
  const error = useApp((s) => s.error);
  const usError = useApp((s) => s.usError);
  if (error || usError) return <div className="toast error" role="alert">{error ?? usError}</div>;
  if (loading) {
    return (
      <div className="toast" role="status">
        <span className="spinner" aria-hidden /> Loading {loading.label.toLowerCase()}
        <span className="bar"><span style={{ width: `${Math.round(loading.progress * 100)}%` }} /></span>
      </div>
    );
  }
  return null;
}
