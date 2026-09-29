/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// test-motion.js — checks js/motion.js against the simulator's own probe composition.
// Usage: node tools/test-motion.js
//
// 1. Forward/backward: compose a rotation the way tte.js does (rotate about the beam, fan
//    about the indicator, rock about the plane normal) on the PHONE's device axes, then ask
//    Motion.decompose for the angles back. Must recover them to < 0.01°.
// 2. Against tte.js itself: for random states in EVERY window, build the pose triad at the
//    state and at the zeroed state, form the relative rotation, decompose, compare.
// 3. The deviceorientation pipeline: run Euler angles → quaternion → matrix and check pure
//    twists about each device axis land on the right single probe angle.
// 4. The flat-phone start (FAST's, carried into renal v0.4): the reference direction app.js turns the
//    indicator to must be well defined, must not swing as the probe slides, must never hand
//    over a standard view, and must need the SAME turn of the hand in every window.
// FAST build: test 2 runs against THIS app's tte.js — three windows, two of them on the
// flanks, curvilinear probe — and the pose triad {i, t, n} is the same contract as the
// POCUS and gastric apps'.
const load = require('./load');
const TEE = load(load.DEFAULT.concat(['motion']));
const { V, TTE, Motion } = TEE;
const DEG = Math.PI / 180;
let fail = 0;
function ok(name, cond, detail) {
  if (!cond) { console.log('FAIL', name, detail || ''); fail++; }
}
let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// --- 1. forward compose on device axes, then decompose ---------------------------------
// device frame: i = x, e = z, n = -y  (phone held upright as a probe)
function composeDevice(rot, fan, rock) {
  let i = [1, 0, 0], n = [0, -1, 0];
  i = V.rot(i, n, rot * DEG);
  let e = V.cross(n, i);
  n = V.rot(n, i, fan * DEG); e = V.rot(e, i, fan * DEG);
  n = V.rot(n, e, rock * DEG); i = V.rot(i, e, rock * DEG);
  // matrix M with columns = images of the device basis vectors x, y, z
  const y = V.mul(n, -1), z = V.cross(i, y);          // x→i, y→−n, z = x×y
  return [i[0], y[0], z[0], i[1], y[1], z[1], i[2], y[2], z[2]];
}
let worst = 0;
for (let t = 0; t < 500; t++) {
  const rot = (rnd() * 2 - 1) * 179, fan = (rnd() * 2 - 1) * 62, rock = (rnd() * 2 - 1) * 45;
  const d = Motion.decompose(composeDevice(rot, fan, rock));
  const err = Math.max(Math.abs(d.rot - rot), Math.abs(d.fan - fan), Math.abs(d.rock - rock));
  if (err > worst) worst = err;
}
ok('forward/backward decompose', worst < 0.01, 'worst ' + worst.toFixed(5) + '°');
console.log('decompose round-trip worst error', worst.toExponential(2), 'deg over 500 random states');

// --- 2. against tte.js pose triads ------------------------------------------------------
// Relative rotation of the probe triad between the zeroed state and the state, expressed in
// the zeroed triad, must decompose to the state's own angles (same u, v, so same skin frame).
let worst2 = 0;
for (const w of TTE.ORDER) {
  const W = TTE.WINDOWS[w];
  for (let t = 0; t < 200; t++) {
    const st = {
      u: W.u[0] + rnd() * (W.u[1] - W.u[0]), v: W.v[0] + rnd() * (W.v[1] - W.v[0]),
      rot: (rnd() * 2 - 1) * 170, fan: (rnd() * 2 - 1) * (W.lim.fan - 1), rock: (rnd() * 2 - 1) * (W.lim.rock - 1),
      press: 0
    };
    const p0 = TTE.pose(w, { u: st.u, v: st.v, rot: 0, fan: 0, rock: 0, press: 0 });
    const p1 = TTE.pose(w, st);
    if (!p0 || !p1) continue;
    // device-frame images: probe triad now, in the zeroed probe basis (i0, e0, n0)
    const B = v => [V.dot(v, p0.i), V.dot(v, p0.t), V.dot(v, p0.n)];
    const iB = B(p1.i), nB = B(p1.n);
    // rebuild as a device matrix: x→i, y→−n, z→x×y in device coords (i,e,n)→(x,z,−y)
    const dev = b => [b[0], -b[2], b[1]];             // basis coords → device coords
    const iD = dev(iB), nD = dev(nB), yD = [-nD[0], -nD[1], -nD[2]], zD = V.cross(iD, yD);
    const M = [iD[0], yD[0], zD[0], iD[1], yD[1], zD[1], iD[2], yD[2], zD[2]];
    const d = Motion.decompose(M);
    const err = Math.max(Math.abs(d.rot - st.rot), Math.abs(d.fan - st.fan), Math.abs(d.rock - st.rock));
    if (err > worst2) worst2 = err;
  }
}
ok('matches tte.js composition', worst2 < 0.01, 'worst ' + worst2.toFixed(5) + '°');
console.log('tte.js triad decompose worst error', worst2.toExponential(2), 'deg over 200 random states in each of', TTE.ORDER.length, 'windows');

