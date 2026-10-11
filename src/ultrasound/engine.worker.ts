/// <reference lib="webworker" />
/**
 * One ultrasound engine in a classic Web Worker. Each scan (renal, gastric, cardiac, lung, DVT —
 * src/scans/registry.ts) gets its own worker: Yuriy's engine files are loaded unchanged with
 * importScripts, in the scan's load order (scans/<id>/scan.json; renal: tools/load.js), and
 * attach themselves to self.TEE. Nothing here changes how an image is computed; this is the
 * display scheme of the original apps (coarse while moving, settled when still, then 2× and 4×
 * detail) moved off the main thread, plus a thin adapter per scan to the engine's own API.
 *
 * Messages: { rid, req } → { rid, ok, result } | { rid, ok: false, error }.
 * Frames are latest-wins: a newer frame request makes an older one still waiting (or a detail
 * pass still running) return { superseded: true }.
 */
// No import/export statements: Vite serves this file as-is in dev, and a classic worker cannot
// parse ESM syntax (an `import type` alone made the dev transform append `export {}`). Types are
// pulled in with import() type queries, which leave nothing behind in the emitted script.
type EngineWindow = import('./types').EngineWindow;
type FrameResult = import('./types').FrameResult;
type InitResult = import('./types').InitResult;
type ProbeState = import('./types').ProbeState;
type Quality = import('./types').Quality;
type V3 = import('./types').V3;
type WorkerRequest = import('./types').WorkerRequest;
type EngineSolids = import('./types').EngineSolids;
type ScanMesh = import('./types').ScanMesh;
type ScanSetup = import('./types').ScanSetup;
type ScanId = import('../scans/registry').ScanId;

const scope = self as unknown as DedicatedWorkerGlobalScope & { TEE: any };

const RENAL_FILES = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid', 'coach'];

let T: any = null;
let SCAN: ScanId = 'renal';
let frameGen = 0;
/** the finished 2× raster of the last settled pose feeds the 4× refinement */
let hd2: { key: string; r: any } | null = null;
/** what the scan's engine is told besides the probe (position, the lung's probe and gain, its case) */
const SETUP: { position: string | null; probe: string; gain: number; lungCase: string } = { position: null, probe: 'sector', gain: 60, lungCase: 'normal' };

/** the settled image's pixel (mm); the DVT's 4–6 cm linear images have no 2×/4× pass, so they settle finer */
const settledPx = (D: number) => (SCAN === 'dvt' ? Math.max(0.2, D / 200) : Math.max(0.5, D / 300));
const settledBins = () => (SCAN === 'dvt' ? 201 : 161);
const yieldNow = () => new Promise<void>((r) => setTimeout(r, 0));
const v3 = (a: number[]): V3 => [a[0], a[1], a[2]];
const sub3 = (a: number[], b: number[]): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a: number[]): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ============================================================================ init
function init(base: string, sex: 'm' | 'f', scan: ScanId, files: string[]): InitResult {
  SCAN = scan || 'renal';
  const list = files && files.length ? files : RENAL_FILES.map((f) => `engine/${f}.js`);
  scope.importScripts(...list.map((f) => `${base}${f}`));
  T = scope.TEE;
  if (SCAN === 'lung') return initLung();
  if (SCAN === 'renal') T.Renal.setCase({ sex });
  const W = T.TTE.WINDOWS;
  const windows: any = {};
  for (const id of Object.keys(W)) {
    const w = W[id];
    const pr = w.probe || T.TTE.PROBE || null;
    const probe = pr && pr.linear ? 'linear' : pr && pr.R > 0 ? 'curvilinear' : 'phased';
    windows[id] = {
      id, name: w.name, side: w.side || 'front', u: w.u, v: w.v, lim: w.lim, press: w.press, home: { press: 0, ...w.home },
      depth: w.depth, depthRange: w.depthRange || [Math.max(60, w.depth - 80), w.depth + 60], hint: w.hint, probe, pos: w.pos,
    };
  }
  const shown = (v: any) => (T.Views.shown ? T.Views.shown(v) : true);
  const views = T.Views.LIST.filter(shown).map((v: any) => viewInfo(v));
  const canon: any = {};
  for (const v of T.Views.LIST) {
    const c = T.Views.canon ? T.Views.canon(v.id) : T.CANON && T.CANON[v.id];
    if (c) canon[v.id] = { window: c.window || v.window, state: { press: 0, ...c.state } };
  }
  if (SCAN === 'gastric') T.TTE.setPosition('supine');
  const res: InitResult = { scan: SCAN, engine: T.ENGINE ? T.ENGINE.version : '', windows, views, canon, case: null as any, landmarks: null as any };
  if (SCAN === 'renal') {
    res.case = T.Renal.getCase();
    res.landmarks = renalLandmarks();
  } else {
    res.landmarks = torsoLandmarks();
    res.position = T.TTE.position ? T.TTE.position() : null;
    if (SCAN === 'gastric') { res.scanCase = T.Gastric.getCase(); res.extra = { K: { FLOOR: T.Gastric.K.FLOOR, SECRETIONS_ML: T.Gastric.K.SECRETIONS_ML }, ref: T.Views.REF }; }
    if (SCAN === 'dvt') res.scanCase = T.Leg.getCase();
  }
  return res;
}

function viewInfo(v: any) {
  return { id: v.id, name: v.name, short: v.short || v.name, window: v.window, scoreDepth: v.scoreDepth, teach: v.teach || v.how || '', position: v.position, tier: v.tier };
}

