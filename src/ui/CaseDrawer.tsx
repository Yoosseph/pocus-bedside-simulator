/**
 * The patient's case: named presets, and an editor for every case parameter the engine has
 * (each kidney: hydronephrosis, length, cortex, echogenicity, an extra; the bladder: volume,
 * shape, Foley, contents, wall). Changes go to the ultrasound engine; the image and the 3D
 * scene (kidney size, the bladder, the balloon) follow.
 */
import { useState } from 'react';
import { EXTRAS, PRESETS, SHAPES, VOLUME_PRESETS, volumeMl, type Extra, type Hydro } from '../state/cases';
import { actions, useApp } from '../state/store';
import { DVT_MIMICS, DVT_PRESETS, DVT_THROMBUS, GASTRIC_PRESETS, GASTRIC_VOLUMES, LUNG_CASES, type DvtCase, type GastricCase, type ScanPreset } from '../state/scanCases';
import { SCANS, type ScanId } from '../scans/registry';
import type { KidneyCase } from '../ultrasound/types';
import { Icon } from './icons';

const GROUPS = [...new Set(PRESETS.map((p) => p.group))];
const HYDRO: Hydro[] = ['none', 'mild', 'moderate', 'severe'];

/** the scan whose case the drawer edits: the inspected region's, else the dock's */
const useCaseScan = (): ScanId => useApp((s) => (s.region || s.dockScan === 'all' ? s.scan : s.dockScan));

/** top bar: the current case, opens the drawer */
export function CaseButton() {
  const presetId = useApp((s) => s.presetId);
  const open = useApp((s) => s.caseOpen);
  const scan = useCaseScan();
  const g = useApp((s) => s.gastricCase), d = useApp((s) => s.dvtCase), l = useApp((s) => s.lung);
  const renal = presetId ? PRESETS.find((p) => p.id === presetId)?.name : 'Custom case';
  const name = scan === 'renal' ? renal
    : scan === 'gastric' ? (g.contents === 'fluid' ? `${g.volume} mL fluid` : g.contents === 'solid' ? 'Solid meal' : 'Empty stomach')
      : scan === 'dvt' ? (d.thrombus === 'none' && !d.gsvJunction ? (d.mimic === 'none' ? 'Normal veins' : DVT_MIMICS.find((m) => m.id === d.mimic)?.label) : `Thrombus · ${DVT_THROMBUS.find((t) => t.id === d.thrombus)?.label ?? 'saphenous'}`)
        : scan === 'lung' ? l.caseName : 'Normal heart';
  return (
    <button type="button" className={`case-btn ${open ? 'on' : ''}`} onClick={() => actions.toggleCaseDrawer()} aria-expanded={open} title="Choose or edit the patient's case">
      <Icon name="case" /> <span className="case-label">Case</span> <strong>{name}</strong>
    </button>
  );
}

export function CaseDrawer() {
  const scan = useCaseScan();
  const open = useApp((s) => s.caseOpen);
  if (!open) return null;
  if (scan !== 'renal') return <ScanCaseDrawer scan={scan} />;
  return <RenalCaseDrawer />;
}

