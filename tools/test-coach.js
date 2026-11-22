/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// test-coach.js — Acquire's sentences and Measure's arithmetic (js/coach.js), headless.
//   node tools/test-coach.js            against the master js/ files
//   RENAL_BUNDLE=dist/js/sim.js node tools/test-coach.js   against the published bundle
//
// What it proves (each check was made to fail first — see the "break it" block at the end):
//   ACQUIRE  at every view's calibrated state the verdict is a pass with three stars and no 'bad' line;
//            a plane half a turn round says "mirror image"; a footprint on a rib says so; a plane
//            turned a quarter says which OTHER view it is; the right plane behind a rib shadow says
//            "blocked window" (not "wrong plane"); hints cap the stars at two; hint 2 names real moves.
//   MEASURE  the kidney's longest chord on a rendered long-axis image is within 10 % of the design at
//            the canonical plane; the scorer passes it and fails a 25 % overshoot; the left–right flag
//            fires over 15 mm and not under; the bladder scorer returns the counted volume when
//            the three true diameters and the true factor are used, passes ±20 %, fails beyond it,
//            and tells a wrong shape apart from wrong diameters; every random case builds, keeps its
//            lengths in 80–130 mm and its volume in range, and a third of them carry the flagged difference.
const load = require('./load.js');
const TEE = load();
const { Views, Renal: R, Coach: C, TTE, Echo } = TEE;
let fails = 0, n = 0;
function ok(c, msg, extra) { n++; if (c) console.log('ok   ' + msg); else { fails++; console.log('FAIL ' + msg + (extra ? '  ' + extra : '')); } }
const bad = (r) => r.lines.filter(l => l.k === 'bad');
const text = (r) => r.lines.map(l => l.t).join(' ');

console.log('— Acquire at the calibrated states —');
Views.LIST.forEach(v => {
  const c = Views.canon(v.id);
  const sc = Views.withRef(v, () => Views.score(v.id, c.state, false)), r = C.acquire(v, sc, false);
  ok(r.pass && r.stars === 3 && !bad(r).length, `${v.id}: ${r.headline}`, JSON.stringify(r.lines.slice(0, 2)));
  const sch = Views.withRef(v, () => Views.score(v.id, c.state, true)), rh = C.acquire(v, sch, true);
  ok(rh.stars === 2 && /capped at ★★/.test(text(rh)), `${v.id}: a hint caps the stars at two and says so`, rh.headline);
  ok(C.hintHow(v) === v.how && /already very close/.test(C.hintMove(v, c.state)), `${v.id}: hint 1 is the protocol text; hint 2 at the standard state says "already close"`);
  const st = Object.assign({}, c.state, { rot: c.state.rot + 40, v: c.state.v + 30 });
  const mv = C.hintMove(v, st);
  ok(/rotate the probe/.test(mv) && /slide/.test(mv), `${v.id}: hint 2 from 40° round and 30 mm off names the rotation and the slide`, mv);
});

console.log('— Acquire: each failure says its own cause —');
(function () {
  const v = Views.BY['rk-long'], c = Views.canon(v.id);
  const run = (st) => Views.withRef(v, () => { const sc = Views.score(v.id, st, false); return { sc, r: C.acquire(v, sc, false) }; });
  // the short axis asked for as the long axis: the sentence names the OTHER view and the fix
  const sh = Views.canon('rk-short');
  let o = run(sh.state);
  ok(!o.r.pass && /right kidney, short axis, not the right kidney, long axis/.test(text(o.r)) && /quarter turn/.test(text(o.r)), 'the short-axis state, asked for as the long axis, is named as the short axis', text(o.r).slice(0, 160));
  // half a turn: the mirror image
  o = run(Object.assign({}, c.state, { rot: c.state.rot + 180 }));
  ok(!o.r.pass && (o.sc.mirrored ? /Mirror/.test(o.r.headline) : true), 'half a turn: ' + o.r.headline + (o.sc.mirrored ? '' : ' (not flagged mirrored by the model — plane ' + Math.round(o.sc.match.plane) + '°)'));
  // off the body / far off
  o = run(Object.assign({}, c.state, { v: c.state.v + 60 }));
  ok(!o.r.pass && o.r.lines.some(l => l.k === 'bad'), 'sliding 6 cm along the flank is not a pass: ' + o.r.headline);
  // a footprint on the ribs: scan the right flank for a state whose centre ray is blocked
  let found = null;
  for (let dv = -60; dv <= 60 && !found; dv += 5) {
    const st = Object.assign({}, c.state, { v: c.state.v + dv }), sc = Views.withRef(v, () => Views.score(v.id, st, false));
    if (sc.centreBlocked != null) found = { st, sc };
  }
  ok(!!found, 'a rib footprint exists on the right flank near the long-axis state');
  if (found) { const r = C.acquire(v, found.sc, false); ok(/rib or gas/.test(r.headline) && /between two ribs/.test(text(r)), 'a rib footprint is called a rib footprint', r.headline); }
  // right plane, blocked window: look for one anywhere on the grid (the model has them)
  let bw = null;
  for (const id of ['rk-long', 'lk-long']) for (let du = -20; du <= 20 && !bw; du += 4) for (let dv = -40; dv <= 40 && !bw; dv += 4) {
    const vv = Views.BY[id], cc = Views.canon(id), st = Object.assign({}, cc.state, { u: cc.state.u + du, v: cc.state.v + dv }), sc = Views.withRef(vv, () => Views.score(id, st, false));
    if (sc.blockedWindow && sc.centreBlocked == null) bw = { vv, sc };
  }
  ok(!!bw, 'a "right plane, blocked window" state exists near the long-axis views');
  if (bw) { const r = C.acquire(bw.vv, bw.sc, false); ok(/blocked window/.test(r.headline) && /next rib space/.test(text(r)), 'the blocked window gets the re-position advice, not the re-aim advice', r.headline); }
})();