function renalLandmarks() {
  const P = T.Body.P;
  const kR = T.Renal.kidney('right').c, kL = T.Renal.kidney('left').c, bl = T.Renal.bladder().c;
  // xiphoid tip: midline, on the sternum's mid-depth under the anterior skin; symphysis top:
  // the top of the pubis, midway through its depth (js/body.js P.pubis)
  const yFront = (z: number) => T.Body.skinY(P.X0, z);
  return {
    kidneyRight: v3(kR), kidneyLeft: v3(kL), bladder: v3(bl),
    xiphoidTip: [P.X0, yFront(P.xiphoid) - P.sternDeep / 2, P.xiphoid] as V3,
    symphysisTop: [P.X0, yFront(P.pubis.z[1]) - (P.pubis.d0 + P.pubis.d1) / 2, P.pubis.z[1]] as V3,
  };
}
/** the other torso-frame engines (gastric, cardiac): the xiphoid tip where the body has one */
function torsoLandmarks() {
  const P = T.Body.P || {};
  const out: any = {};
  if (P.xiphoid != null && P.X0 != null) {
    const s = T.Body.surface ? T.Body.surface(P.X0, P.xiphoid) : null;
    const y = s ? s.p[1] : null;
    if (y != null) out.xiphoidTip = [P.X0, y - (P.sternDeep || 10) / 2, P.xiphoid];
  }
  return out;
}

// ============================================================================ the TEE engines
function poseInfo(p: any) {
  const n = v3(p.n), i = v3(p.i);
  return {
    tip: v3(p.tip), apex: v3(p.apex || p.tip), n, L: v3(p.L), N: v3(p.N), Nc: v3(p.Nc), i, t: v3(p.t || cross3(n, i)), surf: v3(p.surf || p.tip),
    R: p.R || 0, fov: p.fov || 90, lin: p.lin || 0,
  };
}

/** apply the scan's position before a pose (gastric: supine / RLD; cardiac: null = each window's own) */
function applyPosition() {
  if (SCAN === 'gastric') T.TTE.setPosition(SETUP.position === 'rld' ? 'rld' : 'supine');
  else if (SCAN === 'cardiac') T.TTE.setPosition(SETUP.position);
}

function poseFor(win: EngineWindow, state: ProbeState) {
  applyPosition();
  const p = T.TTE.pose(win, state);
  if (p && SCAN === 'dvt') T.Leg.fromPose(p);
  return p;
}

const marker = (): 'left' | 'right' => {
  const c = T.TTE.convention ? T.TTE.convention() : 'abdominal';
  return c === 'cardiology' || c === 'cardiac' ? 'right' : 'left';
};

/** what is actually in this image (the original app's "In this image" line) */
function inImage(r: any, win: EngineWindow): string {
  const E = T.Echo, ar = E.areas(r), W = T.TTE.WINDOWS[win];
  let tot = 0;
  for (const k in ar) tot += ar[k];
  const sh = tot ? Math.round((100 * (ar.SHADOW || 0)) / tot) : 0;
  const parts: string[] = [];
  if (SCAN === 'renal') {
    if (W.side === 'right' || W.side === 'left') {
      const pre = W.side === 'right' ? 'RK' : 'LK';
      let kid = 0;
      for (const k in ar) if ((k === pre + 'ID' || k.indexOf(pre + '_') === 0) && k !== pre + '_VEIN') kid += ar[k];
      parts.push(`${W.side} kidney ${kid.toFixed(1)} cm²`);
      if (ar[pre + '_CAV']) parts.push(`collecting system ${ar[pre + '_CAV'].toFixed(1)} cm²`);
    } else {
      const bl = (ar.BLADDER || 0) + (ar.BL_NECK || 0);
      parts.push(bl ? `bladder ${bl.toFixed(1)} cm²` : 'no bladder in this image');
      if (T.Renal.bladder().foley) parts.push(ar.FOLEY ? `Foley balloon ${ar.FOLEY.toFixed(1)} cm²` : 'the balloon is not in this plane — sweep to find it');
    }
  } else if (SCAN === 'gastric') {
    const ant = (ar.ANTRUM || 0) + (ar.ANTRUM_W || 0);
    parts.push(ant ? `antrum ${ant.toFixed(1)} cm² (outer)` : 'no antrum in this image');
    parts.push(`${T.TTE.position() === 'rld' ? 'right lateral' : 'supine'}`);
  } else if (SCAN === 'cardiac') {
    const NAMES = T.Anatomy.NAMES || {};
    const ch = ['LV', 'RV', 'LA', 'RA', 'AOROOT', 'IVC', 'LVOT', 'RVOT'].filter((k) => (ar[k] || 0) > 0.8).map((k) => NAMES[k] || k);
    parts.push(ch.length ? ch.join(', ') : 'no chamber in this image');
  } else if (SCAN === 'dvt') {
    const NAMES = T.Anatomy.NAMES || {};
    const ves = ['CFV', 'FV', 'POPV', 'GSV', 'DFV', 'CFA', 'SFA', 'PFA', 'POPA'].filter((k) => (ar[k] || 0) > 0.05).map((k) => NAMES[k] || k);
    parts.push(ves.length ? ves.join(', ') : 'no vessel in this image');
  }
  parts.push(`${sh} % of the frame in shadow`);
  return parts.join(' · ');
}

/** DVT: the compression call of this frame against the same plane at rest (views.js callOnClip) */
const dvtRest = new Map<string, any>();
function dvtMeasure(win: EngineWindow, state: ProbeState, D: number, r: any) {
  const V = T.Views, n = V.nearestPose(win, state);
  const view = n ? V.BY[n.id] : null;
  if (!view) return undefined;
  const pressMm = state.press || 0;
  if (pressMm <= 0.5) return { view: view.id, press: 0, call: 'rest' };
  const key = JSON.stringify([win, { ...state, press: 0 }, D, T.Leg.getCase()]);
  let rest = dvtRest.get(key);
  if (!rest) {
    const p0 = poseFor(win, { ...state, press: 0 });
    rest = T.Echo.raster(p0, D, settledPx(D), { bins: settledBins(), step: 1 });
    if (dvtRest.size > 16) dvtRest.clear();
    dvtRest.set(key, rest);
    poseFor(win, state); // the pressure back on for the frame in hand
  }
  const c = V.callOnClip(view, rest, r);
  return { view: view.id, press: +T.Leg.press().toFixed(2), call: c.call, indent: +c.indent.toFixed(3), residual: +c.residual.toFixed(3), echodensity: !!c.echodensity };
}

