/// <reference lib="webworker" />
/**
 * The ultrasound engine in a classic Web Worker. Yuriy's engine files (js/*.js) are loaded
 * unchanged with importScripts, in the order of tools/load.js, and attach themselves to
 * self.TEE. Nothing here changes how an image is computed; this is the display scheme of the
 * original app (coarse while moving, settled when still, then 2× and 4× detail) moved off the
 * main thread.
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

const scope = self as unknown as DedicatedWorkerGlobalScope & { TEE: any };

const ENGINE_FILES = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid', 'coach'];

let T: any = null;
let frameGen = 0;
/** the finished 2× raster of the last settled pose feeds the 4× refinement */
let hd2: { key: string; r: any } | null = null;

const settledPx = (D: number) => Math.max(0.5, D / 300);
const yieldNow = () => new Promise<void>((r) => setTimeout(r, 0));
const v3 = (a: number[]): V3 => [a[0], a[1], a[2]];

function init(base: string, sex: 'm' | 'f'): InitResult {
  scope.importScripts(...ENGINE_FILES.map((f) => `${base}engine/${f}.js`));
  T = scope.TEE;
  T.Renal.setCase({ sex });
  const W = T.TTE.WINDOWS;
  const windows: any = {};
  for (const id of Object.keys(W)) {
    const w = W[id];
    windows[id] = { id, name: w.name, side: w.side, u: w.u, v: w.v, lim: w.lim, press: w.press, home: { press: 0, ...w.home }, depth: w.depth, depthRange: w.depthRange, hint: w.hint };
  }
  const views = T.Views.LIST.map((v: any) => ({ id: v.id, name: v.name, short: v.short, window: v.window, scoreDepth: v.scoreDepth, teach: v.teach }));
  const canon: any = {};
  for (const v of T.Views.LIST) {
    const c = T.Views.canon(v.id);
    if (c) canon[v.id] = { window: c.window, state: { press: 0, ...c.state } };
  }
  const P = T.Body.P;
  const kR = T.Renal.kidney('right').c, kL = T.Renal.kidney('left').c, bl = T.Renal.bladder().c;
  // xiphoid tip: midline, on the sternum's mid-depth under the anterior skin; symphysis top:
  // the top of the pubis, midway through its depth (js/body.js P.pubis)
  const yFront = (z: number) => T.Body.skinY(P.X0, z);
  const landmarks = {
    kidneyRight: v3(kR), kidneyLeft: v3(kL), bladder: v3(bl),
    xiphoidTip: [P.X0, yFront(P.xiphoid) - P.sternDeep / 2, P.xiphoid] as V3,
    symphysisTop: [P.X0, yFront(P.pubis.z[1]) - (P.pubis.d0 + P.pubis.d1) / 2, P.pubis.z[1]] as V3,
  };
  return { engine: T.ENGINE.version, windows, views, canon, case: T.Renal.getCase(), landmarks };
}

function poseInfo(p: any) {
  return { tip: v3(p.tip), apex: v3(p.apex), n: v3(p.n), L: v3(p.L), N: v3(p.N), Nc: v3(p.Nc), i: v3(p.i), t: v3(p.t), surf: v3(p.surf), R: p.R, fov: p.fov };
}

/** what is actually in this image (the original app's "In this image" line) */
function inImage(r: any, win: EngineWindow): string {
  const E = T.Echo, ar = E.areas(r), W = T.TTE.WINDOWS[win];
  let tot = 0;
  for (const k in ar) tot += ar[k];
  const sh = tot ? Math.round((100 * (ar.SHADOW || 0)) / tot) : 0;
  const parts: string[] = [];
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
  parts.push(`${sh} % of the frame in shadow`);
  return parts.join(' · ');
}

