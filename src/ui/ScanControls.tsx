/**
 * What each scan adds to the ultrasound panel, from its original app:
 *   gastric — the patient's position (supine / right lateral: "roll the patient"), the stomach's
 *             contents, and Measure: calipers on the frozen antrum → area → Perlas volume;
 *   cardiac — the patient's position (each window's own: left lateral for parasternal and
 *             apical, supine for subcostal; or one for all);
 *   lung    — the probe (linear, phased, curvilinear), the gain, the case;
 *   DVT     — the compression: press until the artery indents, and the call.
 * The renal scan adds nothing here (its case is in the Case drawer, as before).
 */
import { actions, useApp } from '../state/store';
import { useEngine } from './context';
import { GASTRIC_VOLUMES, LUNG_CASES, perlasVolume } from '../state/scanCases';
import { PressSlider } from './ProbeControls';
import type { ScanId } from '../scans/registry';

function Seg({ options, value, onChange, label }: { options: [string, string][]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="scan-seg" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={v} type="button" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

export function ScanControls({ scan }: { scan: ScanId }) {
  if (scan === 'gastric') return <GastricControls />;
  if (scan === 'cardiac') return <CardiacControls />;
  if (scan === 'lung') return <LungControls />;
  if (scan === 'dvt') return <DvtControls />;
  return null;
}

function GastricControls() {
  const engine = useEngine();
  const pos = useApp((s) => s.positions.gastric ?? 'supine');
  const c = useApp((s) => s.gastricCase);
  const frozen = useApp((s) => s.frozen);
  const calipers = useApp((s) => s.calipers);
  const measure = useApp((s) => s.measure);
  const contents = c.contents === 'solid' ? 'solid' : c.contents === 'empty' ? '0' : String(c.volume);
  const d = (calipers ?? []).map((k) => Math.hypot(k.a[0] - k.b[0], k.a[1] - k.b[1]) / 10);
  const area = d.length === 2 ? (Math.PI * d[0] * d[1]) / 4 : null;
  const vol = area != null ? Math.max(0, perlasVolume(area, c.age)) : null;
  return (
    <div className="scan-box">
      <div className="scan-row">
        <span className="ctl-label">Patient</span>
        <Seg label="Patient position" value={pos} options={[['supine', 'Supine'], ['rld', 'Right lateral']]} onChange={(v) => engine?.us.setPosition('gastric', v)} />
      </div>
      <div className="scan-row">
        <span className="ctl-label">Stomach</span>
        <Seg label="Stomach contents" value={contents}
          options={[...GASTRIC_VOLUMES.map((v) => [String(v), v ? `${v} mL` : 'Empty'] as [string, string]), ['solid', 'Solid']]}
          onChange={(v) => actions.setGastricCase(v === 'solid' ? { contents: 'solid' } : v === '0' ? { contents: 'empty', volume: 0 } : { contents: 'fluid', volume: +v })} />
      </div>
      <div className="measure">
        <div className="scan-row">
          <span className="ctl-label">Measure the antrum</span>
          {frozen
            ? <button type="button" className="tbtn" onClick={() => engine?.us.clearCalipers()}>Clear</button>
            : <button type="button" className="tbtn" onClick={() => engine?.us.toggleFreeze()}>Freeze &amp; measure</button>}
        </div>
        <p className="scan-note">
          {!frozen ? 'Right lateral, sagittal antrum: freeze, then click the outer wall twice across (d₁) and twice the other way (d₂).'
            : area == null ? `Click the antrum’s outer wall: ${d.length ? 'now d₂ (two clicks)' : 'd₁ (two clicks)'}.`
              : <>Area π·d₁·d₂/4 = <b>{area.toFixed(1)} cm²</b> → volume 27.0 + 14.6 × area − 1.28 × age = <b>{Math.round(vol!)} mL</b> ({(vol! / c.weight).toFixed(1)} mL/kg, {c.age} y, {c.weight} kg){pos !== 'rld' ? ' — the formula is for the right lateral position.' : '.'}</>}
        </p>
        {frozen && area != null && measure?.antrum != null && (
          <p className="scan-note">Engine: antrum {Number(measure.antrum).toFixed(1)} cm² (outer) in this image · case {c.contents === 'fluid' ? `${c.volume} mL clear fluid` : c.contents === 'solid' ? 'solid meal (formula does not apply)' : `empty${c.secretions ? `, ${c.secretions} mL secretions` : ''}`}.</p>
        )}
      </div>
    </div>
  );
}

function CardiacControls() {
  const engine = useEngine();
  const pos = useApp((s) => s.positions.cardiac ?? 'window');
  return (
    <div className="scan-box">
      <div className="scan-row">
        <span className="ctl-label">Patient</span>
        <Seg label="Patient position" value={pos} options={[['window', 'Per window'], ['decubitus', 'Left lateral'], ['supine', 'Supine']]}
          onChange={(v) => engine?.us.setPosition('cardiac', v === 'window' ? null : v)} />
      </div>
      <p className="scan-note">Per window: parasternal and apical in left lateral decubitus, subcostal supine — as the views were authored. Screen: cardiology convention, indicator on the right.</p>
    </div>
  );
}

function LungControls() {
  const l = useApp((s) => s.lung);
  return (
    <div className="scan-box">
      <div className="scan-row">
        <span className="ctl-label">Probe</span>
        <Seg label="Probe" value={l.probe} options={[['linear', 'Linear'], ['sector', 'Phased'], ['curved', 'Curvilinear']]} onChange={(v) => actions.setLung({ probe: v as typeof l.probe })} />
      </div>
      <div className="scan-row">
        <label className="ctl-label" htmlFor="lung-gain">Gain {l.gain} %</label>
        <input id="lung-gain" type="range" min={20} max={100} step={5} value={l.gain} onChange={(e) => actions.setLung({ gain: +e.target.value })} />
      </div>
      <div className="scan-row">
        <label className="ctl-label" htmlFor="lung-case">Case</label>
        <select id="lung-case" value={l.case} onChange={(e) => actions.setLung({ case: e.target.value })}>
          {LUNG_CASES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
    </div>
  );
}

const CALL: Record<string, { text: string; tone: string }> = {
  rest: { text: 'At rest — press until the artery indents', tone: '' },
  inadequate: { text: 'Not compressed enough: the artery has not indented', tone: 'warn' },
  compressible: { text: 'Compressible — no DVT at this point', tone: 'ok' },
  'non-compressible': { text: 'NON-COMPRESSIBLE — DVT', tone: 'bad' },
};

function DvtControls() {
  const m = useApp((s) => s.measure);
  const leg = useApp((s) => s.dvtCase.leg);
  const call = m?.call ? CALL[String(m.call)] : null;
  return (
    <div className="scan-box">
      <PressSlider max={15} label={`Compress (${leg} leg)`} />
      <div className={`call ${call?.tone ?? ''}`} role="status">
        <strong>{call?.text ?? 'Move to one of the six points'}</strong>
        {m && m.call !== 'rest' && m.indent != null && (
          <span>pressure {Number(m.press).toFixed(2)} · artery indented {(100 * Number(m.indent)).toFixed(0)} % · vein at {(100 * Number(m.residual)).toFixed(0)} % of its resting size{m.echodensity ? ' · echodensity in the lumen' : ''}</span>
        )}
      </div>
    </div>
  );
}