async function frame(req: Extract<WorkerRequest, { type: 'frame' }>, gen: number): Promise<FrameResult | { superseded: true } | { offBody: true }> {
  if (SCAN === 'lung') return lungFrame(req, gen);
  const E = T.Echo, t0 = performance.now();
  const pose = poseFor(req.win, req.state);
  if (!pose) return { offBody: true };
  const D = req.depth;
  let q: Quality = req.quality;
  // 'live' is rendered as the settled image but reported as 'live' (no settled-only side effects)
  const live = q === 'live';
  if (live) q = 'settled';
  if ((q === 'hd2' || q === 'hd4') && !E.rasterBegin) q = 'settled';
  let r: any, rgba: Uint8ClampedArray;
  const key = JSON.stringify([req.win, req.state, D, SETUP.position]);
  if (q === 'coarse' || q === 'settled') {
    r = q === 'coarse' ? E.raster(pose, D, D / 130, { bins: 91, step: 1.6 }) : E.raster(pose, D, settledPx(D), { bins: settledBins(), step: 1 });
    rgba = E.shade(r);
  } else {
    const F = q === 'hd2' ? 2 : 4;
    r = E.rasterBegin(pose, D, settledPx(D) / F, { bins: 161 * F, step: 1, keepBins: true });
    const band = Math.max(4, Math.round(r.H / 32));
    const r2 = F === 4 && hd2 && hd2.key === key ? hd2.r : null;
    for (let j = 0; j < r.H; j += band) {
      if (F === 4 && r2) E.rasterRefineRows(r, r2, j, Math.min(r.H, j + band)); else E.rasterRows(r, j, Math.min(r.H, j + band));
      await yieldNow();
      if (gen !== frameGen) return { superseded: true };
    }
    // posterior enhancement reads the finished raster, so shading starts after every band is in
    rgba = new Uint8ClampedArray(r.W * r.H * 4);
    for (let j = 0; j < r.H; j += band) {
      E.shadeRows(r, rgba, j, Math.min(r.H, j + band), 1, { noiseGrid: F });
      await yieldNow();
      if (gen !== frameGen) return { superseded: true };
    }
    if (F === 2) hd2 = { key, r };
  }
  const labels = E.labels(r, SCAN === 'dvt' ? 0.06 : 0.8).map((l: any) => ({ name: l.name, x: l.x, y: l.y }));
  const outline = (E.outline ? E.outline(r, 40) : sectorOutline(r.R || 0, r.half || Math.PI / 4, D)).map((p: number[]) => [p[0], p[1]] as [number, number]);
  const res: FrameResult = {
    quality: live ? 'live' : q, win: req.win, state: req.state, depth: D,
    W: r.W, H: r.H, px: r.px, R: r.R || 0, half: r.half || Math.PI / 4, yTop: r.yTop || 0, lin: r.lin || 0,
    rgba, labels, outline, pose: poseInfo(pose), ms: Math.round(performance.now() - t0),
    inImage: q === 'settled' ? inImage(r, req.win) : undefined,
  };
  if (SCAN !== 'renal') res.marker = marker();
  if (SCAN === 'dvt' && q === 'settled') res.measure = dvtMeasure(req.win, req.state, D, r) as any;
  if (SCAN === 'gastric' && q === 'settled') {
    const ar = E.areas(r);
    res.measure = { antrum: +(((ar.ANTRUM || 0) + (ar.ANTRUM_W || 0))).toFixed(2), position: T.TTE.position() };
  }
  return res;
}

/** the imaged sector's outline (apex-based mm) for an engine whose echo.js has no outline() (cardiac) */
function sectorOutline(R: number, half: number, D: number) {
  const out: number[][] = [];
  for (let k = 0; k <= 40; k++) { const a = -half + (2 * half * k) / 40; out.push([R * Math.sin(a), R * Math.cos(a)]); }
  for (let k = 40; k >= 0; k--) { const a = -half + (2 * half * k) / 40; out.push([(R + D) * Math.sin(a), (R + D) * Math.cos(a)]); }
  return out;
}

function nearest(win: EngineWindow, state: ProbeState) {
  if (SCAN === 'lung') return lungNearest(state);
  if (SCAN === 'dvt') {
    poseFor(win, state);
    const V = T.Views, n = V.nearestPose(win, state);
    if (!n) return { view: null, stars: 0, closest: null };
    const v = V.BY[n.id];
    const sc = V.score(n.id, state, 0);
    const ok = n.plane <= V.TOL.plane && n.land <= V.TOL.land;
    const how = sc.why && sc.why.length ? sc.why.join(', ') : '';
    return ok ? { view: viewInfo(v), stars: sc.stars || 0, closest: null } : { view: null, stars: 0, closest: { name: v.name, how } };
  }
  applyPosition();
  const res = T.Views.nearest(win, state);
  return { view: res.view ? viewInfo(res.view) : null, stars: res.view ? res.quality : 0, closest: res.closest ? { name: res.closest.name, how: res.closest.how || '' } : null };
}

