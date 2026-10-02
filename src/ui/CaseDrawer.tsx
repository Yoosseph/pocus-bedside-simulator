/**
 * The patient's case: named presets, and an editor for every case parameter the engine has
 * (each kidney: hydronephrosis, length, cortex, echogenicity, an extra; the bladder: volume,
 * shape, Foley, contents, wall). Changes go to the ultrasound engine; the image and the 3D
 * scene (kidney size, the bladder, the balloon) follow.
 */
import { useState } from 'react';
import { EXTRAS, PRESETS, SHAPES, VOLUME_PRESETS, volumeMl, type Extra, type Hydro } from '../state/cases';
import { actions, useApp } from '../state/store';
import type { KidneyCase } from '../ultrasound/types';
import { Icon } from './icons';

const GROUPS = [...new Set(PRESETS.map((p) => p.group))];
const HYDRO: Hydro[] = ['none', 'mild', 'moderate', 'severe'];

/** top bar: the current case, opens the drawer */
export function CaseButton() {
  const presetId = useApp((s) => s.presetId);
  const open = useApp((s) => s.caseOpen);
  const name = presetId ? PRESETS.find((p) => p.id === presetId)?.name : 'Custom case';
  return (
    <button type="button" className={`case-btn ${open ? 'on' : ''}`} onClick={() => actions.toggleCaseDrawer()} aria-expanded={open} title="Choose or edit the patient's case">
      <Icon name="case" /> <span className="case-label">Case</span> <strong>{name}</strong>
    </button>
  );
}

export function CaseDrawer() {
  const open = useApp((s) => s.caseOpen);
  const presetId = useApp((s) => s.presetId);
  const c = useApp((s) => s.patientCase);
  const foley = useApp((s) => s.foley);
  const [tab, setTab] = useState<'presets' | 'right' | 'left' | 'bladder'>('presets');
  if (!open) return null;
  const preset = presetId ? PRESETS.find((p) => p.id === presetId) : null;
  return (
    <section className="panel case-drawer" aria-label="Patient case">
      <div className="case-head">
        <div>
          <h2 className="panel-title">Patient case</h2>
          <p className="case-now">{preset ? preset.finding : 'Edited: the image follows every change.'}</p>
        </div>
        <button type="button" className="icon-btn" onClick={() => actions.toggleCaseDrawer(false)} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className="case-tabs" role="tablist">
        {(['presets', 'right', 'left', 'bladder'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t === 'presets' ? 'Presets' : t === 'right' ? 'Right kidney' : t === 'left' ? 'Left kidney' : 'Bladder'}
          </button>
        ))}
      </div>
      <div className="case-body">
        {tab === 'presets' && GROUPS.map((g) => (
          <div key={g} className="case-group">
            <h3>{g}</h3>
            <div className="preset-list">
              {PRESETS.filter((p) => p.group === g).map((p) => (
                <button key={p.id} type="button" className={`preset ${p.id === presetId ? 'on' : ''}`} onClick={() => actions.applyPreset(p.id)} title={p.finding}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        ))}
        {(tab === 'right' || tab === 'left') && <KidneyEditor side={tab} k={c[tab]} />}
        {tab === 'bladder' && (
          <div className="case-form">
            <Field label="Volume" value={`${Math.round(volumeMl(c.bladder.volume))} mL`}>
              <input type="range" min={18} max={600} step={1} value={volumeMl(c.bladder.volume)}
                onChange={(e) => actions.editCase('bladder', { volume: Number(e.target.value) })} aria-label="Bladder volume (mL)" />
              <div className="chips">
                {VOLUME_PRESETS.map((v) => (
                  <button key={v.id} type="button" className={c.bladder.volume === v.id || c.bladder.volume === v.mL ? 'on' : ''} onClick={() => actions.editCase('bladder', { volume: v.id })}>{v.label}</button>
                ))}
              </div>
            </Field>
            <Field label="Shape" value={`factor ${SHAPES.find((s) => s.id === c.bladder.shape)?.factor.toFixed(2)}`}>
              <div className="chips">
                {SHAPES.map((s) => <button key={s.id} type="button" className={c.bladder.shape === s.id ? 'on' : ''} onClick={() => actions.editCase('bladder', { shape: s.id })}>{s.label}</button>)}
              </div>
            </Field>
            <Field label="Foley catheter" value={foley ? 'balloon in the bladder' : 'none'}>
              <Seg options={[['none', 'None'], ['balloon', 'In place']]} value={foley ? 'balloon' : 'none'} onChange={(v) => { if ((v === 'balloon') !== foley) actions.toggleFoley(); }} />
            </Field>
            <Field label="Contents">
              <Seg options={[['clear', 'Clear'], ['clot', 'Echodensity']]} value={c.bladder.contents} onChange={(v) => actions.editCase('bladder', { contents: v as 'clear' | 'clot' })} />
            </Field>
            <Field label="Wall">
              <Seg options={[['normal', 'Normal'], ['thick', 'Thick (6 mm)']]} value={c.bladder.wall} onChange={(v) => actions.editCase('bladder', { wall: v as 'normal' | 'thick' })} />
            </Field>
          </div>
        )}
      </div>
      <div className="case-foot">
        <button type="button" className="btn ghost" onClick={() => actions.applyPreset('normal')}>Back to normal</button>
      </div>
    </section>
  );
}

function KidneyEditor({ side, k }: { side: 'right' | 'left'; k: KidneyCase }) {
  const set = (patch: Partial<KidneyCase>) => actions.editCase(side, patch);
  return (
    <div className="case-form">
      <Field label="Hydronephrosis">
        <Seg options={HYDRO.map((h) => [h, h[0].toUpperCase() + h.slice(1)])} value={k.hydro} onChange={(v) => set({ hydro: v as Hydro })} />
      </Field>
      <Field label="Length" value={`${k.length} mm`}>
        <input type="range" min={70} max={130} step={1} value={k.length} onChange={(e) => set({ length: Number(e.target.value) })} aria-label={`${side} kidney length (mm)`} />
      </Field>
      <Field label="Cortex" value={`${k.cortex} mm`}>
        <input type="range" min={4} max={10} step={0.5} value={k.cortex} onChange={(e) => set({ cortex: Number(e.target.value) })} aria-label={`${side} kidney cortex (mm)`} />
      </Field>
      <Field label="Echogenicity">
        <Seg options={[['normal', 'Normal'], ['increased', 'Increased']]} value={k.echo} onChange={(v) => set({ echo: v as KidneyCase['echo'] })} />
      </Field>
      <Field label="Extra">
        <select value={k.extra} onChange={(e) => set({ extra: e.target.value as Extra })} aria-label={`${side} kidney extra finding`}>
          {EXTRAS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </Field>
      <button type="button" className="btn" onClick={() => set({ length: 80, cortex: 5, echo: 'increased' })}>Chronic disease (small, thin, bright)</button>
    </div>
  );
}

function Field({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <div className="field-head"><span>{label}</span>{value && <span className="field-value">{value}</span>}</div>
      {children}
    </div>
  );
}

function Seg({ options, value, onChange }: { options: string[][]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="chips seg">
      {options.map(([v, l]) => <button key={v} type="button" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}
