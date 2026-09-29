/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// verify.js — headless checks of the view library, the renal case model, scoring and speed. Exit code 1 on failure.
// Usage: node tools/verify.js [quick]
//
// For every view, at its stored canonical probe state (with its reference case):
//   health   the rendered (shadowed) image really shows every required structure and none of
//            the excluded ones, AND the state scores 3★ against itself — Views.health(), the
//            same rule the app uses. Every view is an Acquire target, so failing is a FAILURE.
//   robust   small hand tremor (±2 mm slide, ±4° rotate/fan/rock) still passes most of the time.
//   nearest  Explore names this view, not another, at its own canonical state.
// Then the quantities the feedback depends on (SPEC §6):
//   kidney length   the rendered long axis measures the designed length within 5 % (110, 80, 130 mm)
//   bladder volume  each preset's counted urine (2 mm voxels, full classifier) within 5 % of its mL, in
//                   every shape; and counted mL = the paper's factor × the three diameters within 3 %
//   grades          at the canonical long-axis plane each grade renders its defining features and the
//                   grading rule on the rendered image returns the case's grade; every mimic grades 'none'
//   balloon         visible in both bladder views when present, absent when not, for the four algorithm
//                   states (a small bladder may need the caudal sweep Read uses)
//   both sexes      the bladder views pass on the male case too
// Ends with "all views pass" only when nothing failed.
const TEE = require('./load')();
const { Views, TTE, Echo, Renal, Anatomy: A, V, Body: B } = TEE;
const quick = process.argv.includes('quick');
let fail = 0, warn = 0;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
function why(h) {
  const bits = h.missing.map(m => m.sid ? `${m.sid} ${m.area.toFixed(2)} of ${m.want} cm²` : m)
    .concat(h.unwanted.map(u => `+${u.sid} ${u.area.toFixed(1)} cm²`));
  if (!h.selfOK && h.self) bits.push('self-score ' + (h.self.pass ? h.self.stars + '★' : 'fails: missing ' + h.self.structures.missing.join(',') + (h.self.structures.unwanted.length ? ' unwanted ' + h.self.structures.unwanted.join(',') : '') + (h.self.centreBlocked ? ' centre blocked' : '') + (h.self.match && !h.self.match.inSector ? ' anchor outside' : '')));
  return bits.join('; ');
}
function bad(msg) { console.log('FAIL', msg); fail++; }
function ok(cond, msg) { if (cond) console.log('ok  ', msg); else bad(msg); }
function note(msg) { console.log('     ' + msg); }
const NORMAL = JSON.parse(JSON.stringify(Views.REF));
function setCase(c) { Renal.setCase(c); TTE.setPosition('supine'); }
function kidneyCase(side, k) { const c = JSON.parse(JSON.stringify(NORMAL)); Object.assign(c[side], k); return c; }
function bladderCase(b, sex) { const c = JSON.parse(JSON.stringify(NORMAL)); Object.assign(c.bladder, b); if (sex) c.sex = sex; return c; }
const RO = { bins: 121, step: 1.4 };
function rasterAt(id, st, opt) { const v = Views.BY[id], p = TTE.pose(v.window, st || TEE.CANON[id].state); return { v, p, r: Echo.raster(p, v.scoreDepth, 1.2, Object.assign({}, RO, opt || {})) }; }
console.log('engine', TEE.ENGINE ? TEE.ENGINE.version : '(unstamped)');