/** the window state whose footprint lies nearest an engine-frame point (golden-section on u) */
function locate(win: EngineWindow, point: V3, vHint: number) {
  if (SCAN === 'lung') return lungLocate(win, point);
  const W = T.TTE.WINDOWS[win];
  if (SCAN === 'dvt') {
    // the leg windows wrap the limb: search u (around) and v (along) together
    const d = (u: number, v: number) => { const s = T.Body.surface(u, v, W); return s ? Math.hypot(s.p[0] - point[0], s.p[1] - point[1], s.p[2] - point[2]) : 1e9; };
    let bu = W.home.u, bv = Math.max(W.v[0], Math.min(W.v[1], vHint)), best = d(bu, bv);
    for (let step = 16; step >= 0.25; step /= 2) {
      let moved = true;
      while (moved) {
        moved = false;
        for (const [du, dv] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
          const u = Math.max(W.u[0], Math.min(W.u[1], bu + du)), v = Math.max(W.v[0], Math.min(W.v[1], bv + dv));
          const e = d(u, v);
          if (e < best - 1e-6) { best = e; bu = u; bv = v; moved = true; }
        }
      }
    }
    return { u: bu, v: bv };
  }
  const v = Math.max(W.v[0], Math.min(W.v[1], point[2]));
  if (!W.side || W.side === 'front') return { u: Math.max(W.u[0], Math.min(W.u[1], point[0])), v };
  const d = (u: number) => {
    const s = T.Body.surface(u, v, W);
    return s ? Math.hypot(s.p[0] - point[0], s.p[1] - point[1]) : 1e9;
  };
  let a = W.u[0], b = W.u[1];
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a), e = a + g * (b - a);
  for (let k = 0; k < 40; k++) {
    if (d(c) < d(e)) b = e; else a = c;
    c = b - g * (b - a); e = a + g * (b - a);
  }
  return { u: (a + b) / 2, v };
}

/** the engine's own geometry, for the alignment (fit.ts, organs.ts) */
function geometry(grid: { win: EngineWindow; u: number; v: number }[]) {
  if (SCAN === 'lung') return lungGeometry(grid);
  const skin: { win: string; p: V3; n: V3; i: number }[] = [];
  const sample = (tag: string) => {
    grid.forEach((g, i) => {
      const W = T.TTE.WINDOWS[g.win];
      const s = T.Body.surface(g.u, g.v, W);
      if (s) skin.push({ win: tag ? `${g.win}:${tag}` : g.win, p: v3(s.p), n: v3(s.n), i });
    });
  };
  if (SCAN === 'dvt') {
    // both legs: the leg frame mirrors with the case's leg; one alignment serves both
    const c0 = T.Leg.getCase();
    for (const leg of ['left', 'right']) { T.Leg.setCase({ leg }); sample(leg); }
    T.Leg.setCase(c0);
  } else {
    applyPosition();
    sample('');
  }
  if (SCAN !== 'renal') return { skin } as any;
  const kid = (side: string) => { const k = T.Renal.kidney(side); return { c: v3(k.c), eL: v3(k.eL), eM: v3(k.eM), eA: v3(k.eA), r: v3(k.r) }; };
  const b = T.Renal.bladder();
  return { skin, kidneyRight: kid('right'), kidneyLeft: kid('left'), bladder: { c: v3(b.c), ax: v3(b.ax), mL: b.mL } };
}

/**
 * The engine's ribs, bladder, balloon and shaft as geometry, so the 3D cut-away shows what the
 * image is computed from. Read from the engine's own functions; every rib sample is checked
 * against the engine's classifier (a rib band where Body.foreground answers RIB).
 */
function renalSolids(): EngineSolids {
  const B = T.Body, P = B.P, DEG = Math.PI / 180, mid = (P.dFat + P.ribDeep) / 2;
  const ribs: EngineSolids['ribs'] = [];
  for (let k = 0; k < P.ribN + P.ribLowN; k++) {
    for (const side of [1, -1] as const) {
      let pts: number[] = [];
      const flush = () => { if (pts.length >= 24) ribs.push({ k, side, pts }); pts = []; };
      for (let aphi = 0; aphi <= 165; aphi += 1.5) {
        const phiDeg = side * aphi, phi = phiDeg * DEG, dx = P.AX * Math.sin(phi);
        let z: number;
        if (k < P.ribN) {
          const zA = P.ribZ0 - k * P.ribPitch - P.ribSlope * Math.abs(dx);
          z = B.by(zA) * Math.cos(phi) > -30 ? zA : B.ribAt(k, dx, phiDeg);
        } else z = B.ribAt(k, dx, phiDeg);
        const s = B.surfaceAt(phi, z), p = s.p, n = s.n;
        const code = B.foreground(p[0] + n[0] * mid, p[1] + n[1] * mid, p[2] + n[2] * mid);
        if (!code || (code & 255) !== B.SID.RIB) { flush(); continue; }
        const at = (d: number, dz: number) => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d + dz];
        pts.push(...at(P.dFat, P.ribHalf), ...at(P.dFat, -P.ribHalf), ...at(P.ribDeep, -P.ribHalf), ...at(P.ribDeep, P.ribHalf));
      }
      flush();
    }
  }
  const b = T.Renal.bladder();
  let bladder: EngineSolids['bladder'] = null;
  if (b) {
    // the lumen (shapeQ = 1) along rays from the centre, and the outer wall `wall` mm beyond it
    const rows = 28, cols = 48, lumen: number[] = [], outer: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const th = (Math.PI * i) / rows;
      for (let j = 0; j < cols; j++) {
        const ph = (2 * Math.PI * j) / cols;
        const d = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
        let lo = 0, hi = 2 * b.br;
        for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (T.Renal.shapeQ(b, b.c[0] + d[0] * m, b.c[1] + d[1] * m, b.c[2] + d[2] * m) <= 1) lo = m; else hi = m; }
        const r = (lo + hi) / 2;
        lumen.push(b.c[0] + d[0] * r, b.c[1] + d[1] * r, b.c[2] + d[2] * r);
        outer.push(b.c[0] + d[0] * (r + b.wall), b.c[1] + d[1] * (r + b.wall), b.c[2] + d[2] * (r + b.wall));
      }
    }
    bladder = { rows, cols, lumen, outer, mL: b.mL, shape: b.shape };
  }
  return {
    ribs, bladder,
    balloon: b?.balloon ? { c: v3(b.balloon.c), r: b.balloon.r } : null,
    shaft: b?.shaft ? { a: v3(b.shaft.a), b: v3(b.shaft.b), r: b.shaft.r } : null,
  };
}

