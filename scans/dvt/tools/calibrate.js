/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// calibrate.js — find the canonical state of each compression point and write js/canonical.js.
//   node tools/calibrate.js [p1 p3 ...]
// The objective is the anatomy, never the pixels: every required structure visible and
// unshadowed, the VEIN centred (SPEC dec. 14), the plane square across the limb, and the
// centre ray still clear of bone when the probe is rocked or fanned ±4° — the FAST lesson
// that a plane grazing a bone edge passes its own test and fails a hand tremor.
const fs = require('fs');
const TEE = require('./load')();
const { TTE, Echo, Views, Leg, V } = TEE;

const only = process.argv.slice(2).filter(a => /^p\d$/.test(a));
const PX = 0.3, OPT = { bins: 121, step: 1 };
const WANT = { CFV: 0.9, CFA: 0.4, GSV: 0.10, SFA: 0.30, PFA: 0.05, PERF: 0.02, FV: 0.40, DFV: 0.08, POPV: 0.40, POPA: 0.18 };

function objective(v, st) {
  const p = TTE.pose(v.window, st); if (!p) return null;
  Leg.fromPose(p);
  const r = Echo.raster(p, v.scoreDepth, PX, OPT);
  const a = Leg.areasOf(r), t = Views.target(v);
  let s = 0, detail = {};
  // 1. required structures, each capped at its wanted area
  v.req.forEach(k => {
    const got = a[k] ? a[k].lumen : 0, want = WANT[k] || 0.1;
    detail[k] = got;
    s += 40 * Math.min(1, got / want);
    if (got < Views.MIN_AREA) s -= 60;                 // a missing structure is disqualifying
  });
  // 2. the vein centred on the screen
  const iv = Leg.S[v.vein], n = r.cnt[iv];
  const cx = n ? r.sx[iv] / n : 999;
  s -= Math.abs(cx) * 1.2;
  // 3. the plane square across the limb (the vessel's own short axis)
  const dn = Math.acos(Math.min(1, Math.abs(V.dot(p.Nc, V.norm(t.normal))))) / V.DEG;
  s -= dn * 0.8;
  // 4. the vein's centre close to the plane
  const d = Math.abs(V.dot(V.sub(t.centre, p.tip), p.Nc));
  s -= d * 2.0;
  // 5. the centre ray clear of bone AS FAR AS THE TARGET, and still clear when the probe is
  //    rocked or fanned 4 degrees (the FAST lesson: a plane grazing a bone edge passes its own
  //    test and fails a hand tremor). Only bone SHALLOWER than the target matters: the distal
  //    femur lies behind the popliteal vessels in every living knee, and an objective that
  //    penalised it walked point 5 off its own plane by 8 mm and 10 degrees.
  const clearTo = Math.min(v.scoreDepth, V.len(V.sub(t.pts[1], p.tip)) + 3);
  for (const dd of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) {
    const q = TTE.pose(v.window, Object.assign({}, st, { fan: (st.fan || 0) + dd[0], rock: (st.rock || 0) + dd[1] }));
    if (!q) { s -= 40; continue; }
    const b = TTE.centreBlock(q, clearTo);
    if (b != null) s -= clearTo - b;
  }
  // 6. shadow over the target itself is a cost; shadow deeper than the target is not
  s -= 2 * (r.cnt[Leg.S.SHADOW] * PX * PX / 100);
  // 7. the mirror must be right: the artery on the screen side the target says
  if (V.dot(V.sub(t.right[0], t.centre), p.L) < 0) s -= 200;
  return { s, detail, r, p, cx, dn, d };
}

function search(v) {
  const W = TTE.WINDOWS[v.window], pt = v.point;
  const AIM = { p1: -2, p2: -1.5, p3: -1, p4: -0.5, p5: -6, p6: -9 };
  let best = null;
  const grid = (u0, v0, du, dv, dr, df, dk, nu, nv, nr) => {
    for (let i = -nu; i <= nu; i++) for (let j = -nv; j <= nv; j++)
      for (let ro = -nr; ro <= nr; ro++) for (let fa = -nr; fa <= nr; fa++) for (let rk = -nr; rk <= nr; rk++) {
        const st = { u: u0 + i * du, v: v0 + j * dv, rot: ro * dr, fan: fa * df, rock: rk * dk, press: 0 };
        if (st.u < W.u[0] || st.u > W.u[1] || st.v < W.v[0] || st.v > W.v[1]) continue;
        const o = objective(v, st); if (!o) continue;
        if (!best || o.s > best.o.s) best = { st, o };
      }
  };
  grid(AIM[pt.id], pt.z, 3, 3, 6, 5, 5, 3, 2, 1);                    // coarse
  let step = [1.5, 1.5, 3, 2.5, 2.5];
  for (let pass = 0; pass < 5; pass++) {                             // local descent
    let moved = false;
    const keys = ['u', 'v', 'rot', 'fan', 'rock'];
    keys.forEach((k, ki) => {
      for (const sgn of [1, -1]) {
        const st = Object.assign({}, best.st); st[k] = (st[k] || 0) + sgn * step[ki];
        if (k === 'u' && (st.u < W.u[0] || st.u > W.u[1])) continue;
        if (k === 'v' && (st.v < W.v[0] || st.v > W.v[1])) continue;
        const o = objective(v, st); if (!o) continue;
        if (o.s > best.o.s) { best = { st, o }; moved = true; }
      }
    });
    if (!moved) step = step.map(x => x / 2);
  }
  return best;
}

const CANON = {};
const t0 = Date.now();
Views.LIST.forEach(v => {
  if (only.length && only.indexOf(v.id) < 0) return;
  Views.under(Views.REF, () => {
    const b = search(v);
    if (!b) { console.log(v.id, 'NO STATE FOUND'); return; }
    const p = b.o.p;
    CANON[v.id] = {
      state: b.st, n: p.n.slice(), Nc: p.Nc.slice(), L: p.L.slice(), tip: p.tip.slice(),
      depth: v.scoreDepth, ref: Views.REF
    };
    console.log(`${v.id}  score ${b.o.s.toFixed(1)}  u ${b.st.u.toFixed(1)} v ${b.st.v.toFixed(1)} rot ${b.st.rot.toFixed(1)} fan ${b.st.fan.toFixed(1)} rock ${b.st.rock.toFixed(1)}` +
      `   vein off-centre ${Math.abs(b.o.cx).toFixed(1)} mm  plane ${b.o.dn.toFixed(1)}°  landmark ${b.o.d.toFixed(1)} mm   ` +
      Object.keys(b.o.detail).map(k => `${k} ${b.o.detail[k].toFixed(2)}`).join(' '));
  });
});

let old = {};
try { old = JSON.parse(fs.readFileSync(__dirname + '/../js/canonical.json', 'utf8')); } catch (e) { }
const merged = Object.assign(old, CANON);
fs.writeFileSync(__dirname + '/../js/canonical.json', JSON.stringify(merged, null, 1));
fs.writeFileSync(__dirname + '/../js/canonical.js',
  '/* canonical.js — GENERATED by tools/calibrate.js. Do not edit by hand; re-run the tool.\n' +
  '   The calibrated state of each compression point, with the PHYSICAL plane normal (Nc),\n' +
  '   which is what scoring compares against.   © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */\n' +
  '(function (G) { G.TEE.CANON = ' + JSON.stringify(merged, null, 1) + '; })(typeof window !== \'undefined\' ? window : globalThis);\n');
console.log('wrote js/canonical.js —', Object.keys(merged).length, 'views,', ((Date.now() - t0) / 1000).toFixed(0), 's');