function RenalCaseDrawer() {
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

// ---------------------------------------------------------------------------- the other scans
function ScanCaseDrawer({ scan }: { scan: ScanId }) {
  return (
    <section className="panel case-drawer" aria-label="Patient case">
      <div className="case-head">
        <div>
          <h2 className="panel-title">Patient case · {SCANS[scan].label}</h2>
          <p className="case-now">From {SCANS[scan].source}. The image follows every change.</p>
        </div>
        <button type="button" className="icon-btn" onClick={() => actions.toggleCaseDrawer(false)} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className="case-body">
        {scan === 'gastric' && <GastricCaseBody />}
        {scan === 'dvt' && <DvtCaseBody />}
        {scan === 'lung' && <LungCaseBody />}
        {scan === 'cardiac' && <p className="case-now">The cardiac engine has no case parameters: a normal adult heart. Change the patient’s position in the ultrasound panel.</p>}
      </div>
    </section>
  );
}

function Presets<C>({ list, apply, on }: { list: ScanPreset<C>[]; apply: (c: Partial<C>) => void; on: (p: ScanPreset<C>) => boolean }) {
  const groups = [...new Set(list.map((p) => p.group))];
  return (
    <>
      {groups.map((g) => (
        <div key={g} className="case-group">
          <h3>{g}</h3>
          <div className="preset-list">
            {list.filter((p) => p.group === g).map((p) => (
              <button key={p.id} type="button" className={`preset ${on(p) ? 'on' : ''}`} onClick={() => apply(p.c)} title={p.finding}>{p.name}</button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

const matches = <C,>(c: C, p: Partial<C>) => Object.entries(p).every(([k, v]) => (c as Record<string, unknown>)[k] === v);

function GastricCaseBody() {
  const c = useApp((s) => s.gastricCase);
  const t = useApp((s) => s.gastricTargets);
  const set = (p: Partial<GastricCase>) => actions.setGastricCase(p);
  return (
    <>
      <Presets list={GASTRIC_PRESETS} apply={set} on={(p) => matches(c, p.c)} />
      <div className="case-form">
        <Field label="Contents">
          <Seg options={[['empty', 'Empty'], ['fluid', 'Clear fluid'], ['solid', 'Solid']]} value={c.contents} onChange={(v) => set(v === 'fluid' ? { contents: 'fluid', volume: Math.max(50, c.volume) } : v === 'empty' ? { contents: 'empty', volume: 0 } : { contents: 'solid' })} />
        </Field>
        {c.contents === 'fluid' && (
          <Field label="Volume" value={`${c.volume} mL`}>
            <div className="chips">{GASTRIC_VOLUMES.filter(Boolean).map((v) => <button key={v} type="button" className={c.volume === v ? 'on' : ''} onClick={() => set({ volume: v })}>{v} mL</button>)}</div>
          </Field>
        )}
        {c.contents === 'solid' && (
          <Field label="Meal">
            <Seg options={[['small', 'Small'], ['moderate', 'Moderate'], ['large', 'Large']]} value={c.size} onChange={(v) => set({ size: v as GastricCase['size'] })} />
          </Field>
        )}
        {c.contents === 'empty' && (
          <Field label="Baseline secretions" value={c.secretions ? `${c.secretions} mL` : 'dry'}>
            <Seg options={[['0', 'Dry'], ['15', '15 mL']]} value={String(c.secretions)} onChange={(v) => set({ secretions: +v })} />
          </Field>
        )}
        <Field label="Age" value={`${c.age} y`}>
          <input type="range" min={18} max={90} step={1} value={c.age} onChange={(e) => set({ age: +e.target.value })} aria-label="Age (years)" />
        </Field>
        <Field label="Weight" value={`${c.weight} kg`}>
          <input type="range" min={40} max={150} step={1} value={c.weight} onChange={(e) => set({ weight: +e.target.value })} aria-label="Weight (kg)" />
        </Field>
        <Field label="Recent drink (air bubbles)">
          <Seg options={[['no', 'No'], ['yes', 'Yes']]} value={c.bubbles ? 'yes' : 'no'} onChange={(v) => set({ bubbles: v === 'yes' })} />
        </Field>
        {t && <p className="case-now">Design: {Number(t.csaRLD ?? 0).toFixed(1)} cm² in right lateral{t.grade != null ? ` · grade ${t.grade}` : ''}{c.contents === 'fluid' ? ` · ${(c.volume / c.weight).toFixed(1)} mL/kg` : ''}.</p>}
      </div>
    </>
  );
}

function DvtCaseBody() {
  const c = useApp((s) => s.dvtCase);
  const set = (p: Partial<DvtCase>) => actions.setDvtCase(p);
  return (
    <>
      <Presets list={DVT_PRESETS} apply={set} on={(p) => matches(c, p.c)} />
      <div className="case-form">
        <Field label="Leg">
          <Seg options={[['left', 'Left'], ['right', 'Right']]} value={c.leg} onChange={(v) => set({ leg: v as DvtCase['leg'] })} />
        </Field>
        <Field label="Thrombus">
          <select value={c.thrombus} onChange={(e) => set({ thrombus: e.target.value })} aria-label="Thrombus site">
            {DVT_THROMBUS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
        {c.thrombus !== 'none' && (
          <>
            <Field label="Extent" value={`${(c.extent / 10).toFixed(0)} cm`}>
              <input type="range" min={10} max={80} step={5} value={c.extent} onChange={(e) => set({ extent: +e.target.value })} aria-label="Thrombus extent (mm)" />
            </Field>
            <Field label="Echogenicity">
              <Seg options={[['invisible', 'Invisible (acute)'], ['faint', 'Faint'], ['bright', 'Bright']]} value={c.echogenicity} onChange={(v) => set({ echogenicity: v as DvtCase['echogenicity'] })} />
            </Field>
            <Field label="Occlusion">
              <Seg options={[['occlusive', 'Occlusive'], ['non-occlusive', 'Non-occlusive']]} value={c.occlusion} onChange={(v) => set({ occlusion: v as DvtCase['occlusion'] })} />
            </Field>
          </>
        )}
        <Field label="Saphenous clot">
          <Seg options={[['no', 'None'], ['yes', 'Short of the junction'], ['junction', 'Into the CFV']]} value={c.gsvJunction === 'junction' ? 'junction' : c.gsvJunction ? 'yes' : 'no'} onChange={(v) => set({ gsvJunction: v === 'junction' ? 'junction' : v === 'yes' })} />
        </Field>
        <Field label="Mimic">
          <select value={c.mimic} onChange={(e) => set({ mimic: e.target.value as DvtCase['mimic'] })} aria-label="Mimic">
            {DVT_MIMICS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </Field>
        <Field label="Habitus">
          <Seg options={[['normal', 'Normal'], ['deep', 'Deep vessels']]} value={c.habitus} onChange={(v) => set({ habitus: v as DvtCase['habitus'] })} />
        </Field>
      </div>
    </>
  );
}

function LungCaseBody() {
  const l = useApp((s) => s.lung);
  return (
    <div className="case-group">
      <h3>Lung cases</h3>
      <div className="preset-list">
        {LUNG_CASES.map((c) => <button key={c.id} type="button" className={`preset ${l.case === c.id ? 'on' : ''}`} onClick={() => actions.setLung({ case: c.id })}>{c.name}</button>)}
      </div>
    </div>
  );
}