// ---------------------------------------------------------------------------- the other scans' solids
/**
 * Surface nets over the engine's own classifier: the 3D cut-away shows the surfaces the image
 * is computed from (the stomach as distended by the case, the schematic heart, the lung's ribs
 * and bases). `label(x, y, z)` returns a group index (0 = none) for each sample of a box.
 */
async function surfaceNets(box: { lo: V3; hi: V3; h: number }, label: (x: number, y: number, z: number) => number, groups: { name: string; style: string }[]): Promise<ScanMesh[]> {
  const { lo, hi, h } = box;
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const lab = new Uint8Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    const z = lo[2] + k * h;
    for (let j = 0; j < ny; j++) {
      const y = lo[1] + j * h;
      for (let i = 0; i < nx; i++) lab[(k * ny + j) * nx + i] = label(lo[0] + i * h, y, z);
    }
    if (k % 8 === 7) await yieldNow();
  }
  const out: ScanMesh[] = [];
  const at = (i: number, j: number, k: number) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : lab[(k * ny + j) * nx + i]);
  for (let g = 1; g <= groups.length; g++) {
    // one vertex per cell (between 8 samples) whose corners disagree on "inside group g"
    const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
    const pos: number[] = [];
    const cell = (i: number, j: number, k: number) => (k * (ny - 1) + j) * (nx - 1) + i;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0;
      for (let c = 0; c < 8; c++) if (at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)) === g) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      // the mean of the crossing edges' midpoints
      let sx = 0, sy = 0, sz = 0, n = 0;
      const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      for (const [a, b] of E) {
        if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
        sx += ((a & 1) + (b & 1)) / 2; sy += (((a >> 1) & 1) + ((b >> 1) & 1)) / 2; sz += (((a >> 2) & 1) + ((b >> 2) & 1)) / 2; n++;
      }
      vid[cell(i, j, k)] = pos.length / 3;
      pos.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
    }
    if (!pos.length) continue;
    const idx: number[] = [];
    // a quad around every grid edge whose two ends disagree
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = at(i, j, k) === g, b = at(i + 1, j, k) === g;
      if (a !== b) quad(vid[cell(i, j - 1, k - 1)], vid[cell(i, j, k - 1)], vid[cell(i, j, k)], vid[cell(i, j - 1, k)], a);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = at(i, j, k) === g, b = at(i, j + 1, k) === g;
      if (a !== b) quad(vid[cell(i - 1, j, k - 1)], vid[cell(i - 1, j, k)], vid[cell(i, j, k)], vid[cell(i, j, k - 1)], a);
    }
    for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = at(i, j, k) === g, b = at(i, j, k + 1) === g;
      if (a !== b) quad(vid[cell(i - 1, j - 1, k)], vid[cell(i, j - 1, k)], vid[cell(i, j, k)], vid[cell(i - 1, j, k)], a);
    }
    // two passes of Laplacian smoothing over the mesh's own edges
    const nv = pos.length / 3, nb: number[][] = Array.from({ length: nv }, () => []);
    for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = idx[t + e], b = idx[t + ((e + 1) % 3)]; nb[a].push(b); nb[b].push(a); }
    let P = Float32Array.from(pos);
    for (let pass = 0; pass < 2; pass++) {
      const Q = new Float32Array(P.length);
      for (let v = 0; v < nv; v++) {
        const L = nb[v];
        if (!L.length) { Q[3 * v] = P[3 * v]; Q[3 * v + 1] = P[3 * v + 1]; Q[3 * v + 2] = P[3 * v + 2]; continue; }
        let x = 0, y = 0, z = 0;
        for (const u of L) { x += P[3 * u]; y += P[3 * u + 1]; z += P[3 * u + 2]; }
        Q[3 * v] = 0.5 * P[3 * v] + 0.5 * x / L.length; Q[3 * v + 1] = 0.5 * P[3 * v + 1] + 0.5 * y / L.length; Q[3 * v + 2] = 0.5 * P[3 * v + 2] + 0.5 * z / L.length;
      }
      P = Q;
    }
    out.push({ name: groups[g - 1].name, style: groups[g - 1].style, pos: P, idx: Uint32Array.from(idx) });
    await yieldNow();
  }
  return out;
}

/** a structure's extent in the engine (coarse pass over a box), padded */
function extentOf(box: { lo: V3; hi: V3 }, h: number, label: (x: number, y: number, z: number) => number): { lo: V3; hi: V3 } | null {
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (let z = box.lo[2]; z <= box.hi[2]; z += h) for (let y = box.lo[1]; y <= box.hi[1]; y += h) for (let x = box.lo[0]; x <= box.hi[0]; x += h) {
    if (!label(x, y, z)) continue;
    lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z);
    hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z);
  }
  if (lo[0] === Infinity) return null;
  return { lo: [lo[0] - 2 * h, lo[1] - 2 * h, lo[2] - 2 * h], hi: [hi[0] + 2 * h, hi[1] + 2 * h, hi[2] + 2 * h] };
}

/** a labeller from structure-id groups over Anatomy.classify (gastric, cardiac) */
function sidLabeller(groups: { name: string; style: string; sids: string[] }[]) {
  const A = T.Anatomy, map = new Uint8Array(256);
  groups.forEach((g, gi) => { for (const s of g.sids) { const k = A.SIDX ? A.SIDX[s] : A.SIDS.indexOf(s); if (k != null && k >= 0) map[k] = gi + 1; } });
  return (x: number, y: number, z: number) => map[A.classify(x, y, z) & 255];
}

