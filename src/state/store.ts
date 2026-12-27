/**
 * App state (Zustand, vanilla store). The 3D engine and the ultrasound controller subscribe to
 * it imperatively; React panels read it with useApp(). Nothing in here changes per rendered
 * frame; the probe state changes per input event while the probe is being moved.
 */
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { REGION_BY_ID, type RegionId } from '../anatomy/regions';
import type { LayerId } from '../anatomy/manifest';
import { defaultLayers, peel, unpeel } from '../anatomy/layers';
import type { EngineWindow, NearestResult, ProbeState } from '../ultrasound/types';
import { NORMAL_CASE, PRESETS, presetCase, type CaseSpec } from './cases';
import type { ScanId } from '../scans/registry';
import { DVT_NORMAL, GASTRIC_NORMAL, LUNG_CASES, type DvtCase, type GastricCase } from './scanCases';

export type Sex = 'male' | 'female';
/** render quality: 'standard' drops resolution while moving; 'high' keeps everything full while moving */
export type RenderQuality = 'standard' | 'high';
/** the interface chrome (src/ui/theme.ts); the room is dimmed a little less in light (src/engine/dim.ts) */
export type Theme = 'light' | 'dark';

export interface AppState {
  sex: Sex;
  /** null = the bedside overview */
  region: RegionId | null;
  hoverRegion: RegionId | null;
  /** layer visibility (the whole body) */
  layers: Record<LayerId, boolean>;
  /** inspection: how many outer layers are cut away around the probe (0–4) */
  peelDepth: number;
  /** inspection: show only the region's own structures */
  isolate: boolean;
  /** asset layers that have finished loading */
  loaded: Partial<Record<LayerId, boolean>>;
  loading: { label: string; progress: number } | null;
  error: string | null;
  /** the scene has drawn its first frame with the body */
  ready: boolean;
  /** the part clicked last (info card) */
  selected: { key: string; name: string; system: string } | null;
  /** small screens: is the layers sheet open */
  layersOpen: boolean;

  // ----- ultrasound
  usReady: boolean;
  usError: string | null;
  win: EngineWindow;
  probe: ProbeState;
  /** image depth (mm) */
  depth: number;
  labels: boolean;
  frozen: boolean;
  nearest: NearestResult | null;
  inImage: string;
  /** the engine's current view target, if the probe was sent to one */
  targetView: string | null;
  /** where the probe's indicator points, in words */
  indicator: string;
  /** the modesty gown over the lower body (on by default) */
  gown: boolean;
  /** a Foley catheter in the patient (the bag on the bed, the catheter, the balloon in the image) */
  foley: boolean;
  /** Standard / High (the toggle by Reset view; remembered in this browser) */
  quality: RenderQuality;
  theme: Theme;
  /** bumped by "Reset view": the 3D engine reframes the bedside even if nothing else changed */
  resetSeq: number;
  /** the patient's case (kidneys, bladder); the Foley is `foley` */
  patientCase: CaseSpec;
  /** the preset the case came from (null once edited) */
  presetId: string | null;
  /** the case drawer is open */
  caseOpen: boolean;

  // ----- the other scans
  /** the scan whose engine the probe drives (the inspected region's) */
  scan: ScanId;
  /** the scan whose regions the dock (and the body's markers) offer; 'all': every scan's at once */
  dockScan: ScanId | 'all';
  /** the patient's position per scan's engine (gastric: 'supine' | 'rld'; cardiac: 'decubitus' | 'supine' | null = each window's own) */
  positions: Partial<Record<ScanId, string | null>>;
  gastricCase: GastricCase;
  /** what the gastric engine designed for the case (Gastric.targets(): areas, grade) */
  gastricTargets: Record<string, number | string | boolean> | null;
  dvtCase: DvtCase;
  lung: { case: string; caseName: string; probe: 'linear' | 'sector' | 'curved'; gain: number };
  /** the settled frame's scan-specific measurement (DVT compression call, gastric antral area) */
  measure: Record<string, number | string | boolean> | null;
  /** gastric Measure: the frozen image's calipers (screen mm) and the learner's grade */
  calipers: { a: [number, number]; b: [number, number] }[] | null;
}

/** ?sex=female opens on the female body */
/** ?quality=high or ?quality=low (Performance), else what this browser chose last, else high */
const savedQuality = (): RenderQuality => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('quality') : null;
    if (q === 'high') return 'high';
    if (q) return 'standard';
    return localStorage.getItem('bedside.quality') === 'standard' ? 'standard' : 'high';
  } catch { return 'high'; }
};

const urlSex = (): Sex => (typeof location !== 'undefined' && new URLSearchParams(location.search).get('sex') === 'female' ? 'female' : 'male');