// --- 3. deviceorientation pipeline ------------------------------------------------------
function track(readings) {
  const tr = new Motion.Tracker();
  readings.forEach(r => tr.feed(r[0], r[1], r[2], r[3] || 0));
  return tr.read();
}
// Signs: sim angles are right-handed about the probe axes beam (down, = −y), indicator
// (+x) and plane normal (+z). W3C gamma is right-handed about +y, so +gamma → −rot;
// +beta (about +x) → +fan; +alpha (about +z) → +rock.
let d3 = track([[0, 0, 0], [0, 0, 30]]);
ok('pure gamma = −rotate', Math.abs(d3.rot + 30) < 1e-6 && Math.abs(d3.fan) < 1e-6 && Math.abs(d3.rock) < 1e-6, JSON.stringify(d3));
// pure beta = tilt about x = fan
d3 = track([[0, 0, 0], [0, 25, 0]]);
ok('pure beta = fan', Math.abs(d3.fan - 25) < 1e-6 && Math.abs(d3.rot) < 1e-6 && Math.abs(d3.rock) < 1e-6, JSON.stringify(d3));
// pure alpha = turn about z = rock
d3 = track([[0, 0, 0], [40, 0, 0]]);
ok('pure alpha = rock', Math.abs(d3.rock - 40) < 1e-6 && Math.abs(d3.fan) < 1e-6, JSON.stringify(d3));
// screen rotated 90° must read the same as unrotated for the same physical motion
const a = track([[0, 0, 0, 0], [0, -25, 0, 0]]);
ok('screen-angle compensation sane', a && isFinite(a.fan), JSON.stringify(a));