const GASTRIC_GROUPS = [
  { name: 'Stomach (engine)', style: 'stomach', sids: ['ANTRUM', 'ANTRUM_W', 'GBODY', 'GBODY_W', 'FUNDUS', 'FUNDUS_W', 'PYLORUS', 'PYLORUS_W', 'DUOD', 'DUOD_W'] },
  { name: 'Pancreas (engine)', style: 'pancreas', sids: ['PANC'] },
  { name: 'Gallbladder (engine)', style: 'gallbladder', sids: ['GB', 'GB_W'] },
];
const CARDIAC_GROUPS = [
  { name: 'Heart (engine)', style: 'heart', sids: ['LV', 'LVMYO', 'RV', 'RVMYO', 'LA', 'RA', 'IVS', 'LVOT', 'RVOT', 'LAFUN', 'RAFUN', 'PAPAL', 'PAPPM', 'MV', 'TV', 'AV', 'PV', 'CS'] },
  { name: 'Aorta (engine)', style: 'artery', sids: ['AOROOT', 'AOASC', 'ARCH', 'DAO'] },
  { name: 'Pulmonary artery (engine)', style: 'pulmonary', sids: ['MPA', 'RPA', 'LPA'] },
  { name: 'Venae cavae (engine)', style: 'vein', sids: ['IVC'] },
];

async function scanSolids(): Promise<EngineSolids> {
  const empty: EngineSolids = { ribs: [], bladder: null, balloon: null, shaft: null, meshes: [] };
  if (SCAN === 'renal') return renalSolids();
  if (SCAN === 'gastric' || SCAN === 'cardiac') {
    applyPosition();
    const groups = SCAN === 'gastric' ? GASTRIC_GROUPS : CARDIAC_GROUPS;
    const label = sidLabeller(groups);
    const big = SCAN === 'gastric' ? { lo: [-170, -140, -320] as V3, hi: [170, 130, 40] as V3 } : { lo: [-130, -110, -160] as V3, hi: [150, 130, 140] as V3 };
    const ext = extentOf(big, 7, label);
    if (!ext) return empty;
    empty.meshes = await surfaceNets({ ...ext, h: 3 }, label, groups);
    return empty;
  }
  if (SCAN === 'dvt') { empty.meshes = dvtVessels(); return empty; }
  if (SCAN === 'lung') { empty.meshes = await lungSolids(); return empty; }
  return empty;
}

/** DVT: the leg's vessels as tubes, straight from the engine's sections (the press included) */
function dvtVessels(): ScanMesh[] {
  const Leg = T.Leg, out: ScanMesh[] = [];
  const seg = 20;
  for (const v of Leg.VES) {
    const pos: number[] = [], idx: number[] = [], clotPos: number[] = [], clotIdx: number[] = [];
    let rows = 0, crows = 0;
    for (let z = v.z0; z >= v.z1 - 1e-6; z -= 3) {
      const s = Leg.sectionAt(v, z);
      if (!s) continue;
      for (let k = 0; k < seg; k++) {
        const a = (2 * Math.PI * k) / seg;
        pos.push(...Leg.toBody([s.cx + s.a * Math.cos(a), s.cy + s.b * Math.sin(a), z]));
      }
      rows++;
      if (s.clot && s.ca > 0) {
        for (let k = 0; k < seg; k++) {
          const a = (2 * Math.PI * k) / seg;
          clotPos.push(...Leg.toBody([s.cx + s.ca * 0.98 * Math.cos(a), s.cy + Math.min(s.cb, s.b) * 0.98 * Math.sin(a), z]));
        }
        crows++;
      }
    }
    const tube = (n: number, I: number[]) => { for (let r = 0; r < n - 1; r++) for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg; I.push(a, c, b, b, c, d); } };
    tube(rows, idx);
    if (rows > 1) out.push({ name: `${T.Anatomy.NAMES[v.sid] || v.sid} (engine)`, style: v.kind === 'artery' ? 'artery' : 'vein', pos: Float32Array.from(pos), idx: Uint32Array.from(idx) });
    if (crows > 1) { tube(crows, clotIdx); out.push({ name: 'Thrombus (engine)', style: 'clot', pos: Float32Array.from(clotPos), idx: Uint32Array.from(clotIdx) }); }
  }
  return out;
}

// ============================================================================ the lung
/* The lung app's renderer (scans/lung/js: lung.js, basal.js, echo.js) has its own state
   { theta, z, rot, fan, rock } on an elliptical chest. Here u = theta (°), v = z (mm); a window
   is one side of the chest (zones 1–3), a view is a zone. */
const LUNG_NAMES: Record<string, string> = { pleura: 'Pleural line', diaphragm: 'Diaphragm', liver: 'Liver', spleen: 'Spleen', fluid: 'Pleural fluid', consolidation: 'Consolidation', spine: 'Spine', bline: 'B-line', aline: 'A-line', rib: 'Rib', bronchogram: 'Air bronchogram', compressed: 'Compressed lung' };
const lungState = (s: ProbeState) => ({ theta: s.u, z: s.v, rot: s.rot, fan: s.fan, rock: s.rock });
let lungStats: any = null;

function initLung(): InitResult {
  const L = T.Lung;
  const win = (side: 'right' | 'left') => {
    const z1 = L.zone(side === 'right' ? 'R1' : 'L1');
    return {
      id: side, name: side === 'right' ? 'Right chest' : 'Left chest', side, u: side === 'right' ? [-125, -4] : [4, 125], v: [-110, 65],
      lim: { rot: 180, fan: 40, rock: 40 }, home: { u: z1.theta, v: z1.z, rot: 0, fan: 0, rock: 0, press: 0 },
      depth: z1.depth, depthRange: [30, 240], hint: 'Indicator toward the head; slide between the ribs to the pleural line.', probe: 'phased', pos: 'supine',
    };
  };
  const windows: any = { right: win('right'), left: win('left') };
  const views = L.zones.map((z: any) => ({ id: z.id, name: `${z.id} · ${z.name}`, short: z.id, window: z.id[0] === 'R' ? 'right' : 'left', scoreDepth: z.depth, teach: `${z.lobe} · ${z.ics}.` }));
  const canon: any = {};
  for (const z of L.zones) { const h = L.home(z.id); canon[z.id] = { window: z.id[0] === 'R' ? 'right' : 'left', state: { u: h.theta, v: h.z, rot: 0, fan: 0, rock: 0, press: 0 } }; }
  return {
    scan: 'lung', engine: 'lung-POCUS v0.10', windows, views, canon, case: null as any, scanCase: { case: SETUP.lungCase, probe: SETUP.probe, gain: SETUP.gain },
    landmarks: { xiphoidTip: [0, 92, -62] } as any,
    extra: { cases: L.cases.map((c: any) => ({ id: c.id, name: c.name, short: c.short, note: c.note })), phenotypes: T.Phenotypes ? T.Phenotypes.list.map((p: any) => ({ id: p.id, name: p.name, caseId: p.caseId, zone: p.zone, description: p.description })) : [] },
  };
}

