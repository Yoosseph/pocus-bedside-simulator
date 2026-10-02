/**
 * Patient cases: what the ultrasound engine images (Renal.setCase, SPEC §1 decisions 5–12),
 * minus the sex (the Male/Female toggle) and with the Foley catheter kept as its own switch
 * (it is equipment in the 3D scene too). Presets are named cases a teacher would pick; the
 * Edit case drawer changes any parameter of the current one.
 */
import type { KidneyCase } from '../ultrasound/types';

export type Hydro = KidneyCase['hydro'];
export type Extra = 'none' | 'cyst' | 'complex' | 'parapelvic' | 'mass' | 'erp' | 'stone' | 'vessels' | 'prominent';
export type BladderShape = 'ellipsoid' | 'cuboid' | 'prism' | 'undefined';

export interface CaseSpec {
  right: KidneyCase;
  left: KidneyCase;
  /** volume: a preset name or mL */
  bladder: { volume: string | number; shape: BladderShape; contents: 'clear' | 'clot'; wall: 'normal' | 'thick' };
}

export const NORMAL_KIDNEY: KidneyCase = { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' };
export const NORMAL_CASE: CaseSpec = {
  right: { ...NORMAL_KIDNEY },
  left: { ...NORMAL_KIDNEY },
  bladder: { volume: 'full', shape: 'ellipsoid', contents: 'clear', wall: 'normal' },
};

/** the engine's volume presets (js/renal.js K.BLADDER.presets) */
export const VOLUME_PRESETS: { id: string; label: string; mL: number }[] = [
  { id: 'empty', label: 'Empty', mL: 18 },
  { id: 'small', label: 'Small', mL: 50 },
  { id: 'half', label: 'Half', mL: 145 },
  { id: 'full', label: 'Full', mL: 311 },
  { id: 'distended', label: 'Distended', mL: 500 },
];
export const volumeMl = (v: string | number) => (typeof v === 'number' ? v : VOLUME_PRESETS.find((p) => p.id === v)?.mL ?? 311);

export const EXTRAS: { id: Extra; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'cyst', label: 'Simple cortical cyst' },
  { id: 'complex', label: 'Complex cyst' },
  { id: 'parapelvic', label: 'Parapelvic cyst' },
  { id: 'mass', label: 'Solid mass' },
  { id: 'erp', label: 'Extra-renal pelvis' },
  { id: 'stone', label: 'Stone with shadow' },
  { id: 'vessels', label: 'Dilated hilar vessels' },
  { id: 'prominent', label: 'Prominent pyramids' },
];
export const SHAPES: { id: BladderShape; label: string; factor: number }[] = [
  { id: 'ellipsoid', label: 'Ellipsoid', factor: 0.81 },
  { id: 'cuboid', label: 'Cuboid', factor: 0.89 },
  { id: 'prism', label: 'Triangular prism', factor: 0.69 },
  { id: 'undefined', label: 'Undefined', factor: 0.72 },
];

type KidneyPatch = Partial<KidneyCase>;
export interface CasePreset {
  id: string;
  group: string;
  name: string;
  /** one line: what the learner should find */
  finding: string;
  right?: KidneyPatch;
  left?: KidneyPatch;
  bladder?: Partial<CaseSpec['bladder']>;
  foley?: boolean;
}

const CHRONIC: KidneyPatch = { length: 80, cortex: 5, echo: 'increased' };