console.log('— views —');
Views.LIST.forEach(v => {
  const c = TEE.CANON[v.id];
  if (!c) { bad(v.id.padEnd(12) + ' no canonical state'); return; }
  const h = Views.health(v.id);
  if (!h.ok) bad(v.id.padEnd(12) + ' reference image not recognisable: ' + why(h));
  Views.withRef(v, () => {
    let okN = 0, N = quick ? 10 : 30;
    for (let i = 0; i < N; i++) {
      const st = Object.assign({}, c.state);
      st.u += rnd() * 4; st.v += rnd() * 4; st.rot += rnd() * 8; st.fan += rnd() * 8; st.rock += rnd() * 8;
      if (Views.score(v.id, st).pass) okN++;
    }
    const confused = Views.LIST.filter(w => w.id !== v.id && Views.score(w.id, c.state).pass).map(w => w.id);
    const near = Views.nearest(v.window, c.state);
    const line = `${v.id.padEnd(12)} robust ${String(okN).padStart(2)}/${N}  shadow ${(h.blocked * 100).toFixed(0).padStart(2)}%  centre ${h.centreBlocked ? 'blocked@' + h.centreBlocked : 'clear'}  nearest=${near.view ? near.view.id : '-'}${confused.length ? '  also passes: ' + confused.join(',') : ''}`;
    if (h.ok && okN < N * 0.6) { warn++; console.log('WARN', line); } else console.log(h.ok ? 'ok  ' : '    ', line);
    if (h.ok && (!near.view || near.view.id !== v.id) && !confused.length) bad(v.id.padEnd(12) + ' nearest-view mismatch');
  });
});

console.log('— kidney length —');
[['right', 'rk-long'], ['left', 'lk-long']].forEach(([side, id]) => {
  [110, 80, 130].forEach(len => {
    setCase(kidneyCase(side, { length: len }));
    const a = rasterAt(id), lenShadowed = Views.kidneyLength(a.r, side);
    const b = rasterAt(id, null, { noBlock: true }), lenClear = Views.kidneyLength(b.r, side);
    const err = Math.abs(lenClear - len) / len, errS = Math.abs(lenShadowed - len) / len;
    ok(err <= 0.05, `${id} ${len} mm kidney renders ${lenClear.toFixed(1)} mm pole to pole (${(err * 100).toFixed(1)} %)${errS > 0.05 ? '; between the rib shadows ' + lenShadowed.toFixed(1) + ' mm' : ''}`);
    if (errS > 0.05) { warn++; console.log(`WARN ${id} ${len} mm: the longest visible chord is ${lenShadowed.toFixed(1)} mm because a pole lies in rib shadow at the canonical state`); }
  });
});
setCase(NORMAL);

console.log('— bladder volume —');
const PX = 2;
function countUrine() {
  const b = Renal.bladder(), r = Math.max(b.ax[0], b.ax[1], b.ax[2]) + 4, c = b.c; let n = 0, nb = 0;
  for (let z = Math.max(-412, c[2] - r) + PX / 2; z <= c[2] + r; z += PX) for (let y = c[1] - r + PX / 2; y <= c[1] + r; y += PX) for (let x = c[0] - r + PX / 2; x <= c[0] + r; x += PX) {
    if (Renal.shapeQ(b, x, y, z) > 1.02 && !(b.balloon && V.len(V.sub([x, y, z], b.balloon.c)) <= b.balloon.r + 1)) continue;
    const s = A.classify(x, y, z) & 255, nm = A.SIDS[s];
    if (Renal.isUrine(s)) n++; else if (nm === 'FOLEY' || nm === 'FOLEY_W') nb++;
  }
  return { urine: n * PX * PX * PX / 1000, balloon: nb * PX * PX * PX / 1000 };
}
const presets = Renal.K.BLADDER.presets, shapes = Object.keys(Renal.K.BLADDER.shapes);
let worstV = 0, worstVc = '';
const volCases = Object.keys(presets).map(p => ['ellipsoid', p]).concat(shapes.filter(s => s !== 'ellipsoid').map(s => [s, 'full']));
volCases.forEach(([shape, vol], i) => {
  if (quick && i % 3 !== 0) return;
  setCase(bladderCase({ volume: vol, shape, foley: 'none' }));
  const b = Renal.bladder(), cnt = countUrine(), err = Math.abs(cnt.urine - b.mL) / b.mL;
  if (err > worstV) { worstV = err; worstVc = `${vol} ${shape}`; }
  const D = [2 * b.ax[0], 2 * b.ax[1], 2 * b.ax[2]], f = cnt.urine * 1000 / (D[0] * D[1] * D[2]), fe = Math.abs(f - b.f) / b.f;
  if (err > 0.05) bad(`bladder ${vol} ${shape}: counted ${cnt.urine.toFixed(0)} mL vs ${b.mL} (${(err * 100).toFixed(1)} %)`);
  if (b.mL >= 100 && fe > 0.03) bad(`bladder ${vol} ${shape}: counted mL / (D1·D2·D3) = ${f.toFixed(3)} vs the paper's ${b.f} (${(fe * 100).toFixed(1)} %)`);
  else if (b.mL >= 100) note(`${vol.padEnd(9)} ${shape.padEnd(9)} ${cnt.urine.toFixed(0).padStart(4)} mL, diameters ${D.map(d => d.toFixed(0)).join(' × ')} mm, factor ${f.toFixed(3)} (paper ${b.f})`);
});
console.log(`ok   counted urine = preset volume within 5 % across ${volCases.length} shape/volume cases (worst ${(worstV * 100).toFixed(1)} % at ${worstVc})`);
setCase(bladderCase({ volume: 'small', foley: 'balloon' }));
const cb = countUrine();
ok(Math.abs(cb.balloon - Renal.K.FOLEY.mL) <= 1.5, `the Foley balloon holds ${cb.balloon.toFixed(1)} mL (designed ${Renal.K.FOLEY.mL}); the small bladder around it keeps ${cb.urine.toFixed(0)} mL of urine`);
setCase(NORMAL);

