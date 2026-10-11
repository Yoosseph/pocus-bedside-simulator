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
import { SCANS } from '../scans/registry';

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
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 24 24" aria-hidden>
          <path d="M12 3c-4.6 0-8.4 3.3-9 7.7h18C20.4 6.3 16.6 3 12 3Z" fill="currentColor" opacity=".9" />
          <path d="M5 12.6 12 21l7-8.4H5Z" fill="currentColor" opacity=".45" />
        </svg>
        <div className="brand-text">
          <span className="brand-name">Temporary Placeholder Name</span>
          <span className="brand-sub">{allScans ? 'All scans · pick a region' : scan === 'renal' ? 'Renal · bladder POCUS' : `${SCANS[scan].label} POCUS · ${SCANS[scan].sub.toLowerCase()}`}</span>
        </div>
      </div>
      <div className="topbar-right">
        <CaseButton />
        <div className="segmented" role="group" aria-label="Patient">
          <button type="button" className={sex === 'male' ? 'on' : ''} aria-pressed={sex === 'male'} onClick={() => actions.setSex('male')}>Male</button>
          <button type="button" className={sex === 'female' ? 'on' : ''} aria-pressed={sex === 'female'} onClick={() => actions.setSex('female')}>Female</button>
        </div>
      </div>
    </header>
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

/** Next to Reset view: Standard (lower resolution while moving) or High (always full; for fast machines). */
function QualityToggle() {
  const quality = useApp((s) => s.quality);
  return (
    <div className="segmented quality-toggle" role="group" aria-label="Render quality">
      <button type="button" className={quality === 'standard' ? 'on' : ''} aria-pressed={quality === 'standard'} onClick={() => actions.setQuality('standard')} title="Standard: lower resolution while moving, sharp when still (smooth on most computers)">
        <span className="q-long">Standard</span><span className="q-short">Std</span>
      </button>
      <button type="button" className={quality === 'high' ? 'on' : ''} aria-pressed={quality === 'high'} onClick={() => actions.setQuality('high')} title="High quality: full resolution while moving, no blur (needs a fast computer)">
        <span className="q-long">High quality</span><span className="q-short">HQ</span>
      </button>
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