function lungPose(s: ProbeState) {
  const L = T.Lung, E = T.LungEcho, st = L.clamp(lungState(s)), p = L.pose(st), g = E.geometry(SETUP.probe, 100);
  const n = v3(p.n), i = v3(p.i), R = g.R;
  return {
    tip: v3(p.tip), apex: sub3(p.tip, [n[0] * R, n[1] * R, n[2] * R]), n, L: v3(p.L), N: v3(p.N), Nc: norm3(cross3(i, n)), i, t: norm3(cross3(n, i)),
    surf: v3(L.surface(st.theta, st.z)), R, fov: (2 * g.half * 180) / Math.PI, lin: SETUP.probe === 'linear' ? 2 * g.xmax : 0,
  };
}

async function lungFrame(req: Extract<WorkerRequest, { type: 'frame' }>, gen: number): Promise<FrameResult | { superseded: true }> {
  const L = T.Lung, E = T.LungEcho, t0 = performance.now();
  const st = L.clamp(lungState(req.state)), D = req.depth, probe = SETUP.probe;
  const F = req.quality === 'coarse' ? 0.5 : req.quality === 'hd2' ? 2 : req.quality === 'hd4' ? 3 : 1;
  const r = E.begin(st, SETUP.lungCase, probe, D, SETUP.gain, req.time || 0, { scale: F });
  const band = Math.max(8, Math.round(r.NB / 8));
  for (let b = 0; b < r.NB; b += band) { r.rays_(b, Math.min(r.NB, b + band)); if (F > 1) { await yieldNow(); if (gen !== frameGen) return { superseded: true }; } }
  r.rows_(0, r.H);
  const f = r.end_();
  if (req.quality === 'settled') lungStats = { stats: f.stats, depth: D, probe, gain: SETUP.gain };
  const g = E.geometry(probe, D), linear = probe === 'linear';
  const px = (2 * g.xmax) / (f.W - 1), pxY = (g.ybot - g.ytop) / (f.H - 1);
  const outline: [number, number][] = [];
  if (linear) outline.push([-g.xmax, 0], [g.xmax, 0], [g.xmax, D], [-g.xmax, D]);
  else {
    for (let k = 0; k <= 40; k++) { const a = -g.half + (2 * g.half * k) / 40; outline.push([g.R * Math.sin(a), g.R * Math.cos(a)]); }
    for (let k = 40; k >= 0; k--) { const a = -g.half + (2 * g.half * k) / 40; outline.push([(g.R + D) * Math.sin(a), (g.R + D) * Math.cos(a)]); }
  }
  const labels: FrameResult['labels'] = [];
  const skip = f.stats.organ > 100 * (f.scale || 1) * (f.scale || 1) ? ['pleura', 'aline', 'rib'] : ['spine'];
  for (const [m, a] of Object.entries(f.anchors as Record<string, number[]>)) {
    if (skip.includes(m) || !LUNG_NAMES[m]) continue;
    labels.push({ name: LUNG_NAMES[m], x: (a[0] / (f.W - 1)) * 2 * g.xmax - g.xmax, y: g.ytop + (a[1] / (f.H - 1)) * (g.ybot - g.ytop) });
  }
  const zone = L.nearest(st);
  return {
    quality: req.quality, win: req.win, state: req.state, depth: D,
    W: f.W, H: f.H, px, pxY, R: g.R, half: linear ? 0 : g.half, yTop: g.ytop, lin: linear ? 2 * g.xmax : 0,
    rgba: f.data, labels, outline, pose: lungPose(req.state), ms: Math.round(performance.now() - t0), marker: 'left', time: req.time || 0,
    inImage: req.quality === 'settled' ? `${zone.id} · ${zone.lobe} · ${zone.ics} · pleural line in ${Math.round(100 * f.stats.pleuralFraction)} % of the lines` : undefined,
  };
}

function lungNearest(s: ProbeState) {
  const L = T.Lung, st = L.clamp(lungState(s)), z = L.nearest(st);
  const view = { id: z.id, name: `${z.id} · ${z.name}`, short: z.id, window: z.id[0] === 'R' ? 'right' : 'left', scoreDepth: z.depth, teach: `${z.lobe} · ${z.ics}.` };
  const ls = lungStats;
  if (!ls) return { view, stars: 0, closest: null };
  // a full breath is assumed watched: the lung app's 4-second rule belongs to its Acquire mode
  const sc = L.score(st, z.id, ls.stats, ls.depth, ls.gain, ls.probe, 4, false);
  return sc.stars ? { view, stars: sc.stars, closest: null } : { view: null, stars: 0, closest: { name: view.name, how: sc.reasons[0] || '' } };
}

function lungLocate(win: EngineWindow, point: V3) {
  const th = (Math.atan2(point[0] / 145, point[1] / 100) * 180) / Math.PI;
  const u = win === 'right' ? Math.max(-125, Math.min(-4, th)) : Math.max(4, Math.min(125, th));
  return { u, v: Math.max(-110, Math.min(65, point[2])) };
}

function lungGeometry(grid: { win: EngineWindow; u: number; v: number }[]) {
  const L = T.Lung, skin: { win: string; p: V3; n: V3; i: number }[] = [];
  for (const [i, g] of grid.entries()) {
    const p = L.pose({ theta: g.u, z: g.v, rot: 0, fan: 0, rock: 0 });
    skin.push({ win: g.win, p: v3(L.surface(g.u, g.v)), n: v3(p.n), i });
  }
  return { skin } as any;
}

