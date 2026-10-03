/**
 * The other scans' cases, in their engines' own form, with named presets a teacher would pick:
 *   gastric — Gastric.setCase (scans/gastric/js/gastric.js; SPEC §4): contents, volume, solid
 *             size, age, weight, bubbles, baseline secretions;
 *   DVT     — Leg.setCase (scans/dvt/js/leg.js; SPEC dec. 6): leg, thrombus site and extent,
 *             echogenicity, occlusion, mimic, saphenous clot at the junction, habitus;
 *   lung    — a case id of scans/lung/js/lung.js (each case says what every zone shows).
 * The cardiac engine has no case parameters.
 */
export interface GastricCase {
  contents: 'empty' | 'fluid' | 'solid';
  volume: number;
  size: 'small' | 'moderate' | 'large';
  age: number;
  weight: number;
  bubbles: boolean;
  secretions: number;
}
export const GASTRIC_NORMAL: GastricCase = { contents: 'fluid', volume: 100, size: 'moderate', age: 40, weight: 70, bubbles: false, secretions: 0 };
export const GASTRIC_VOLUMES = [0, 50, 100, 200, 400];

export interface ScanPreset<C> { id: string; group: string; name: string; finding: string; c: Partial<C> }

export const GASTRIC_PRESETS: ScanPreset<GastricCase>[] = [
  { id: 'g-empty', group: 'Fasting', name: 'Empty, dry', finding: 'Grade 0: the antrum collapsed in both positions (the bull’s eye).', c: { contents: 'empty', volume: 0, secretions: 0 } },
  { id: 'g-secretions', group: 'Fasting', name: 'Baseline secretions', finding: 'Grade 1: a little fluid in the antrum on the right side only, below the formula’s range.', c: { contents: 'empty', volume: 0, secretions: 15 } },
  { id: 'g-50', group: 'Clear fluid', name: '50 mL', finding: 'A small volume: fluid seen in the right lateral position only.', c: { contents: 'fluid', volume: 50 } },
  { id: 'g-100', group: 'Clear fluid', name: '100 mL', finding: 'Measure the antrum in the right lateral position and estimate the volume.', c: { contents: 'fluid', volume: 100 } },
  { id: 'g-200', group: 'Clear fluid', name: '200 mL', finding: 'Grade 2: fluid in both positions.', c: { contents: 'fluid', volume: 200 } },
  { id: 'g-400', group: 'Clear fluid', name: '400 mL', finding: 'A full stomach of fluid: grade 2, well above 1.5 mL/kg.', c: { contents: 'fluid', volume: 400 } },
  { id: 'g-drink', group: 'Clear fluid', name: 'Recent drink (bubbles)', finding: 'Fluid with air bubbles: the "starry night".', c: { contents: 'fluid', volume: 200, bubbles: true } },
  { id: 'g-solid', group: 'Solid', name: 'Solid meal', finding: 'Solid content: the formula does not apply — treat as a full stomach.', c: { contents: 'solid', size: 'moderate' } },
];

