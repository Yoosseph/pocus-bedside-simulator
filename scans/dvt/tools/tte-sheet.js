/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// tte-sheet.js — render probe poses to a JSON contact sheet (then tools/sheet.py).
// Usage:
//   node tools/tte-sheet.js out.json --points [case options]      the six points, rest then compressed
//   node tools/tte-sheet.js out.json --cases                      one point per interesting case
//   node tools/tte-sheet.js out.json --ladder [pt=p1]             one point through the pressure ladder
//   node tools/tte-sheet.js out.json 'groin:-2,-15,0,0,0[,depth[,press]]' ...      explicit states
// Case options: leg=left|right thrombus=none|p1..p6|midfem|long extent=<mm>
//               echogenicity=invisible|faint|bright occlusion=occlusive|non-occlusive
//               mimic=none|node|cyst|nerve|valve|sec gsvJunction=true|false habitus=normal|deep
//               probe=linear|curvi  phase=<radians>
const fs = require('fs');
const TEE = require('./load')();
const { TTE, Echo, Leg } = TEE;

const out = [];
const args = process.argv.slice(3);
const opt = {}; const poses = [];
args.forEach(a => { if (a.indexOf('=') > 0 && a.indexOf(':') < 0) { const [k, v] = a.split('='); opt[k] = v; } else poses.push(a); });

function caseFrom(o) {
  const c = {};
  ['leg', 'thrombus', 'echogenicity', 'occlusion', 'mimic', 'habitus'].forEach(k => { if (o[k]) c[k] = o[k]; });
  if (o.extent) c.extent = +o.extent;
  if (o.gsvJunction) c.gsvJunction = o.gsvJunction === 'true' ? true : o.gsvJunction === 'false' ? false : o.gsvJunction;
  return c;
}
Leg.setCase(caseFrom(opt));
if (opt.phase) Leg.setPhase(+opt.phase);
const PROBE = opt.probe === 'curvi' ? Leg.CURVI : null;

/* the measured aim per point (tools/trace.js part=aim); calibrate.js refines these */
const AIM = { p1: -2, p2: -1.5, p3: -1.5, p4: -0.5, p5: -6, p6: -9 };

function tile(name, win, st, depth) {
  const W = TTE.WINDOWS[win], keep = W.probe;
  if (PROBE) W.probe = PROBE;
  const p = TTE.pose(win, st);
  W.probe = keep;
  if (!p) { console.error('no pose', name); return; }
  Leg.fromPose(p);                                     // the pressure the state implies
  const D = depth || W.depth, px = D <= 45 ? 0.22 : 0.28;
  const r = Echo.raster(p, D, px, { bins: 181, step: 0.8 });
  const img = Echo.shade(r, 1);
  const a = Leg.areasOf(r);
  out.push({
    name, W: r.W, H: r.H, px: r.px, D: r.D, R: r.R, yTop: r.yTop,
    img: Buffer.from(img.buffer).toString('base64'),
    labels: Echo.labels(r, 0.06)
  });
  Leg.setPress(0, 0);
  return { r, a };
}

function stateFor(pt, press) {
  const W = TTE.WINDOWS[pt.win];
  return Object.assign({}, W.home, { u: AIM[pt.id], v: pt.z, press: press || 0 });
}

if (poses[0] === '--points' || !poses.length) {
  const c = Leg.getCase();
  Leg.POINTS.forEach(pt => {
    const res = tile(`${pt.id} ${pt.name} — rest`, pt.win, stateFor(pt, 0));
    if (res) console.error(`${pt.id} rest      ${pt.vein} lumen ${res.a[pt.vein].lumen.toFixed(2)} cm²  wall ${res.a[pt.vein].wall.toFixed(2)}  ${pt.art} lumen ${res.a[pt.art].lumen.toFixed(2)}  clot ${res.a.CLOT.toFixed(2)}`);
  });
  Leg.POINTS.forEach(pt => {
    const res = tile(`${pt.id} ${pt.name} — compressed`, pt.win, stateFor(pt, Leg.K.PRESS_MM));
    if (res) console.error(`${pt.id} compressed ${pt.vein} lumen ${res.a[pt.vein].lumen.toFixed(2)} cm²  wall ${res.a[pt.vein].wall.toFixed(2)}  ${pt.art} lumen ${res.a[pt.art].lumen.toFixed(2)}  clot ${res.a.CLOT.toFixed(2)}`);
  });
  console.error('case:', JSON.stringify(c));
} else if (poses[0] === '--ladder') {
  const pt = Leg.PBY[opt.pt || 'p1'];
  for (let k = 0; k <= 5; k++) {
    const mm = Leg.K.PRESS_MM * k / 5;
    tile(`${pt.id} p=${(k / 5).toFixed(1)}`, pt.win, stateFor(pt, mm));
  }
} else if (poses[0] === '--cases') {
  const SET = [
    ['negative', { thrombus: 'none', mimic: 'none' }, 'p1'],
    ['occlusive clot at p4', { thrombus: 'p4', echogenicity: 'bright', occlusion: 'occlusive' }, 'p4'],
    ['non-occlusive at p1', { thrombus: 'p1', echogenicity: 'faint', occlusion: 'non-occlusive' }, 'p1'],
    ['invisible acute at p5', { thrombus: 'p5', echogenicity: 'invisible', occlusion: 'occlusive' }, 'p5'],
    ['lymph node', { thrombus: 'none', mimic: 'node' }, 'p2'],
    ["Baker's cyst", { thrombus: 'none', mimic: 'cyst' }, 'p5'],
    ['femoral nerve', { thrombus: 'none', mimic: 'nerve' }, 'p1'],
    ['echo contrast', { thrombus: 'none', mimic: 'sec' }, 'p1'],
    ['deep habitus', { thrombus: 'none', mimic: 'none', habitus: 'deep' }, 'p1'],
    ['saphenous junction clot', { thrombus: 'none', gsvJunction: 'junction' }, 'p2'],
    ['right leg', { leg: 'right', thrombus: 'none' }, 'p1'],
    ['mid-femoral DVT', { thrombus: 'midfem', echogenicity: 'faint' }, 'p6']
  ];
  SET.forEach(([nm, c, pid]) => {
    Leg.setCase(Object.assign({ leg: 'left', thrombus: 'none', mimic: 'none', habitus: 'normal', gsvJunction: false, echogenicity: 'invisible', occlusion: 'occlusive', extent: 40 }, c));
    const pt = Leg.PBY[pid];
    tile(nm + ' — rest', pt.win, stateFor(pt, 0));
    tile(nm + ' — compressed', pt.win, stateFor(pt, Leg.K.PRESS_MM));
  });
} else {
  poses.forEach(s => {
    const [win, rest] = s.split(':'); const n = rest.split(',').map(Number);
    tile(s, win, { u: n[0], v: n[1], rot: n[2] || 0, fan: n[3] || 0, rock: n[4] || 0, press: n[6] || 0 }, n[5]);
  });
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.error('wrote', process.argv[2], out.length, 'tiles');