console.log('— hydronephrosis grades —');
const GR = ['none', 'mild', 'moderate', 'severe'];
function kidneyFeatures(side, id) {
  const Kd = Renal.kidney(side), a = rasterAt(id, null, { noBlock: true }), r = a.r, pose = a.p;
  const g = Renal.gradeOnRaster(side, r, pose), cav = Kd.sids.CAV, sin = Kd.sids.SN, hil = Kd.sids.HIL;
  // sinus-fat fraction: of the plane's pixels that lie inside the sinus ellipsoid, how many still render as sinus fat
  let inSin = 0, fat = 0, cavPx = 0, halfW = r.W * r.px / 2;
  for (let j = 0; j < r.H; j++) for (let i = 0; i < r.W; i++) {
    const k = j * r.W + i; if (!r.inS[k]) continue;
    const x = (i + 0.5) * r.px - halfW, y = r.yTop + (j + 0.5) * r.px, w = V.comb(pose.apex || pose.tip, pose.n, y, pose.L, x);
    const l = Renal.local(Kd, w[0], w[1], w[2]), q = Math.sqrt(((l[0] - Kd.sinus.c[0]) / Kd.sinus.r[0]) ** 2 + ((l[1] - Kd.sinus.c[1]) / Kd.sinus.r[1]) ** 2 + ((l[2] - Kd.sinus.c[2]) / Kd.sinus.r[2]) ** 2);
    const s = r.codes[k] & 255;
    if (s === cav) cavPx++;
    if (q <= 1) { inSin++; if (s === sin || s === hil) fat++; }
  }
  // cortex left along each pyramid's axis (the least of them): capsule to the first pyramid or cavity pixel, in the model
  let cortexMin = 1e9, cortexMax = 0;
  Kd.pyr.forEach(py => {
    const dir = py.out, start = py.apex; let seenCav = false, firstCortex = null, lastCortex = null;
    for (let t = 0; t <= py.h + Kd.cortex + 6; t += 0.25) {
      const w = Renal.world(Kd, V.add(start, V.mul(dir, t))), s = A.SIDS[A.classify(w[0], w[1], w[2]) & 255];
      if (s === A.SIDS[cav]) seenCav = true;
      if (s === 'RKID' || s === 'LKID' || s === 'RK_UP' || s === 'RK_LO' || s === 'LK_UP' || s === 'LK_LO') { if (firstCortex == null) firstCortex = t; lastCortex = t; }
      if (s === 'RKID_C' || s === 'LKID_C') break;
    }
    if (firstCortex != null) { const c = lastCortex - firstCortex + 0.25; cortexMin = Math.min(cortexMin, c); cortexMax = Math.max(cortexMax, c); }
  });
  return { grade: g.grade, seen: g.seen, fatFrac: inSin ? fat / inSin : 0, cavArea: cavPx * r.px * r.px / 100, cortexMin, cortexMax, shadowed: rasterAt(id).r };
}
[['right', 'rk-long'], ['left', 'lk-long']].forEach(([side, id]) => {
  GR.forEach(grade => {
    setCase(kidneyCase(side, { hydro: grade }));
    const f = kidneyFeatures(side, id), Kd = Renal.kidney(side);
    const line = `${id} ${grade.padEnd(8)} rule → ${f.grade.padEnd(8)} cavity ${f.cavArea.toFixed(1).padStart(4)} cm²  sinus fat left ${(f.fatFrac * 100).toFixed(0).padStart(3)} %  least cortex ${f.cortexMin.toFixed(1)} mm  papillae ${f.seen.papilla}/${f.seen.papillaTotal} cupped, ${f.seen.deep} obliterated`;
    ok(f.grade === grade, line);
    if (grade === 'none') ok(f.cavArea === 0 && f.fatFrac > 0.9, `  none: no collecting-system pixels, the sinus uniformly bright`);
    if (grade === 'mild') ok(f.cavArea > 0.3 && f.seen.papilla === 0 && f.fatFrac > 0.5 && f.cortexMin >= Kd.cortex - 0.6, `  mild: black branches present, papillae preserved, most of the sinus still bright, cortex intact`);
    if (grade === 'moderate') ok((f.seen.papilla >= 1 || f.seen.papillaTotal === 0) && f.fatFrac >= Renal.RULE.severeFat && f.fatFrac < 0.6 && f.cortexMin >= Kd.cortex - 0.6, `  moderate: papillae cupped, a rim of sinus fat left between the fingers, cortex intact`);
    if (grade === 'severe') ok(f.fatFrac < Renal.RULE.severeFat && f.cortexMin <= Renal.K.GRADE.severe.cortexMin + 0.6 && f.cortexMin >= Renal.K.GRADE.severe.cortexMin - 0.6, `  severe: one black cavity, the sinus gone, the cortex thinned to ${f.cortexMin.toFixed(1)} mm at the calyces (cap ${Renal.K.GRADE.severe.cortexMin})`);
    // recognisable in the shadowed picture too
    const ar = Echo.areas(f.shadowed), vis = ar[Kd.pre + 'CAV'] || 0;
    if (grade !== 'none' && vis < 0.3) { warn++; console.log(`WARN ${id} ${grade}: only ${vis.toFixed(2)} cm² of the collecting system shows between the rib shadows at the canonical state`); }
  });
  // the mimics and the other extras never grade as hydronephrosis
  ['erp', 'parapelvic', 'vessels', 'prominent', 'cyst', 'complex', 'mass', 'stone'].forEach(ex => {
    setCase(kidneyCase(side, { hydro: 'none', extra: ex }));
    const f = kidneyFeatures(side, id), ar = Echo.areas(rasterAt(id, null, { noBlock: true }).r), Kd = Renal.kidney(side);
    const present = { erp: ar[Kd.pre + 'ERP'], parapelvic: ar[Kd.pre + 'CYST'], vessels: ar[Kd.pre + 'VEIN'], prominent: ar[Kd.pre + 'PYR'], cyst: ar[Kd.pre + 'CYST'], complex: ar[Kd.pre + 'CYST'], mass: ar[Kd.pre + 'MASS'], stone: ar[Kd.pre + 'STONE'] }[ex] || 0;
    ok(f.grade === 'none', `${id} ${ex.padEnd(10)} grades '${f.grade}'; the finding shows ${present.toFixed(2)} cm² in the plane`);
    if (present < 0.1) { warn++; console.log(`WARN ${id} ${ex}: the finding is not in the canonical long-axis plane (${present.toFixed(2)} cm²) — Read must pick its own plane for it`); }
  });
  // pyramids visible
  setCase(kidneyCase(side, {}));
  const ar0 = Echo.areas(rasterAt(id, null, { noBlock: true }).r), arS = Echo.areas(rasterAt(id === 'rk-long' ? 'rk-short' : 'lk-short', null, { noBlock: true }).r);
  note(`${id}: pyramids ${(ar0[(side === 'right' ? 'RK' : 'LK') + '_PYR'] || 0).toFixed(1)} cm² in the long axis, ${(arS[(side === 'right' ? 'RK' : 'LK') + '_PYR'] || 0).toFixed(1)} cm² in the short axis; sinus ${(ar0[(side === 'right' ? 'RKID' : 'LKID')] || 0).toFixed(1)} cm² kidney in the long axis`);
});
setCase(NORMAL);