export interface DvtCase {
  leg: 'left' | 'right';
  thrombus: string;
  extent: number;
  echogenicity: 'invisible' | 'faint' | 'bright';
  occlusion: 'occlusive' | 'non-occlusive';
  mimic: 'none' | 'node' | 'cyst' | 'nerve' | 'valve' | 'sec';
  gsvJunction: false | true | 'junction';
  habitus: 'normal' | 'deep';
}
export const DVT_NORMAL: DvtCase = { leg: 'left', thrombus: 'none', extent: 40, echogenicity: 'invisible', occlusion: 'occlusive', mimic: 'none', gsvJunction: false, habitus: 'normal' };
export const DVT_THROMBUS: { id: string; label: string }[] = [
  { id: 'none', label: 'None' }, { id: 'p1', label: 'Point 1 · CFV' }, { id: 'p2', label: 'Point 2 · SFJ' }, { id: 'p3', label: 'Point 3' },
  { id: 'p4', label: 'Point 4' }, { id: 'p6', label: 'Point 6 · distal FV' }, { id: 'p5', label: 'Point 5 · popliteal' },
  { id: 'midfem', label: 'Mid-femoral (isolated)' }, { id: 'long', label: 'Long (points 1–4)' },
];
export const DVT_MIMICS: { id: DvtCase['mimic']; label: string }[] = [
  { id: 'none', label: 'None' }, { id: 'node', label: 'Lymph node' }, { id: 'cyst', label: 'Baker’s cyst' }, { id: 'nerve', label: 'Femoral nerve' },
  { id: 'valve', label: 'Venous valve' }, { id: 'sec', label: 'Spontaneous echo contrast' },
];
export const DVT_PRESETS: ScanPreset<DvtCase>[] = [
  { id: 'd-normal', group: 'Normal', name: 'Normal veins', finding: 'Every point compresses fully once the artery indents.', c: { thrombus: 'none', mimic: 'none', gsvJunction: false, habitus: 'normal' } },
  { id: 'd-cfv', group: 'Thrombus', name: 'CFV, acute (invisible)', finding: 'Point 1 does not compress; the clot itself is not seen — compression is the only sign.', c: { thrombus: 'p1', echogenicity: 'invisible', occlusion: 'occlusive' } },
  { id: 'd-pop', group: 'Thrombus', name: 'Popliteal, bright', finding: 'Point 5: an echogenic clot and a vein that will not flatten.', c: { thrombus: 'p5', echogenicity: 'bright', occlusion: 'occlusive' } },
  { id: 'd-nonocc', group: 'Thrombus', name: 'Non-occlusive, point 4', finding: 'A residual black lumen around the clot still flattens — but not fully: positive.', c: { thrombus: 'p4', echogenicity: 'faint', occlusion: 'non-occlusive' } },
  { id: 'd-midfem', group: 'Thrombus', name: 'Isolated mid-femoral', finding: 'Every named point compresses; the sweep down the thigh finds it (the third zone).', c: { thrombus: 'midfem', echogenicity: 'faint' } },
  { id: 'd-long', group: 'Thrombus', name: 'Long (points 1–4)', finding: 'Non-compressible from the groin down past the bifurcation.', c: { thrombus: 'long', echogenicity: 'faint' } },
  { id: 'd-gsv', group: 'Thrombus', name: 'Saphenous clot at the junction', finding: 'A superficial clot reaching the CFV at point 2: it can embolise like a deep one.', c: { thrombus: 'none', gsvJunction: 'junction', echogenicity: 'faint' } },
  { id: 'd-node', group: 'Mimics', name: 'Lymph node', finding: 'A node in the groin — it does not compress, and it is not a vein.', c: { thrombus: 'none', mimic: 'node' } },
  { id: 'd-cyst', group: 'Mimics', name: 'Baker’s cyst', finding: 'A cyst behind the knee: anechoic, but no artery beside it.', c: { thrombus: 'none', mimic: 'cyst' } },
  { id: 'd-sec', group: 'Mimics', name: 'Echo contrast', finding: 'Swirling echoes in a vein that still compresses: not thrombus.', c: { thrombus: 'none', mimic: 'sec' } },
  { id: 'd-deep', group: 'Habitus', name: 'Deep vessels', finding: 'Vessels at 4–5 cm: dim with the linear probe — such patients often need a formal study.', c: { thrombus: 'none', habitus: 'deep' } },
];

/** the lung engine's cases (scans/lung/js/lung.js `cases`; src/scans/lung.test.ts keeps them in step) */
export const LUNG_CASES: { id: string; name: string }[] = [
  { id: 'normal', name: 'Normal aeration' },
  { id: 'b', name: 'Diffuse B-lines' },
  { id: 'focal', name: 'Focal B-lines · right' },
  { id: 'confluent', name: 'Confluent B-lines' },
  { id: 'pulse', name: 'Absent sliding + pulse' },
  { id: 'ptx', name: 'Pneumothorax pattern · right' },
  { id: 'point', name: 'Lung point · right' },
  { id: 'effusion', name: 'Pleural effusion · right' },
  { id: 'consolidation', name: 'Consolidation · left' },
  { id: 'combined', name: 'Effusion + consolidation' },
  { id: 'focalstill', name: 'Focal absent sliding · R1' },
  { id: 'focalpulse', name: 'Focal absent sliding + pulse · R1' },
  { id: 'hemiR', name: 'Hemidiaphragm dysfunction · right' },
  { id: 'hemiL', name: 'Hemidiaphragm dysfunction · left' },
  { id: 'sce', name: 'Subcutaneous air · right' },
];

/** Perlas 2013: gastric volume (mL) from the antral cross-sectional area (cm², right lateral) and age */
export const perlasVolume = (csa: number, age: number) => 27.0 + 14.6 * csa - 1.28 * age;
