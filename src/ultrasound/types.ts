/** Types shared by the ultrasound worker, its client and the app. Engine units: mm, degrees. */

export type EngineWindow = 'ruq' | 'luq' | 'pelvis';
export type V3 = [number, number, number];

/** the engine's probe state on a window (js/tte.js) */
export interface ProbeState {
  u: number;
  v: number;
  rot: number;
  fan: number;
  rock: number;
  press: number;
}

export type Quality = 'coarse' | 'settled' | 'hd2' | 'hd4';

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
}

export interface FrameResult {
  quality: Quality;
  win: EngineWindow;
  state: ProbeState;
  depth: number;
  /** raster geometry (echo.js): W×H pixels of px mm; apex-based coordinates */
  W: number;
  H: number;
  px: number;
  R: number;
  half: number;
  yTop: number;
  rgba: Uint8ClampedArray;
  labels: { name: string; x: number; y: number }[];
  outline: [number, number][];
  pose: PoseInfo;
  ms: number;
  /** settled frames: what is measured in this image */
  inImage?: string;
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
}

export interface ViewInfo {
  id: string;
  name: string;
  short: string;
  window: EngineWindow;
  scoreDepth: number;
  teach: string;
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

export type WorkerRequest =
  | { type: 'init'; base: string }
  | { type: 'setCase'; c: Partial<EngineCase> }
  | { type: 'frame'; win: EngineWindow; state: ProbeState; depth: number; quality: Quality }
  | { type: 'nearest'; win: EngineWindow; state: ProbeState }
  | { type: 'pose'; win: EngineWindow; state: ProbeState }
  | { type: 'locate'; win: EngineWindow; point: V3; v: number };

export interface InitResult {
  engine: string;
  windows: Record<EngineWindow, WindowInfo>;
  views: ViewInfo[];
  canon: Record<string, { window: EngineWindow; state: ProbeState }>;
  case: EngineCase;
  /** engine landmarks for the rough alignment (engine body frame, mm) */
  landmarks: { kidneyRight: V3; kidneyLeft: V3; bladder: V3; xiphoidTip: V3; symphysisTop: V3 };
}
