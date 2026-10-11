/** Types shared by the ultrasound workers, their clients and the app. Engine units: mm, degrees. */
import type { ProbeKind, ScanId } from '../scans/registry';

/** an engine window id (renal: ruq, luq, pelvis; each scan has its own) */
export type EngineWindow = string;
export type V3 = [number, number, number];

/** the engine's probe state on a window (js/tte.js). Lung: u = θ around the chest (°), v = z. */
export interface ProbeState {
  u: number;
  v: number;
  rot: number;
  fan: number;
  rock: number;
  press: number;
}

/** 'live': the settled image while the probe moves (High quality mode), without the detail ladder */
export type Quality = 'coarse' | 'live' | 'settled' | 'hd2' | 'hd4';

/** TTE.pose(), the parts the app uses (engine body frame: +x patient left, +y anterior, +z cranial) */
export interface PoseInfo {
  tip: V3;
  apex: V3;
  n: V3;
  L: V3;
  N: V3;
  Nc: V3;
  i: V3;
  t: V3;
  surf: V3;
  R: number;
  fov: number;
  /** linear array: the footprint's width (mm); 0 otherwise */
  lin: number;
}

export interface FrameResult {
  quality: Quality;
  win: EngineWindow;
  state: ProbeState;
  depth: number;
  /** raster geometry (echo.js): W×H pixels of px mm (pxY when the rows are not square); apex-based coordinates */
  W: number;
  H: number;
  px: number;
  pxY?: number;
  R: number;
  half: number;
  yTop: number;
  /** linear array: the image is a lin × depth rectangle */
  lin?: number;
  rgba: Uint8ClampedArray;
  labels: { name: string; x: number; y: number }[];
  outline: [number, number][];
  pose: PoseInfo;
  ms: number;
  /** settled frames: what is measured in this image */
  inImage?: string;
  /** the screen convention of this frame: the indicator dot on the screen's left (abdominal) or right (cardiology) */
  marker?: 'left' | 'right';
  /** animated scans (lung): the time this frame shows (s) */
  time?: number;
  /** scan-specific measurements of this frame (DVT: the compression call; gastric: antral area) */
  measure?: Record<string, number | string | boolean>;
}

export interface WindowInfo {
  id: EngineWindow;
  name: string;
  side: 'right' | 'left' | 'front';
  u: [number, number];
  v: [number, number];
  lim: { rot: number; fan: number; rock: number };
  press?: [number, number];
  home: ProbeState;
  depth: number;
  depthRange: [number, number];
  hint: string;
  /** the probe this window uses */
  probe: ProbeKind;
  /** the patient position the window is scanned in (cardiac: parasternal and apical in left lateral) */
  pos?: string;
}

export interface ViewInfo {
  id: string;
  name: string;
  short: string;
  window: EngineWindow;
  scoreDepth: number;
  teach: string;
  /** the patient position the view needs (gastric: 'rld' for the right-lateral antrum) */
  position?: string;
  /** basic (Acquire target) or advanced */
  tier?: string;
}

export interface NearestResult {
  view: ViewInfo | null;
  stars: number;
  closest: { name: string; how: string } | null;
}

/** Renal.setCase input (js/renal.js) */
export interface KidneyCase {
  hydro: 'none' | 'mild' | 'moderate' | 'severe';
  length: number;
  cortex: number;
  echo: 'normal' | 'increased';
  extra: string;
}
export interface EngineCase {
  right: KidneyCase;
  left: KidneyCase;
  bladder: { volume: string; shape: string; foley: string; contents: string; wall: string };
  sex: 'm' | 'f';
  fluid: number;
}

/** what a scan's engine is told besides the probe: its case and the patient's position */
export interface ScanSetup {
  /** the scan's case, in the engine's own form (Renal.setCase / Gastric.setCase / Leg.setCase / the lung case id) */
  case?: Record<string, unknown>;
  /** TTE.setPosition: 'supine' | 'rld' (gastric) | 'decubitus' (cardiac) | null (each window's own) */
  position?: string | null;
  /** lung: probe ('linear' | 'sector' | 'curved') and gain (%) */
  probe?: string;
  gain?: number;
}