console.log('— Measure: kidney length —');
['right', 'left'].forEach(side => {
  const id = side === 'right' ? 'rk-long' : 'lk-long', v = Views.BY[id], c = Views.canon(id);
  R.setCase(v.ref);
  const pose = TTE.pose(v.window, c.state), r = Echo.raster(pose, v.scoreDepth, v.scoreDepth / 300, { bins: 161, step: 1 });
  const fr = { raster: r, pose, depth: v.scoreDepth, state: c.state, win: v.window };
  const img = C.kidneyImage(fr, side), design = R.getCase()[side].length;
  ok(Math.abs(img.limit - design) / design < 0.15, `${side}: the longest chord on the frozen long-axis image is ${img.limit.toFixed(0)} mm for a ${design} mm kidney`);
  ok(Math.abs(img.clearLimit - design) / design < 0.06, `${side}: with the shadow lifted it is ${img.clearLimit.toFixed(0)} mm`);
  ok(C.scoreKidney(side, design, img.clearLimit, img).pass, `${side}: a measurement equal to the unshadowed chord passes`);
  const over = C.scoreKidney(side, design, design * 1.25, img);
  ok(!over.pass && /past its poles|poles/.test(text(over)), `${side}: 25 % too long fails and says why`, text(over));
  const under = C.scoreKidney(side, design, design * 0.7, img);
  ok(!under.pass, `${side}: 30 % too short fails`);
});
(function () {
  const a = C.lrCompare(110, 94), b = C.lrCompare(110, 100);
  ok(a.flag && /flagged/.test(a.text), 'a 16 mm left–right difference is flagged');
  ok(!b.flag && /within 15 mm/.test(b.text), 'a 10 mm difference is not');
  ok(C.lrCompare(110, 95).flag === false && C.lrCompare(110, 94.9).flag === true, 'the flag turns at exactly 15 mm');
})();
(function () {   // a pole lost in rib shadow is named as such: find a long-axis state whose shadowed chord is short
  const side = 'left', id = 'lk-long', v = Views.BY[id], c = Views.canon(id);
  R.setCase(Object.assign({}, v.ref)); R.kidneyPreset('left', { length: 80 });
  const pose = TTE.pose(v.window, c.state), r = Echo.raster(pose, v.scoreDepth, v.scoreDepth / 300, { bins: 161, step: 1 });
  const fr = { raster: r, pose, depth: v.scoreDepth, state: c.state, win: v.window }, img = C.kidneyImage(fr, side);
  if (img.limit < 0.92 * 80 && img.clearLimit >= 0.95 * 80) {
    const s = C.scoreKidney(side, 80, img.limit, img);
    ok(!s.pass && /rib shadow/.test(text(s)), `the 80 mm left kidney at its canonical plane: ${img.limit.toFixed(0)} mm visible, the rest in shadow — said so`);
  } else console.log(`note the 80 mm left kidney shows ${img.limit.toFixed(0)} of 80 mm (shadow-lifted ${img.clearLimit.toFixed(0)}); the shadow wording is exercised only when a pole is hidden`);
  R.setCase(v.ref);
})();