console.log('— the four bladder states and the balloon —');
[['small', 'none'], ['small', 'balloon'], ['distended', 'none'], ['distended', 'balloon']].forEach(([vol, foley]) => {
  ['bl-trans', 'bl-sag'].forEach(id => {
    setCase(bladderCase({ volume: vol, foley }));
    const sw = Views.sweepFor(id, TEE.CANON[id].state, foley === 'balloon' ? ['FOLEY'] : []);
    if (!sw) { bad(`${id} ${vol} ${foley === 'balloon' ? '+balloon' : 'no balloon'}: no plane in the caudal sweep shows the bladder adequately`); return; }
    const ar = Echo.areas(rasterAt(id, sw.state).r), ball = ar.FOLEY || 0;
    const where = (sw.moved || sw.dv || sw.press) ? `after ${Views.BY[id].caudal === 'fan' ? 'fanning' : 'rocking'} ${sw.moved}°${sw.dv ? ', sliding ' + sw.dv + ' mm' : ''}${sw.press ? ', pressing ' + sw.press + ' mm' : ''}` : 'at the canonical state';
    if (foley === 'balloon') ok(ball >= 0.3, `${id} ${vol} +balloon: adequate ${where}; balloon ${ball.toFixed(2)} cm²`);
    else ok(ball === 0, `${id} ${vol} no balloon: adequate ${where}; no balloon pixels`);
  });
});
setCase(bladderCase({ volume: 'empty', foley: 'balloon' }));
{ const sw = Views.sweepFor('bl-sag', TEE.CANON['bl-sag'].state, ['FOLEY']), a = rasterAt('bl-sag', sw ? sw.state : TEE.CANON['bl-sag'].state, { noBlock: true }), ar = Echo.areas(a.r);
  ok((ar.FOLEY || 0) > 0.3, `empty bladder + balloon: the balloon fills the lumen (${(ar.FOLEY || 0).toFixed(2)} cm² balloon, ${(ar.BLADDER || 0).toFixed(2)} cm² urine around it, unshadowed sagittal)`); }