async function lungSolids(): Promise<ScanMesh[]> {
  const L = T.Lung, M: Record<string, number> = { rib: 1, lung: 2, compressed: 2, liver: 3, spleen: 3, fluid: 4, consolidation: 5 };
  const groups = [
    { name: 'Ribs (engine)', style: 'rib' }, { name: 'Lung (engine)', style: 'lung' }, { name: 'Liver / spleen (engine)', style: 'organ' },
    { name: 'Pleural fluid (engine)', style: 'fluid' }, { name: 'Consolidation (engine)', style: 'clot' },
  ];
  const label = (x: number, y: number, z: number) => M[L.sample([x, y, z], SETUP.lungCase, 0).m] || 0;
  return surfaceNets({ lo: [-150, -105, -135], hi: [150, 105, 75], h: 3 }, label, groups);
}

/** a drag step: locate the skin point, then a coarse (or, in High quality, live) image of the probe there */
async function drag(req: Extract<WorkerRequest, { type: 'drag' }>, gen: number) {
  const { u, v } = locate(req.win, req.point, req.state.v);
  const state = { ...req.state, u: Math.max(req.lim.u[0], Math.min(req.lim.u[1], u)), v: Math.max(req.lim.v[0], Math.min(req.lim.v[1], v)) };
  const f = await frame({ type: 'frame', win: req.win, state, depth: req.depth, quality: req.quality ?? 'coarse', time: req.time }, gen);
  // clamped: the point lies outside the window's range, so the probe stops at its edge. Measured
  // along the skin (the depth difference between the two bodies' skins does not count): more
  // than 12 mm between the pointer's point and the nearest skin point the window can reach
  let sp: { p: number[]; n: number[] } | null;
  if (SCAN === 'lung') {
    const p = T.Lung.pose({ theta: state.u, z: state.v, rot: 0, fan: 0, rock: 0 });
    sp = { p: T.Lung.surface(state.u, state.v), n: p.n };
  } else sp = T.Body.surface(state.u, state.v, T.TTE.WINDOWS[req.win]);
  let clamped = !sp;
  if (sp) {
    const d = [req.point[0] - sp.p[0], req.point[1] - sp.p[1], req.point[2] - sp.p[2]];
    const dn = d[0] * sp.n[0] + d[1] * sp.n[1] + d[2] * sp.n[2];
    clamped = Math.hypot(d[0] - dn * sp.n[0], d[1] - dn * sp.n[1], d[2] - dn * sp.n[2]) > 12;
  }
  return { u: state.u, v: state.v, clamped, frame: 'rgba' in f ? f : null };
}

function setup(s: ScanSetup) {
  if (s.position !== undefined) SETUP.position = s.position;
  if (s.probe) SETUP.probe = s.probe;
  if (s.gain != null) SETUP.gain = s.gain;
  hd2 = null;
  if (s.case) {
    if (SCAN === 'gastric') T.Gastric.setCase(s.case);
    else if (SCAN === 'dvt') { T.Leg.setCase(s.case); dvtRest.clear(); }
    else if (SCAN === 'lung' && typeof s.case.case === 'string') SETUP.lungCase = s.case.case;
  }
  applyPosition();
  return {
    position: T.TTE && T.TTE.position ? T.TTE.position() : SETUP.position,
    scanCase: SCAN === 'gastric' ? T.Gastric.getCase() : SCAN === 'dvt' ? T.Leg.getCase() : SCAN === 'lung' ? { case: SETUP.lungCase, probe: SETUP.probe, gain: SETUP.gain } : undefined,
    targets: SCAN === 'gastric' ? T.Gastric.targets() : undefined,
  };
}

let queue: Promise<void> = Promise.resolve();
scope.onmessage = (ev: MessageEvent<{ rid: number; req: WorkerRequest }>) => {
  const { rid, req } = ev.data;
  // anything that moves the probe makes a detail pass still running (or a frame still waiting)
  // stale at once — a drag must never wait behind a 4× pass of where the probe used to be
  if (req.type === 'frame' || req.type === 'drag') frameGen++;
  const gen = frameGen;
  // one request at a time, in order; a frame that is already stale when its turn comes is dropped
  queue = queue.then(async () => {
    try {
      let result: unknown;
      switch (req.type) {
        case 'init': result = init(req.base, req.sex, req.scan, req.files); break;
        case 'setCase': T.Renal.setCase(req.c); hd2 = null; result = T.Renal.getCase(); break;
        case 'setup': result = setup(req.s); break;
        case 'frame':
          if (gen !== frameGen) { result = { superseded: true }; break; }
          result = await frame(req, gen);
          break;
        case 'nearest': result = nearest(req.win, req.state); break;
        case 'pose': {
          if (SCAN === 'lung') { result = lungPose(req.state); break; }
          const p = poseFor(req.win, req.state); result = p ? poseInfo(p) : null; break;
        }
        case 'locate': result = locate(req.win, req.point, req.v); break;
        case 'geometry': result = geometry(req.grid); break;
        case 'solids': result = await scanSolids(); break;
        case 'drag':
          if (gen !== frameGen) { result = { superseded: true }; break; }
          result = await drag(req, gen);
          break;
        case 'score': result = null; break;
      }
      const r = result as FrameResult;
      const rgba = req.type === 'frame' ? (r as any)?.rgba : req.type === 'drag' ? (result as any)?.frame?.rgba : null;
      const transfer: Transferable[] = [];
      if (rgba) transfer.push(rgba.buffer);
      if (req.type === 'solids') for (const m of ((result as EngineSolids).meshes || [])) transfer.push(m.pos.buffer, m.idx.buffer);
      scope.postMessage({ rid, ok: true, result }, transfer);
    } catch (e) {
      scope.postMessage({ rid, ok: false, error: e instanceof Error ? `${e.message}\n${e.stack}` : String(e) });
    }
  });
};