async function frame(req: Extract<WorkerRequest, { type: 'frame' }>, gen: number): Promise<FrameResult | { superseded: true } | { offBody: true }> {
  const E = T.Echo, t0 = performance.now();
  const pose = T.TTE.pose(req.win, req.state);
  if (!pose) return { offBody: true };
  const D = req.depth, q: Quality = req.quality;
  let r: any, rgba: Uint8ClampedArray;
  const key = JSON.stringify([req.win, req.state, D]);
  if (q === 'coarse' || q === 'settled') {
    r = q === 'coarse' ? E.raster(pose, D, D / 130, { bins: 91, step: 1.6 }) : E.raster(pose, D, settledPx(D), { bins: 161, step: 1 });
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
  const labels = E.labels(r, 0.8).map((l: any) => ({ name: l.name, x: l.x, y: l.y }));
  const outline = E.outline(r, 40).map((p: number[]) => [p[0], p[1]] as [number, number]);
  return {
    quality: q, win: req.win, state: req.state, depth: D,
    W: r.W, H: r.H, px: r.px, R: r.R, half: r.half, yTop: r.yTop,
    rgba, labels, outline, pose: poseInfo(pose), ms: Math.round(performance.now() - t0),
    inImage: q === 'settled' ? inImage(r, req.win) : undefined,
  };
}

function nearest(win: EngineWindow, state: ProbeState) {
  const res = T.Views.nearest(win, state);
  const view = res.view ? { id: res.view.id, name: res.view.name, short: res.view.short, window: res.view.window, scoreDepth: res.view.scoreDepth, teach: res.view.teach } : null;
  return { view, stars: res.view ? res.quality : 0, closest: res.closest ? { name: res.closest.name, how: res.closest.how || '' } : null };
}

/** the window state whose footprint lies nearest an engine-frame point (golden-section on u) */
function locate(win: EngineWindow, point: V3, vHint: number) {
  const W = T.TTE.WINDOWS[win];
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
  void vHint;
  return { u: (a + b) / 2, v };
}

/** the engine's own geometry, for the alignment (fit.ts, organs.ts) */
function geometry(grid: { win: EngineWindow; u: number; v: number }[]) {
  const skin = [];
  for (const g of grid) {
    const s = T.Body.surface(g.u, g.v, T.TTE.WINDOWS[g.win]);
    if (s) skin.push({ win: g.win, p: v3(s.p), n: v3(s.n) });
  }
  const kid = (side: string) => { const k = T.Renal.kidney(side); return { c: v3(k.c), eL: v3(k.eL), eM: v3(k.eM), eA: v3(k.eA), r: v3(k.r) }; };
  const b = T.Renal.bladder();
  return { skin, kidneyRight: kid('right'), kidneyLeft: kid('left'), bladder: { c: v3(b.c), ax: v3(b.ax), mL: b.mL } };
}

/**
 * The engine's ribs, bladder, balloon and shaft as geometry, so the 3D cut-away shows what the
 * image is computed from. Read from the engine's own functions; every rib sample is checked
 * against the engine's classifier (a rib band where Body.foreground answers RIB).
 */
function solids(): EngineSolids {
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

/** a drag step: locate the skin point, then a coarse image of the probe there */
async function drag(req: Extract<WorkerRequest, { type: 'drag' }>, gen: number) {
  const { u, v } = locate(req.win, req.point, req.state.v);
  const state = { ...req.state, u: Math.max(req.lim.u[0], Math.min(req.lim.u[1], u)), v: Math.max(req.lim.v[0], Math.min(req.lim.v[1], v)) };
  const f = await frame({ type: 'frame', win: req.win, state, depth: req.depth, quality: 'coarse' }, gen);
  // clamped: the point lies outside the window's range, so the probe stops at its edge. Measured
  // along the skin (the depth difference between the two bodies' skins does not count): more
  // than 12 mm between the pointer's point and the nearest skin point the window can reach
  const sp = T.Body.surface(state.u, state.v, T.TTE.WINDOWS[req.win]);
  let clamped = !sp;
  if (sp) {
    const d = [req.point[0] - sp.p[0], req.point[1] - sp.p[1], req.point[2] - sp.p[2]];
    const dn = d[0] * sp.n[0] + d[1] * sp.n[1] + d[2] * sp.n[2];
    clamped = Math.hypot(d[0] - dn * sp.n[0], d[1] - dn * sp.n[1], d[2] - dn * sp.n[2]) > 12;
  }
  return { u: state.u, v: state.v, clamped, frame: 'rgba' in f ? f : null };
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
        case 'init': result = init(req.base, req.sex); break;
        case 'setCase': T.Renal.setCase(req.c); hd2 = null; result = T.Renal.getCase(); break;
        case 'frame':
          if (gen !== frameGen) { result = { superseded: true }; break; }
          result = await frame(req, gen);
          break;
        case 'nearest': result = nearest(req.win, req.state); break;
        case 'pose': { const p = T.TTE.pose(req.win, req.state); result = p ? poseInfo(p) : null; break; }
        case 'locate': result = locate(req.win, req.point, req.v); break;
        case 'geometry': result = geometry(req.grid); break;
        case 'solids': result = solids(); break;
        case 'drag':
          if (gen !== frameGen) { result = { superseded: true }; break; }
          result = await drag(req, gen);
          break;
      }
      const r = result as FrameResult;
      const rgba = req.type === 'frame' ? (r as any)?.rgba : req.type === 'drag' ? (result as any)?.frame?.rgba : null;
      if (rgba) scope.postMessage({ rid, ok: true, result }, [rgba.buffer]);
      else scope.postMessage({ rid, ok: true, result });
    } catch (e) {
      scope.postMessage({ rid, ok: false, error: e instanceof Error ? `${e.message}\n${e.stack}` : String(e) });
    }
  });
};