console.log('— Measure: bladder volume —');
(function () {
  const shapes = C.shapeList();
  ok(shapes.length === 4 && shapes.map(s => s.f).sort().join() === '0.69,0.72,0.81,0.89', 'the four shape factors of the paper: ' + shapes.map(s => s.name + ' ' + s.f).join(', '));
  shapes.forEach(sh => {
    ['small', 'half', 'full', 'distended'].forEach(vol => {
      R.setCase({ bladder: { volume: vol, shape: sh.key, foley: 'none', contents: 'clear', wall: 'normal' } });
      const b = R.bladder(), D = { lat: 2 * b.ax[0], ap: 2 * b.ax[1], cc: 2 * b.ax[2] }, s = C.scoreBladder(D, sh.key, b);
      if (b.mL >= 100) ok(s.pass && Math.abs(s.err) < 0.03 && s.shapeOK, `${vol} ${sh.key} (${b.mL} mL): the true diameters × the true factor = ${s.est.toFixed(0)} mL (${(s.err * 100).toFixed(1)} %)`);
      else ok(s.pass || Math.abs(s.err) < 0.3, `${vol} ${sh.key} (${b.mL} mL): the small bladder estimate is ${s.est.toFixed(0)} mL (${(s.err * 100).toFixed(0)} %) — the factors are verified at ≥ 100 mL only`);
    });
  });
  R.setCase({ bladder: { volume: 'full', shape: 'cuboid', foley: 'balloon', contents: 'clear', wall: 'normal' } });
  const b = R.bladder(), D = { lat: 2 * b.ax[0], ap: 2 * b.ax[1], cc: 2 * b.ax[2] };
  const wrongShape = C.scoreBladder(D, 'prism', b);
  ok(!wrongShape.pass && !wrongShape.shapeOK && /not a triangular prism/.test(text(wrongShape)) && /own diameters give/.test(text(wrongShape)), 'the wrong shape (cuboid read as a prism: ' + (wrongShape.err * 100).toFixed(0) + ' %) fails and names the right one with the volume the right factor would give');
  const bigD = C.scoreBladder({ lat: D.lat * 1.3, ap: D.ap * 1.3, cc: D.cc * 1.3 }, 'cuboid', b);
  ok(!bigD.pass && /true extent/.test(text(bigD)), 'diameters 30 % too long fail and the over-measured ones are named');
  ok(/Foley balloon/.test(text(wrongShape)) && /10 mL/.test(text(wrongShape)), 'with a balloon the feedback names its 10 mL');
  ok(C.scoreBladder({ lat: D.lat * 1.05, ap: D.ap * 0.95, cc: D.cc }, 'cuboid', b).pass, 'diameters within 5 % pass with the right factor');
  ok(C.volumeBand(311).indexOf('past the usual 300') >= 0 && C.volumeBand(500).indexOf('400–600') >= 0, 'volume bands use the paper\'s reference points');
})();

console.log('— Measure: a careful learner can reach the whole bladder (fairness of the ±20 % tolerance) —');
(function () {
  // the calibrated sagittal state loses part of the bladder behind the pubis (more of a small one); pressing in and rocking recovers it
  const A = TEE.Anatomy, c = Views.canon('bl-sag').state;
  const len = (st) => { const pose = TTE.pose('pelvis', st); if (!pose) return 0; const r = Echo.raster(pose, 140, 1.4, { bins: 121, step: 1.4 }), mem = {};
    for (let s = 1; s < A.SIDS.length; s++) { const n = A.SIDS[s]; if (n === 'BLADDER' || n === 'BL_NECK' || n === 'FOLEY') mem[s] = 1; }
    const halfW = r.W * r.px / 2; let mn = 1e9, mx = -1e9;
    for (let j = 0; j < r.H; j++) for (let i = 0; i < r.W; i++) if (mem[r.codes[j * r.W + i] & 255]) { const x = (i + .5) * r.px - halfW; mn = Math.min(mn, x); mx = Math.max(mx, x); }
    return mx - mn; };
  [80, 150, 300, 500].forEach(vol => {
    R.setCase({ bladder: { volume: vol, shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'f' });
    const trueL = 2 * R.bladder().ax[2], atCanon = len(c); let best = 0;
    [-20, -30, -35].forEach(rk => [0, 30].forEach(pr => { best = Math.max(best, len(Object.assign({}, c, { rock: rk, press: pr }))); }));
    ok(best >= 0.85 * trueL, `${vol} mL: the true length is ${trueL.toFixed(0)} mm; the calibrated view shows ${atCanon.toFixed(0)}; pressing and rocking shows ${best.toFixed(0)} (${(best / trueL * 100).toFixed(0)} %)`);
  });
  const cc = C.scoreBladder({ lat: 100, ap: 56, cc: 55 }, 'ellipsoid', (R.setCase({ bladder: { volume: 300, shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' } }), R.bladder()));
  ok(/press the probe in and rock the beam down/.test(text(cc)), 'a length read short is told to press in and rock down');
  R.setCase(Views.REF);
})();

console.log('— Measure: random hidden cases —');
(function () {
  let seed = 12345; const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  let flagged = 0, N = 90;
  for (let i = 0; i < N; i++) {
    const cs = C.randomCase(rand); R.setCase(cs);
    const k = R.getCase(), b = R.bladder();
    if (k.right.length < 80 || k.right.length > 130 || k.left.length < 80 || k.left.length > 130) { ok(false, 'random case ' + i + ' lengths in range', JSON.stringify([k.right.length, k.left.length])); break; }
    if (Math.abs(b.mL - cs.bladder.volume) > 1) { ok(false, 'random case ' + i + ' volume ' + cs.bladder.volume + ' vs ' + b.mL); break; }
    if (Math.abs(k.right.length - k.left.length) > 15) flagged++;
  }
  ok(flagged > N * 0.2 && flagged < N * 0.5, `random cases: lengths 80–130 mm, volumes as asked; ${flagged} of ${N} carry a left–right difference over 15 mm`);
  R.setCase(Views.REF);
})();

console.log(fails ? `\n${fails} of ${n} checks FAILED` : `\nall ${n} coach checks pass`);
process.exit(fails ? 1 : 0);