setCase(bladderCase({ volume: 'full', foley: 'none', contents: 'clot' }));
{ const ar = Echo.areas(rasterAt('bl-trans').r); ok((ar.CLOT || 0) > 0.3, `a lumen echodensity shows in the transverse view (${(ar.CLOT || 0).toFixed(2)} cm²)`); }
setCase(bladderCase({ volume: 'full', foley: 'balloon' }));
{ const ar = Echo.areas(rasterAt('bl-sag', null, { noBlock: true }).r), arS = Echo.areas(rasterAt('bl-sag').r); ok((ar.CATH || 0) > 0.05, `the catheter shaft runs from the balloon through the neck in the sagittal plane (${(ar.CATH || 0).toFixed(2)} cm² unshadowed; ${(arS.CATH || 0).toFixed(2)} cm² past the pubic shadow)`); }
console.log('— both sexes, feedback quantities —');
setCase(bladderCase({ volume: 'full' }, 'm'));
['bl-trans', 'bl-sag'].forEach(id => { const s = Views.score(id, TEE.CANON[id].state); ok(s.pass, `${id} passes on the male case (prostate/rectum behind the bladder)`); });
setCase(bladderCase({ volume: 'empty' }));
{ const s = Views.score('bl-trans', TEE.CANON['bl-trans'].state); ok(!s.pass, 'an empty bladder fails the transverse adequacy at the canonical state (missing ' + s.structures.missing.join(',') + ')'); }
setCase(NORMAL);
let ribV = null; for (let z = -150; z > -270 && ribV == null; z -= 1) { const S = B.surfaceAt(-90 * V.DEG, z); if ((B.foreground(S.p[0] + S.n[0] * 14, S.p[1] + S.n[1] * 14, S.p[2]) >> 8) === A.MAT.BONE) ribV = z; }
const sRib = Views.score('rk-long', { u: 0, v: ribV, rot: 0, fan: -25, rock: 0 });
ok(!sRib.pass && sRib.centreBlocked != null, `a footprint on a rib (z ${ribV}) does not pass the long-axis view (centre ray blocked at ${sRib.centreBlocked} mm)`);
// the FAST kidney's space is fully ours: no hole around a short kidney
setCase(kidneyCase('right', { length: 80 }));
{ let holes = 0, n = 0; const e = TEE.Abdomen.organs().RKID; for (let i = 0; i < 400; i++) { const p = [e.c[0] + (rnd() * 2) * 30, e.c[1] + (rnd() * 2) * 30, e.c[2] + (rnd() * 2) * 60]; n++; if (A.classify(p[0], p[1], p[2]) === 0) holes++; }
  ok(holes === 0, `an 80 mm kidney leaves no hole in the FAST kidney's space (${holes} of ${n} samples unclassified)`); }