export const initialState: AppState = {
  sex: urlSex(),
  quality: savedQuality(),
  // index.html has put the saved choice on the page by now
  theme: typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  region: null,
  hoverRegion: null,
  layers: defaultLayers(),
  peelDepth: 4,
  isolate: false,
  loaded: {},
  loading: null,
  error: null,
  ready: false,
  selected: null,
  layersOpen: false,
  usReady: false,
  usError: null,
  win: 'ruq',
  probe: { u: 0, v: -200, rot: 0, fan: 0, rock: 0, press: 0 },
  depth: 160,
  labels: true,
  frozen: false,
  nearest: null,
  inImage: '',
  targetView: null,
  indicator: '',
  resetSeq: 0,
  gown: true,
  foley: typeof location !== 'undefined' && new URLSearchParams(location.search).get('foley') === '1',
  patientCase: NORMAL_CASE,
  presetId: 'normal',
  caseOpen: false,
  scan: 'renal',
  dockScan: 'all',
  positions: { gastric: 'supine', cardiac: null },
  gastricCase: GASTRIC_NORMAL,
  gastricTargets: null,
  dvtCase: DVT_NORMAL,
  lung: { case: 'normal', caseName: LUNG_CASES.find((c) => c.id === 'normal')!.name, probe: 'sector', gain: 60 },
  measure: null,
  calipers: null,
};
// ?case=<preset id> opens on a preset
{
  const id = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('case') : null;
  const p = id ? PRESETS.find((x) => x.id === id) : null;
  if (p) { initialState.patientCase = presetCase(p); initialState.presetId = p.id; if (p.foley != null) initialState.foley = p.foley; }
}

export const store = createStore<AppState>()(() => ({ ...initialState }));
export const getState = store.getState;
export const setState = store.setState;

export function useApp<T>(select: (s: AppState) => T): T {
  return useStore(store, select);
}

/** the Foley as the current preset has it (Reset puts it back to that; no preset: out) */
function presetFoley(): boolean {
  const id = getState().presetId;
  return (id && PRESETS.find((p) => p.id === id)?.foley) || false;
}

export const actions = {
  selectRegion(id: RegionId) {
    const dock = getState().dockScan;
    setState({ region: id, layersOpen: false, isolate: false, dockScan: dock === 'all' ? 'all' : REGION_BY_ID[id].scan, calipers: null });
  },
  /** the dock shows another scan's regions (and the body its markers) */
  setDockScan(scan: ScanId | 'all') {
    setState({ dockScan: scan });
  },
  /** switch the patient: the 3D engine and the ultrasound engine restart with the other body */
  setSex(sex: Sex) {
    if (getState().sex === sex) return;
    setState({
      sex, region: null, hoverRegion: null, isolate: false, frozen: false, selected: null,
      loaded: {}, loading: null, ready: false, error: null, usReady: false, usError: null, nearest: null, inImage: '', targetView: null,
    });
  },
  /** back to the opening state from anywhere: bedside camera, default layers, nothing selected */
  resetView() {
    setState({
      region: null, hoverRegion: null, isolate: false, frozen: false, selected: null, layersOpen: false,
      layers: defaultLayers(), peelDepth: initialState.peelDepth, resetSeq: getState().resetSeq + 1, foley: presetFoley(), gown: true,
    });
  },
  setQuality(quality: RenderQuality) {
    setState({ quality });
    try { localStorage.setItem('bedside.quality', quality); } catch { /* private window: this session only */ }
  },
  bedside() {
    setState({ region: null, isolate: false, frozen: false });
  },
  toggleLayer(id: LayerId) {
    setState({ layers: { ...getState().layers, [id]: !getState().layers[id] } });
  },
  setLayer(id: LayerId, on: boolean) {
    setState({ layers: { ...getState().layers, [id]: on } });
  },
  peel() {
    setState({ layers: peel(getState().layers) });
  },
  unpeel() {
    setState({ layers: unpeel(getState().layers) });
  },
  resetLayers() {
    setState({ layers: defaultLayers(), foley: presetFoley(), gown: true });
  },
  toggleGown() {
    setState({ gown: !getState().gown });
  },
  toggleFoley() {
    setState({ foley: !getState().foley, presetId: null });
  },
  /** a named case: the normal case with the preset's changes (and its Foley, if it says) */
  applyPreset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setState({ patientCase: presetCase(p), presetId: p.id, ...(p.foley != null ? { foley: p.foley } : {}) });
  },
  /** edit one part of the case (a kidney or the bladder) */
  editCase<K extends keyof CaseSpec>(part: K, patch: Partial<CaseSpec[K]>) {
    const c = getState().patientCase;
    setState({ patientCase: { ...c, [part]: { ...c[part], ...patch } }, presetId: null });
  },
  toggleCaseDrawer(open?: boolean) {
    setState({ caseOpen: open ?? !getState().caseOpen, layersOpen: false });
  },
  setGastricCase(patch: Partial<GastricCase>) {
    setState({ gastricCase: { ...getState().gastricCase, ...patch } });
  },
  setDvtCase(patch: Partial<DvtCase>) {
    setState({ dvtCase: { ...getState().dvtCase, ...patch } });
  },
  setLung(patch: Partial<AppState['lung']>) {
    const l = { ...getState().lung, ...patch };
    if (patch.case) l.caseName = LUNG_CASES.find((c) => c.id === patch.case)?.name ?? patch.case;
    setState({ lung: l });
  },
  setPeelDepth(d: number) {
    setState({ peelDepth: Math.max(0, Math.min(4, Math.round(d))) });
  },
  toggleIsolate() {
    setState({ isolate: !getState().isolate });
  },
  setHover(id: RegionId | null) {
    if (getState().hoverRegion !== id) setState({ hoverRegion: id });
  },
  select(sel: AppState['selected']) {
    setState({ selected: sel });
  },
  toggleLayersSheet() {
    setState({ layersOpen: !getState().layersOpen });
  },
  toggleLabels() {
    setState({ labels: !getState().labels });
  },
};