export const PRESETS: CasePreset[] = [
  { id: 'normal', group: 'Normal', name: 'Normal', finding: 'Both kidneys normal, bladder full.' },

  { id: 'hydro-r-mild', group: 'Hydronephrosis', name: 'Right mild', finding: 'Right: pelvis and major calyces dilated, papillae preserved.', right: { hydro: 'mild' } },
  { id: 'hydro-l-moderate', group: 'Hydronephrosis', name: 'Left moderate', finding: 'Left: minor calyces dilated too, the pyramids’ tips flattened.', left: { hydro: 'moderate' } },
  { id: 'hydro-r-severe', group: 'Hydronephrosis', name: 'Right severe', finding: 'Right: one cavity reaching the cortex and thinning it.', right: { hydro: 'severe' } },
  { id: 'hydro-bilateral', group: 'Hydronephrosis', name: 'Bilateral moderate', finding: 'Both kidneys moderately dilated: look for the obstruction below.', right: { hydro: 'moderate' }, left: { hydro: 'moderate' } },

  { id: 'ckd', group: 'Kidney size and cortex', name: 'Chronic kidney disease', finding: 'Both kidneys small (8 cm), thin cortex (5 mm), brighter than the liver.', right: CHRONIC, left: CHRONIC },

  { id: 'mimic-erp', group: 'Mimics and lesions', name: 'Extra-renal pelvis', finding: 'Right: a pelvis outside the hilum, calyces not dilated — not hydronephrosis.', right: { extra: 'erp' } },
  { id: 'mimic-parapelvic', group: 'Mimics and lesions', name: 'Parapelvic cyst', finding: 'Left: a cyst in the sinus, not connected to the calyces.', left: { extra: 'parapelvic' } },
  { id: 'mimic-vessels', group: 'Mimics and lesions', name: 'Dilated hilar vessels', finding: 'Right: tubes in the hilum that are vessels, not the pelvis.', right: { extra: 'vessels' } },
  { id: 'mimic-pyramids', group: 'Mimics and lesions', name: 'Prominent pyramids', finding: 'Left: dark pyramids in a row — not dilated calyces.', left: { extra: 'prominent' } },
  { id: 'cyst-simple', group: 'Mimics and lesions', name: 'Simple cortical cyst', finding: 'Right: round, thin-walled, enhancement behind it — no follow-up.', right: { extra: 'cyst' } },
  { id: 'cyst-complex', group: 'Mimics and lesions', name: 'Complex cyst', finding: 'Left: thick wall and a septation — needs further imaging.', left: { extra: 'complex' } },
  { id: 'mass', group: 'Mimics and lesions', name: 'Solid mass', finding: 'Right: lobulated, darker than cortex, breaking the outline.', right: { extra: 'mass' } },
  { id: 'stone', group: 'Mimics and lesions', name: 'Stone', finding: 'Left: a bright focus in the lower-pole calyx with a clean shadow.', left: { extra: 'stone' } },

  { id: 'luo-small', group: 'Low urine output', name: 'No Foley, small bladder', finding: 'Bladder small, no catheter: the kidneys decide (pre-renal or intrinsic, or obstruction above).', bladder: { volume: 'small' }, foley: false },
  { id: 'luo-distended', group: 'Low urine output', name: 'No Foley, distended bladder', finding: 'Bladder distended: bladder outlet obstruction or detrusor dysfunction.', bladder: { volume: 'distended' }, foley: false },
  { id: 'luo-foley-small', group: 'Low urine output', name: 'Foley, small bladder', finding: 'Balloon in a small bladder: the catheter drains — look at the kidneys.', bladder: { volume: 'small' }, foley: true },
  { id: 'luo-foley-distended', group: 'Low urine output', name: 'Foley, distended bladder', finding: 'Balloon in a distended bladder: the Foley is obstructed.', bladder: { volume: 'distended' }, foley: true },
  { id: 'luo-ureteral', group: 'Low urine output', name: 'Bilateral hydro, small bladder', finding: 'Both kidneys dilated over an empty bladder: ureteral obstruction.', right: { hydro: 'moderate' }, left: { hydro: 'moderate' }, bladder: { volume: 'small' }, foley: false },

  { id: 'bladder-clot', group: 'Bladder', name: 'Echodensity in the lumen', finding: 'An irregular echodensity on the posterior wall — grossly abnormal.', bladder: { contents: 'clot' } },
  { id: 'bladder-thick', group: 'Bladder', name: 'Thick wall', finding: 'Bladder wall 6 mm.', bladder: { wall: 'thick' } },
  { id: 'bladder-cuboid', group: 'Bladder', name: 'Cuboid bladder', finding: 'Square in both views: shape factor 0.89 for the volume.', bladder: { shape: 'cuboid', volume: 'half' } },
  { id: 'bladder-prism', group: 'Bladder', name: 'Triangular-prism bladder', finding: 'Narrowing toward the dome: shape factor 0.69.', bladder: { shape: 'prism', volume: 'half' } },
];

/** a preset applied to the normal case */
export function presetCase(p: CasePreset): CaseSpec {
  return {
    right: { ...NORMAL_KIDNEY, ...p.right },
    left: { ...NORMAL_KIDNEY, ...p.left },
    bladder: { ...NORMAL_CASE.bladder, ...p.bladder },
  };
}

/** the case in the engine's form (sex and fluid are the engine's own) */
export function engineCase(c: CaseSpec, foley: boolean) {
  return { right: { ...c.right }, left: { ...c.left }, bladder: { ...c.bladder, foley: foley ? 'balloon' : 'none' } };
}
