import { useEffect, useRef } from 'react';
import { Engine } from '../engine/Engine';
import { actions, getState, store, useApp } from '../state/store';
import { REGIONS, REGION_BY_ID } from '../anatomy/regions';
import type { LayerId } from '../state/store';

declare global {
  interface Window {
    /** test hook (tools/shots.mjs) */
    __bedside?: { engine: Engine; getState: typeof getState; actions: typeof actions; store: typeof store };
  }
}

export function App() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const engine = new Engine(sceneRef.current!, labelsRef.current!);
    window.__bedside = { engine, getState, actions, store };
    engine.start();
    return () => {
      engine.dispose();
      delete window.__bedside;
    };
  }, []);

  return (
    <div className="app">
      <div className="scene" ref={sceneRef}>
        <div className="label-layer" ref={labelsRef} />
      </div>
      <TopBar />
      <RegionPanel />
      <SystemsPanel />
      <StatusToast />
    </div>
  );
}

function TopBar() {
  const sex = useApp((s) => s.sex);
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden />
        <span className="brand-name">Bedside Ultrasound</span>
      </div>
      <div className="segmented" role="group" aria-label="Patient">
        <button type="button" className={sex === 'male' ? 'on' : ''} aria-pressed={sex === 'male'}>Male</button>
        <button type="button" disabled title="The female body arrives in a later phase">Female</button>
      </div>
    </header>
  );
}

function RegionPanel() {
  const region = useApp((s) => s.region);
  const hover = useApp((s) => s.hoverRegion);
  return (
    <nav className="panel regions" aria-label="Regions">
      <h2 className="panel-title">Regions</h2>
      <button type="button" className={`region-item bedside ${region === null ? 'active' : ''}`} onClick={() => actions.bedside()} aria-pressed={region === null}>
        <span className="key">0</span>
        <span className="region-text"><strong>Bedside</strong><small>The whole patient</small></span>
      </button>
      {REGIONS.map((r) => (
        <button
          key={r.id}
          type="button"
          className={`region-item ${region === r.id ? 'active' : ''} ${hover === r.id ? 'hover' : ''}`}
          aria-pressed={region === r.id}
          onClick={() => actions.selectRegion(r.id)}
          onPointerEnter={() => actions.setHover(r.id)}
          onPointerLeave={() => actions.setHover(null)}
        >
          <span className="key">{r.key}</span>
          <span className="region-text"><strong>{r.label}</strong><small>{r.blurb}</small></span>
        </button>
      ))}
    </nav>
  );
}

const LAYERS: { id: LayerId; label: string; swatch: string; key: string }[] = [
  { id: 'skin', label: 'Skin', swatch: '#e2b99c', key: 'S' },
  { id: 'skeleton', label: 'Skeleton', swatch: '#ece2cf', key: 'K' },
  { id: 'organs', label: 'Organs', swatch: '#a9493d', key: 'O' },
];

function SystemsPanel() {
  const layers = useApp((s) => s.layers);
  const open = useApp((s) => s.systemsOpen);
  return (
    <section className={`panel systems ${open ? 'open' : ''}`} aria-label="Systems">
      <button type="button" className="systems-toggle" onClick={() => actions.toggleSystems()} aria-expanded={open}>
        Systems
      </button>
      <h2 className="panel-title">Systems</h2>
      <ul className="layer-list">
        {LAYERS.map((l) => (
          <li key={l.id}>
            <label className="layer">
              <span className="swatch" style={{ background: l.swatch }} />
              <span className="layer-name">{l.label}</span>
              <span className="key small">{l.key}</span>
              <input type="checkbox" checked={layers[l.id]} onChange={() => actions.toggleLayer(l.id)} />
              <span className="switch" aria-hidden />
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatusToast() {
  const loading = useApp((s) => s.loading);
  const error = useApp((s) => s.error);
  const region = useApp((s) => s.region);
  if (error) return <div className="toast error" role="alert">{error}</div>;
  if (loading) {
    return (
      <div className="toast" role="status">
        Loading {loading.label.toLowerCase()}… <span className="bar"><span style={{ width: `${Math.round(loading.progress * 100)}%` }} /></span>
      </div>
    );
  }
  return region ? <div className="crumb" role="status">{REGION_BY_ID[region].label} · press 0 or Esc for the bedside</div> : null;
}