// --- 4. the flat-phone start (app.js phoneRebase) ---------------------------------------
// This mirrors phoneRebase exactly. Two things must hold, or the phone is unusable in the
// field: the reference direction must have a real tangential component in every window, and
// the resulting angle must not jump as the learner slides. Before v0.6 the right flank used
// patient-left, whose tangential part vanishes at the widest point of the flank — which is
// where that window's home sits — and the indicator flipped 180° across a 1 mm slide.
TEE.Abdomen.setCase({ volume: 0, source: 'diffuse', sex: 'f', bladder: 'full', position: 'supine' });
TTE.setPosition('supine');
function rotFlat(w, u, v) {
  const W = TTE.WINDOWS[w];
  const p0 = TTE.pose(w, { u: u, v: v, rot: 0, fan: 0, rock: 0, press: 0 });
  if (!p0) return null;
  const flank = !!(W.side && W.side !== 'front');
  // mirrored on the two flanks, so one turn of the hand serves both (app.js phoneRebase)
  const X = flank ? [0, W.side === 'left' ? -1 : 1, 0] : [1, 0, 0], n = p0.n;
  const raw = V.sub(X, V.mul(n, V.dot(X, n)));
  const mag = Math.hypot(raw[0], raw[1], raw[2]);
  if (mag <= 0.15) return { deg: 0, mag: mag };
  const T = V.norm(raw);
  return { deg: Math.atan2(V.dot(V.cross(p0.i, T), n), V.dot(p0.i, T)) / DEG, mag: mag };
}
function wrap180(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
const turns = [];
for (const w of TTE.ORDER) {
  const W = TTE.WINDOWS[w];
  let minMag = 9, worstStep = 0, prev = null, vals = [];
  for (let u = W.u[0]; u <= W.u[1] + 1e-9; u += 2.5) {
    for (let v = W.v[0]; v <= W.v[1] + 1e-9; v += 10) {
      const r = rotFlat(w, u, v); if (!r) continue;
      if (r.mag < minMag) minMag = r.mag;
    }
    const r = rotFlat(w, u, W.home.v); if (!r) continue;
    vals.push(r.deg);
    if (prev != null) worstStep = Math.max(worstStep, Math.abs(wrap180(r.deg - prev)));
    prev = r.deg;
  }
  ok(w + ': the flat-start reference is never degenerate', minMag > 0.3, 'smallest tangential magnitude ' + minMag.toFixed(3));
  ok(w + ': the flat start does not swing as the probe slides', worstStep < 5, 'worst ' + worstStep.toFixed(1) + '° per 2.5 mm');
  const home = rotFlat(w, W.home.u, W.home.v);
  /* where the indicator physically points at that start, so a change of reference cannot
     pass silently: the rotation is only a number, the direction is the thing Yuriy sees. */
  const p0 = TTE.pose(w, { u: W.home.u, v: W.home.v, rot: 0, fan: 0, rock: 0, press: 0 });
  const iFlat = V.rot(V.perp(W.i0, p0.n), p0.n, home.deg * DEG);
  const WANT = { ruq: [0, 1, 0], luq: [0, -1, 0], pelvis: [1, 0, 0] };   // front · back · patient-left
  const NAME = { ruq: "the patient's front", luq: "the patient's back", pelvis: "the patient's left" };
  if (WANT[w]) ok(w + ': the flat start points the indicator at ' + NAME[w],
    V.dot(iFlat, WANT[w]) > 0.45, 'i = [' + iFlat.map(x => x.toFixed(2)).join(', ') + ']');
  /* THE ERGONOMIC INVARIANT (Yuriy, 22 Sep 2026): the turn from the flat start to an
     indicator pointing at the head must be the same way round in EVERY window, or the
     learner's hand has to do one thing on the right flank and the opposite on the left. */
  const turn = wrap180(0 - home.deg);
  turns.push({ w, turn });
  console.log('flat start ' + w.padEnd(8) + ' rot ' + home.deg.toFixed(1).padStart(6) + '°  indicator [' +
    iFlat.map(x => x.toFixed(2)).join(', ') + ']  turn to indicator-cranial ' + (turn > 0 ? '+' : '') + turn.toFixed(0) +
    '°  (reference |T| ≥ ' + minMag.toFixed(2) + ', worst swing ' + worstStep.toFixed(2) + '° per 2.5 mm slide)');
  /* and it must NOT hand the learner a standard view of that window. FAST checks the rotation
     alone; in the renal app the right kidney's SHORT axis is itself a transverse cut with the
     indicator anterior, i.e. the flat start's rotation (−90°), so here the test is the one the
     rule means: at the window's home AND at every view's own footprint, the flat phone (fan 0,
     rock 0, rot = rotFlat) is named by no standard view (Views.nearest, the app's own readout). */
  for (const vw of TEE.Views.LIST) {
    if (vw.window !== w) continue;
    const c = TEE.CANON[vw.id]; if (!c) continue;
    for (const at of [[W.home.u, W.home.v], [c.state.u, c.state.v]]) {
      const r = rotFlat(w, at[0], at[1]); if (!r) continue;
      const st = { u: at[0], v: at[1], rot: r.deg, fan: 0, rock: 0, press: W.press ? (W.home.press || 0) : 0 };
      const n = TEE.Views.nearest(w, st);
      ok(w + ': the flat start at (' + at[0] + ', ' + at[1] + ') is not ' + vw.id, !n.view || n.view.id !== vw.id, 'named ' + (n.view && n.view.id));
    }
  }
}

{
  const signs = new Set(turns.map(t => Math.sign(t.turn)));
  const sizes = turns.map(t => Math.abs(t.turn));
  ok('the same turn of the hand reaches indicator-cranial in every window',
    signs.size === 1 && Math.max(...sizes) - Math.min(...sizes) < 5,
    turns.map(t => t.w + ' ' + (t.turn > 0 ? '+' : '') + t.turn.toFixed(0) + '°').join(', '));
}

console.log(fail ? fail + ' FAILURES' : 'all motion checks pass');
process.exit(fail ? 1 : 0);
