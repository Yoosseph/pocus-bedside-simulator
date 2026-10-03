/**
 * The ultrasound view for the inspected region: the engine's image as Yuriy's original apps
 * drew it (sector, depth scale, orientation dot, labels, nearest-view line), with its probe
 * controls and readouts, the standard views of the region, the inspection layers, and what the
 * region's scan adds: the patient's position (gastric, cardiac), the probe and gain (lung), the
 * compression call (DVT) and the antral measurement (gastric).
 */
import { useEffect, useRef } from 'react';
import { REGION_BY_ID } from '../anatomy/regions';
import { PEEL_STEPS } from '../anatomy/layers';
import { actions, getState, setState, useApp } from '../state/store';
import { useEngine } from './context';
import { Icon } from './icons';
import { TiltPad, RotateKnob, PressSlider } from './ProbeControls';
import { ScanControls } from './ScanControls';
import type { ProbeKind } from '../scans/registry';

const fmtRot = (f: number) => (Math.abs(f) < 0.5 ? '0°' : `${f > 0 ? '↺' : '↻'} ${Math.abs(f).toFixed(0)}°`);
const fmtTilt = (f: number, pos: string, neg: string) => (Math.abs(f) < 0.5 ? '0°' : `${f > 0 ? pos : neg} ${Math.abs(f).toFixed(0)}°`);
const stars = (n: number) => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
const PROBE_LABEL: Record<ProbeKind, string> = { curvilinear: 'curvilinear 2–5 MHz', phased: 'phased array 1–5 MHz', linear: 'linear 5–13 MHz' };

export function UltrasoundPanel() {
  const engine = useEngine();
  const region = useApp((s) => s.region)!;
  const usReady = useApp((s) => s.usReady);
  const usError = useApp((s) => s.usError);
  const win = useApp((s) => s.win);
  const lungProbe = useApp((s) => s.lung.probe);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const r = REGION_BY_ID[region];

  useEffect(() => {
    const us = engine?.us;
    const cv = canvasRef.current;
    if (!us || !cv) return;
    us.attachScreen(cv);
    const ro = new ResizeObserver(() => us.redraw());
    ro.observe(cv);
    return () => { ro.disconnect(); us.detachScreen(); };
  }, [engine]);

  const us = engine?.us;
  const info = us?.infoFor(r.scan);
  const views = r.views.map((id) => info?.views.find((v) => v.id === id)).filter((v): v is NonNullable<typeof v> => !!v);
  const w = info?.windows[win];
  const probe: ProbeKind = r.scan === 'lung' ? (lungProbe === 'linear' ? 'linear' : lungProbe === 'curved' ? 'curvilinear' : 'phased') : w?.probe ?? 'curvilinear';
  const viewName = (v: { id: string; name: string; short: string }) => (r.scan === 'renal' ? v.name.replace(/^(Right|Left) kidney, |^Bladder, /, '') : v.short);
  return (
    <aside className="us-panel" aria-label="Ultrasound">
      <div className="us-head">
        <button type="button" className="icon-btn" onClick={() => actions.bedside()} aria-label="Back to the bedside"><Icon name="back" /></button>
        <div className="us-title">
          <span className="eyebrow">Ultrasound · {PROBE_LABEL[probe]}</span>
          <strong>{r.label}</strong>
        </div>
        <span className={`live ${usError ? 'failed' : usReady ? '' : 'wait'}`} title={usError ?? undefined}>{usError ? 'Not running' : usReady ? 'Live' : 'Starting…'}</span>
      </div>

      <div className="us-screen">
        <canvas ref={canvasRef} className="us-canvas" aria-label="Ultrasound image" onPointerDown={(e) => engine?.us.caliperAt(e.nativeEvent)} />
      </div>

      <Toolbar />

      <div className={`us-views ${views.length > 4 ? 'many' : ''}`} role="group" aria-label="Standard views">
        {views.map((v) => <ViewButton key={v.id} id={v.id} name={viewName(v)} />)}
      </div>

      <ScanControls scan={r.scan} />

      <div className="us-controls">
        <div className="pad-wrap">
          <span className="ctl-label">Tilt <small>drag the dot</small></span>
          <TiltPad />
        </div>
        <div className="knob-wrap">
          <span className="ctl-label">Rotate</span>
          <RotateKnob />
          {w?.press && r.scan !== 'dvt' && <PressSlider max={w.press[1]} />}
        </div>
        <Readouts />
      </div>

      <Nearest />

      <InspectControls />
      <p className="us-hint">Drag the probe on the body to slide it · wheel over it to rotate · keys: arrows slide, Q/E rotate, W/S fan, A/D rock, [ ] depth, F freeze{r.scan !== 'renal' && w?.press ? ' · Z/X press' : ''}</p>
    </aside>
  );
}