export type WorkerRequest =
  | { type: 'init'; base: string; sex: 'm' | 'f'; scan: ScanId; files: string[] }
  | { type: 'setCase'; c: Partial<EngineCase> }
  | { type: 'setup'; s: ScanSetup }
  | { type: 'frame'; win: EngineWindow; state: ProbeState; depth: number; quality: Quality; time?: number }
  | { type: 'nearest'; win: EngineWindow; state: ProbeState }
  | { type: 'pose'; win: EngineWindow; state: ProbeState }
  | { type: 'locate'; win: EngineWindow; point: V3; v: number }
  /** engine geometry for the alignment: skin at the given window states, kidneys, bladder */
  | { type: 'geometry'; grid: { win: EngineWindow; u: number; v: number }[] }
  /** the engine's own solids for the 3D cut-away: ribs, bladder, Foley balloon and shaft */
  | { type: 'solids' }
  /** dragging: find the (u, v) under a skin point and image it coarse, in one round trip */
  | { type: 'drag'; win: EngineWindow; point: V3; state: ProbeState; depth: number; lim: { u: [number, number]; v: [number, number] }; time?: number; quality?: 'coarse' | 'live' }
  /** a stored image's score against a view (Acquire); gastric Measure's truth */
  | { type: 'score'; view: string; win: EngineWindow; state: ProbeState; hints: number; depth: number };

export interface InitResult {
  scan: ScanId;
  engine: string;
  windows: Record<EngineWindow, WindowInfo>;
  views: ViewInfo[];
  canon: Record<string, { window: EngineWindow; state: ProbeState }>;
  case: EngineCase;
  /** the scan's own case (gastric, DVT, lung) as the engine holds it */
  scanCase?: Record<string, unknown>;
  /** the patient position the engine is in */
  position?: string | null;
  /** engine landmarks for the rough alignment (engine body frame, mm) */
  landmarks: { kidneyRight: V3; kidneyLeft: V3; bladder: V3; xiphoidTip: V3; symphysisTop: V3 };
  /** extra, scan-specific facts for the app (gastric: the formula's constants; lung: the cases) */
  extra?: Record<string, unknown>;
}

export interface EngineKidney { c: V3; eL: V3; eM: V3; eA: V3; r: V3 }
export interface EngineGeometry {
  /** i: the sample's index in the request's grid */
  skin: { win: EngineWindow; p: V3; n: V3; i?: number }[];
  kidneyRight: EngineKidney;
  kidneyLeft: EngineKidney;
  bladder: { c: V3; ax: V3; mL: number };
  /** the other scans' anatomy for the 3D side (see ScanSolids) */
  organs?: Record<string, unknown>;
}

/**
 * The engine's solids, engine frame (mm). Ribs: runs of rib bands, 4 corners per sample (outer
 * cranial, outer caudal, inner caudal, inner cranial). Bladder: the lumen and outer wall as
 * lat-long grids (rows × cols points). Balloon: a sphere; shaft: a segment with a radius.
 */
export interface EngineSolids {
  ribs: { k: number; side: 1 | -1; pts: number[] }[];
  bladder: { rows: number; cols: number; lumen: number[]; outer: number[]; mL: number; shape: string } | null;
  balloon: { c: V3; r: number } | null;
  shaft: { a: V3; b: V3; r: number } | null;
  /** the other scans' engine geometry for the cut-away: named surfaces as lat-long grids, and tubes */
  meshes?: ScanMesh[];
}

/** a surface from a scan's engine (engine frame, mm): an indexed triangle mesh */
export interface ScanMesh {
  name: string;
  /** colour key (ScanSolids3D: 'stomach', 'heart', 'vein', 'artery', 'lung', 'rib', 'clot', 'fluid', 'organ', 'pancreas', 'gallbladder') */
  style: string;
  pos: Float32Array;
  idx: Uint32Array;
}