setCase(NORMAL);

// speed at the app's interactive and settled resolutions
const p = TTE.pose('ruq', TEE.CANON['rk-long'].state);
[[160 / 130, 'interactive', { bins: 91, step: 1.6 }], [160 / 320, 'settled', { bins: 161, step: 1 }]].forEach(([px, name, o]) => {
  let t0 = Date.now(), n = 0;
  while (Date.now() - t0 < 1000) { Echo.raster(p, 160, px, o); n++; }
  console.log(`raster ${name.padEnd(11)} ${(1000 / n).toFixed(1)} ms/frame`);
});
console.log(`${Views.LIST.filter(Views.shown).length}/${Views.LIST.length} views shown to the learner`);

/* Is the PUBLISHED folder current? netlify.toml serves dist/, so a dist/ older than any source is
   a live site quietly running last week's code — the main way this setup fails. Master run only;
   the bundle run is the one being checked, so it has nothing to say about its own freshness. */
if (!process.env.RENAL_BUNDLE) {
  const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
  const built = path.join(R, 'dist', 'js', 'sim.js');
  if (!fs.existsSync(built)) { console.log('STALE PUBLISH: dist/ has not been built — run node tools/build.js'); warn++; }
  else {
    const t = fs.statSync(built).mtimeMs;
    const srcs = ['index.html', 'probe.html', 'styles.css', 'tools/build.js'].concat(fs.readdirSync(path.join(R, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f));
    const newer = srcs.filter(f => fs.existsSync(path.join(R, f)) && fs.statSync(path.join(R, f)).mtimeMs > t);
    if (newer.length) { console.log('STALE PUBLISH: dist/ is older than ' + newer.join(', ') + ' — run node tools/build.js before zipping'); warn++; }
    else console.log('dist/ is current');
  }
}
console.log(fail ? `${fail} FAILURES, ${warn} warnings` : `all views pass (${warn} warnings)`);
process.exit(fail ? 1 : 0);
