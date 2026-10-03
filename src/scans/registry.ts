/**
 * The scans: one ultrasound engine each, run in its own Web Worker (engine.worker.ts), all on
 * the one 3D patient. Renal is the original engine (js/); the others are Yuriy's other
 * simulators stripped to what the renal engine lacks (scans/<id>/, scans/README.md): their load
 * order and which files come from js/ are in scans/<id>/scan.json.
 */
import gastric from '../../scans/gastric/scan.json';
import cardiac from '../../scans/cardiac/scan.json';
import dvt from '../../scans/dvt/scan.json';
import lung from '../../scans/lung/scan.json';

export type ScanId = 'renal' | 'gastric' | 'cardiac' | 'lung' | 'dvt';
/** the probe in the hand: curvilinear (abdominal), phased (cardiac sector), linear (vascular, pleura) */
export type ProbeKind = 'curvilinear' | 'phased' | 'linear';

export interface ScanDef {
  id: ScanId;
  label: string;
  /** what it teaches, a few words (top bar, dock) */
  sub: string;
  /** 'tee': Yuriy's surface-window engine (TTE/Echo/Views); 'lung': the lung app's own renderer */
  kind: 'tee' | 'lung';
  /** engine files in load order, as URLs under the app's base */
  files: string[];
  /** the probe the scan's windows use (lung: switchable) */
  probe: ProbeKind;
  /** the original app's name and version */
  source: string;
}

/** the renal engine's own load order (tools/load.js DEFAULT) */
const RENAL = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid', 'coach'];

interface ScanJson { id: string; files: string[]; shared: string[]; source: string }
const urls = (j: ScanJson) => j.files.map((f) => (j.shared.includes(f) ? `engine/${f}.js` : `engine/${j.id}/${f}.js`));

export const SCANS: Record<ScanId, ScanDef> = {
  renal: { id: 'renal', label: 'Renal', sub: 'Kidneys · bladder', kind: 'tee', files: RENAL.map((f) => `engine/${f}.js`), probe: 'curvilinear', source: 'renal-GU POCUS (this fork)' },
  gastric: { id: 'gastric', label: 'Gastric', sub: 'Antrum · volume', kind: 'tee', files: urls(gastric), probe: 'curvilinear', source: gastric.source },
  cardiac: { id: 'cardiac', label: 'Cardiac', sub: 'Heart · IVC', kind: 'tee', files: urls(cardiac), probe: 'phased', source: cardiac.source },
  lung: { id: 'lung', label: 'Lung', sub: 'Pleura · B-lines · bases', kind: 'lung', files: urls(lung), probe: 'linear', source: lung.source },
  dvt: { id: 'dvt', label: 'DVT', sub: 'Compression · legs', kind: 'tee', files: urls(dvt), probe: 'linear', source: dvt.source },
};
export const SCAN_ORDER: ScanId[] = ['renal', 'gastric', 'cardiac', 'lung', 'dvt'];
