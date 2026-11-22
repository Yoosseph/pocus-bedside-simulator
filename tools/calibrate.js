/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// calibrate.js — find each view's canonical probe state and write js/canonical.js
// Usage: node tools/calibrate.js [viewId ...]
//
// Two stages, because the acoustic-window penalty needs a ray march and is far too slow
// for a full grid: stage 1 grids on pure plane geometry, stage 2 runs coordinate descent
// with the full objective (rendered structure areas AND shadow) from the best candidates.
// Each view is calibrated with its reference case set (Views.withRef), so the stored state
// matches what the learner is asked to reproduce.
const fs = require('fs'), path = require('path');
const TEE = require('./load')(['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'fluid']);
const { V, TTE, Echo, Views, Anatomy: A } = TEE;

function geomCost(v, p) {
  const t = v.target;
  let c = 0;
  const loc = q => { const r = V.sub(q, p.apex || p.tip); return { d: V.dot(r, p.N), x: V.dot(r, p.L), y: V.dot(r, p.n) }; };
  const R = p.R || 0, tanH = Math.tan((p.fov || 90) / 2 * V.DEG);
  // inside the imaged wedge: deeper than the skin, within the fan, within the depth
  const sectorPen = (o, maxD) => (o.y < R + 10 ? (R + 10 - o.y) * 20 : 0) + Math.max(0, Math.abs(o.x) - 0.85 * o.y * tanH) * 10 + Math.max(0, Math.hypot(o.x, o.y) - R - maxD) * 10;
  if (t.pts) t.pts.forEach(q => { const o = loc(q); c += o.d * o.d + sectorPen(o, v.scoreDepth * 0.95); });
  if (t.away) t.away.forEach(([q, m]) => { const o = loc(q); const d = Math.abs(o.d); if (d < m) c += (m - d) ** 2 * 3; });
  // free band inside clinical tolerance: an unweighted ang^2 made a perfect plane worth
  // more than a correct image, so calibration traded the structure away for a few degrees
  if (t.normal) { const ang = Math.acos(Math.min(1, Math.abs(V.dot(p.N, t.normal)))) / V.DEG; c += Math.max(0, ang - (t.normBand || v.normBand || 8)) ** 2 * 1.2; }
  if (t.centre) { const o = loc(t.centre); c += o.d * o.d + (o.x / 3) ** 2 + sectorPen(o, v.scoreDepth * 0.8) + Math.max(0, R + 25 - o.y) ** 2; }
  // orientation: the mirrored plane costs the same on every term above, so these decide it
  if (t.right) t.right.forEach(q => { const o = loc(q); c += Math.max(0, 10 - o.x) ** 2 * 2; });
  if (t.left) t.left.forEach(q => { const o = loc(q); c += Math.max(0, 10 + o.x) ** 2 * 2; });
  const s = p.state;
  c += 0.0008 * s.fan * s.fan + 0.003 * s.rock * s.rock + 0.01 * (s.press || 0) * (s.press || 0);
  return c;
}

// Direct measurement of the rendered image: required structures must be VISIBLE (present in
// the plane and not behind bone or gas), excluded ones absent — and the SHADOW itself is
// penalised: the centre ray must reach 60 mm unblocked and the shadowed fraction of the wedge
// costs. Without this the optimiser parks footprints on gas or bone whenever the required
// structures still peek out at the sides.
const SHADOW_CLEAR = 60;
function areaCost(v, p) {
  const r = Echo.raster(p, v.scoreDepth, 3.0, { bins: 41, step: 3.5 });
  const ar = Echo.areas(r);
  let c = 0;
  v.req.forEach(s => {
    const want = Views.reqWant(v, s);
    const short = Math.max(0, want - Views.reqArea(ar, s));
    c += short * short * 3.0 + (short / want) ** 2 * 12;           // absolute shortfall AND fraction missing
  });
  (v.bonus || []).forEach(s => {                                    // bonus structures: a quarter of the weight, so a frame that shows them is preferred but never required
    const want = Views.reqWant(v, s);
    const short = Math.max(0, want - Views.reqArea(ar, s));
    c += (short * short * 3.0 + (short / want) ** 2 * 12) * 0.25;
  });
  (v.excl || []).forEach(s => {
    const over = Math.max(0, (ar[s] || 0) - 0.6);
    c += over * over * 1.5;
  });
  const sh = Views.blockedFraction(r);
  c += sh * sh * 60;
  // the organ the view is about must itself be unshadowed (renal build): the visible fraction of
  // its in-plane area — the shadowed raster's area over the unblocked raster's — is penalised.
  // Without this the optimiser trades the kidney away for a wedge with fewer rib bands.
  if (v.unshadowed) {
    const rc = Echo.raster(p, v.scoreDepth, 3.0, { bins: 41, step: 3.5, noBlock: true }), arc = Echo.areas(rc);
    v.unshadowed.forEach(s => { const full = arc[s] || 0, vis = ar[s] || 0; if (full > 0.5) { const f = vis / full; c += (1 - f) * (1 - f) * 40 + Math.max(0, 0.75 - f) ** 2 * 120; } });
  }
  // the centre ray, and rays a hand tremor away from it (±4° rock and fan), must all reach
  // SHADOW_CLEAR unblocked — a state whose centre ray grazes a rib edge is not robust
  let cbWorst = null;
  [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].forEach(([dr, df]) => {
    const st = Object.assign({}, p.state); st.rock += dr; st.fan += df;
    const pp = dr || df ? TTE.pose(p.win, st) : p; if (!pp) return;
    const cb = TTE.centreBlock(pp, SHADOW_CLEAR);
    if (cb != null && (cbWorst == null || cb < cbWorst)) cbWorst = cb;
  });
  if (cbWorst != null) c += (SHADOW_CLEAR - cbWorst) ** 2 * 0.5;
  return c;
}

function full(v, st) {
  const p = TTE.pose(v.window, st); if (!p) return { c: 1e9 };
  return { c: geomCost(v, p) + areaCost(v, p), p };
}

function calibrate(v) {
  const W = TTE.WINDOWS[v.window];
  const cands = [];
  const press0 = W.press ? (v.seed && v.seed.press != null ? v.seed.press : 6) : 0;
  for (let u = W.u[0]; u <= W.u[1]; u += 5)
    for (let vv = W.v[0]; vv <= W.v[1]; vv += 5)
      for (let rot = -180; rot < 180; rot += 15)
        for (let fan = -W.lim.fan; fan <= W.lim.fan; fan += 10)
          for (let rock = -W.lim.rock; rock <= W.lim.rock; rock += 10) {
            const st = { u, v: vv, rot, fan, rock, press: press0 }, p = TTE.pose(v.window, st);
            if (!p) continue;
            cands.push({ st, c: geomCost(v, p) });
          }
  cands.sort((a, b) => a.c - b.c);
  // de-duplicate the shortlist so the starts are not all the same footprint, then (renal build)
  // rank a longer shortlist by the FULL objective before choosing the starts: on the flanks the
  // geometric cost alone parks every start under the same rib, and the descent cannot cross a
  // shadow band to reach the state that lights both poles
  const short = [];
  for (const cd of cands) {
    if (short.length >= 40) break;
    if (short.some(s => Math.abs(s.st.u - cd.st.u) < 6 && Math.abs(s.st.v - cd.st.v) < 6 && Math.abs(s.st.rot - cd.st.rot) < 12)) continue;
    short.push(cd);
  }
  short.forEach(cd => { cd.f = full(v, cd.st).c; });
  short.sort((a, b) => a.f - b.f);
  const starts = short.slice(0, 6);
  if (v.seed) starts.unshift({ st: Object.assign({}, v.seed), c: 0 });
  let best = null;
  for (const s0 of starts) {
    let cur = { st: Object.assign({}, s0.st), c: full(v, s0.st).c };
    const steps = { u: 4, v: 4, rot: 8, fan: 6, rock: 6 };
    if (W.press) steps.press = 6;
    for (let iter = 0; iter < 6; iter++) {
      let improved = true;
      while (improved) {
        improved = false;
        for (const k of Object.keys(steps)) for (const sg of [-1, 1]) {
          const st = Object.assign({}, cur.st); st[k] += sg * steps[k];
          const c = full(v, st).c;
          if (c < cur.c - 1e-6) { cur = { st, c }; improved = true; }
        }
      }
      for (const k in steps) steps[k] /= 2;
    }
    if (!best || cur.c < best.c) best = cur;
  }
  if (v.seed) {
    const ps = TTE.pose(v.window, v.seed), pb = TTE.pose(v.window, best.st);
    if (ps && pb && areaCost(v, pb) > areaCost(v, ps)) best = { st: Object.assign({}, v.seed), c: full(v, v.seed).c, kept: true };
  }
  return best;
}

const only = process.argv.slice(2);
const outPath = path.join(__dirname, '..', 'js', 'canonical.js');
let prev = {};
if (fs.existsSync(outPath)) { try { prev = require('./load')(['vec', 'canonical']).CANON || {}; } catch (e) { } }
const CANON = Object.assign({}, prev);

Views.LIST.forEach(v => {
  if (only.length && !only.includes(v.id)) return;
  const t0 = Date.now();
  Views.withRef(v, () => {
    const b = calibrate(v), p = TTE.pose(v.window, b.st);
    const rel = V.sub(v.anchor, p.tip), d = V.dot(rel, p.N), anchor = V.sub(v.anchor, V.mul(p.N, d));
    const r = Echo.raster(p, v.scoreDepth, 1.2, { bins: 121, step: 1.4 }), ar = Echo.areas(r);
    const req = {}, excl = {}, warn = [];
    v.req.forEach(s => { const a = Views.reqArea(ar, s), key = Views.reqKey(s); if (a < 0.3) warn.push('req ' + key + ' only ' + a.toFixed(2)); req[key] = +Math.max(0.15, Math.min(a * 0.35, 2.5)).toFixed(2); });
    v.excl.forEach(s => { const a = ar[s] || 0; if (a > 0.4) warn.push('excl ' + s + ' present ' + a.toFixed(2)); excl[s] = +Math.max(0.8, a * 2).toFixed(2); });
    const cl = TTE.clampState(v.window, b.st);
    const st = {}; for (const k in cl) st[k] = +(+cl[k]).toFixed(1);
    const cb = TTE.centreBlock(p, 80), sh = Views.blockedFraction(r);
    CANON[v.id] = { window: v.window, sex: v.sex || null, state: st,
      N: p.Nc.map(x => +x.toFixed(4)), n: p.n.map(x => +x.toFixed(4)), anchor: anchor.map(x => +x.toFixed(2)),   // N is the PHYSICAL plane normal (Nc), independent of the screen convention
      req, excl, cost: +b.c.toFixed(1), shadow: +sh.toFixed(3), centreBlocked: cb };
    const shown = Object.keys(ar).filter(k => ar[k] > 0.35 && !['SOFT', 'SKIN', 'FAT', 'MUSCLE', 'SHADOW'].includes(k))
      .sort((a2, b2) => ar[b2] - ar[a2]).map(k => k + ':' + ar[k].toFixed(1)).join(' ');
    console.log(v.id.padEnd(12), JSON.stringify(st), 'cost', b.c.toFixed(1), 'anchorOff', d.toFixed(1), 'shadow', (sh * 100).toFixed(0) + '%', 'centre', cb ? 'BLOCKED@' + cb : 'clear',
      ((Date.now() - t0) / 1000).toFixed(0) + 's', warn.length ? ' !! ' + warn.join('; ') : '', '\n   ', shown);
  });
});

fs.writeFileSync(outPath, '/* canonical.js — GENERATED by tools/calibrate.js from the model. Do not edit by hand.\n   © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */\n(function (G) { (G.TEE || (G.TEE = {})).CANON = ' + JSON.stringify(CANON, null, 1) + '; })(typeof window !== \'undefined\' ? window : globalThis);\n');