function Toolbar() {
  const engine = useEngine();
  const depth = useApp((s) => s.depth);
  const labels = useApp((s) => s.labels);
  const frozen = useApp((s) => s.frozen);
  const us = engine?.us;
  const save = async () => {
    const blob = await us?.screen?.toBlob();
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ultrasound-${getState().win}-${Date.now()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="us-toolbar">
      <div className="stepper" role="group" aria-label="Depth">
        <button type="button" onClick={() => us?.setDepth(depth - 10)} aria-label="Shallower"><Icon name="minus" size={16} /></button>
        <span className="stepper-val">{(depth / 10).toFixed(0)} cm</span>
        <button type="button" onClick={() => us?.setDepth(depth + 10)} aria-label="Deeper"><Icon name="plus" size={16} /></button>
      </div>
      <button type="button" className={`tbtn ${labels ? 'on' : ''}`} aria-pressed={labels} onClick={() => actions.toggleLabels()}><Icon name="label" size={16} /> Labels</button>
      <button type="button" className={`tbtn ${frozen ? 'on' : ''}`} aria-pressed={frozen} onClick={() => us?.toggleFreeze()}><Icon name={frozen ? 'play' : 'freeze'} size={16} /> {frozen ? 'Live' : 'Freeze'}</button>
      <button type="button" className="tbtn" onClick={save}><Icon name="save" size={16} /> Save</button>
      <button type="button" className="tbtn" onClick={() => us?.reset()} title="Probe back to the window's start (R)"><Icon name="reset" size={16} /></button>
    </div>
  );
}

function ViewButton({ id, name }: { id: string; name: string }) {
  const engine = useEngine();
  const target = useApp((s) => s.targetView);
  const nearest = useApp((s) => s.nearest);
  const on = nearest?.view?.id === id;
  return (
    <button type="button" className={`view-btn ${on ? 'on' : ''} ${target === id ? 'target' : ''}`} onClick={() => engine?.us.goToView(id)}>
      <Icon name="target" size={16} />
      <span>{name}</span>
      {on && <em>{stars(nearest!.stars)}</em>}
    </button>
  );
}

function Readouts() {
  const probe = useApp((s) => s.probe);
  const win = useApp((s) => s.win);
  const scan = useApp((s) => s.scan);
  const indicator = useApp((s) => s.indicator);
  let pos: string, press: string | null = null;
  if (scan === 'renal') {
    const flank = win !== 'pelvis';
    pos = flank ? `${probe.u >= 0 ? '+' : ''}${Math.round(probe.u)} fwd · ${Math.round(-probe.v - 62)} ↓xiph` : `${Math.round(probe.u + 12)} · ${Math.round(-probe.v - 62)} ↓xiph`;
    if (!flank) press = `${Math.round(probe.press)} mm`;
  } else if (scan === 'lung') {
    pos = `θ ${Math.round(probe.u)}° · z ${Math.round(probe.v)}`;
  } else if (scan === 'dvt') {
    pos = `${Math.round(-probe.v)} mm ↓crease · ${probe.u >= 0 ? '+' : ''}${Math.round(probe.u)}`;
    press = `${Math.round(probe.press)} mm`;
  } else {
    pos = `${Math.round(probe.u + 12)} · ${Math.round(-probe.v - 62)} ↓xiph`;
    if (probe.press) press = `${Math.round(probe.press)} mm`;
  }
  const rows: [string, string][] = [
    ['Footprint', pos],
    ['Indicator', indicator || '—'],
    ['Rotate', fmtRot(probe.rot)],
    ['Fan', fmtTilt(probe.fan, '+', '−')],
    ['Rock', fmtTilt(probe.rock, '▲ head', '▼ feet')],
  ];
  if (press) rows.push(['Press', press]);
  return (
    <dl className="readouts">
      {rows.map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
      ))}
    </dl>
  );
}

function Nearest() {
  const n = useApp((s) => s.nearest);
  const inImage = useApp((s) => s.inImage);
  return (
    <div className={`nearest ${n?.view ? 'ok' : ''}`}>
      <span className="eyebrow">Nearest standard view</span>
      <div className="nearest-name">
        <strong>{n?.view ? n.view.name : 'No standard view'}</strong>
        {n?.view && <span className="stars" aria-label={`${n.stars} of 3 stars`}>{stars(n.stars)}</span>}
      </div>
      <p>{n?.view ? n.view.teach : n?.closest ? `Closest: ${n.closest.name}${n.closest.how ? ` — ${n.closest.how}` : ''}` : 'Move the probe, or pick a standard view above.'}</p>
      {inImage && <p className="in-image"><b>In this image:</b> {inImage}</p>}
    </div>
  );
}

function InspectControls() {
  const depth = useApp((s) => s.peelDepth);
  const isolate = useApp((s) => s.isolate);
  return (
    <div className="inspect">
      <div className="inspect-row">
        <label htmlFor="peel" className="ctl-label">Opened around the probe</label>
        <span className="inspect-val">{depth === 0 ? 'nothing' : PEEL_STEPS.slice(1, depth + 1).join(' · ').toLowerCase()}</span>
      </div>
      <input id="peel" type="range" min={0} max={4} step={1} value={depth} onChange={(e) => actions.setPeelDepth(+e.target.value)} />
      <button type="button" className={`tbtn wide ${isolate ? 'on' : ''}`} aria-pressed={isolate} onClick={() => actions.toggleIsolate()}>
        <Icon name="isolate" size={16} /> {isolate ? 'Show the whole body' : 'Isolate this region'}
      </button>
    </div>
  );
}

// keep the setter referenced for tooling that pokes the store directly
void setState;
