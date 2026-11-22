/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// tte-sheet.js — render probe poses to a JSON contact sheet (then tools/sheet.py).
// Usage: node tools/tte-sheet.js out.json [case options] 'ruq:u,v,rot,fan,rock[,depth[,press]]' ...   (explicit states)
//        node tools/tte-sheet.js out.json --canon [case options]      (all calibrated views at their reference case, or the given case)
//        node tools/tte-sheet.js out.json --grades [side=right]       (the long and short axis at none / mild / moderate / severe, then the mimics and extras)
//        node tools/tte-sheet.js out.json --bladder [sex=f]           (transverse and sagittal for the four algorithm states, then the FAST fillings, shapes and contents)
// Case options: side=right|left grade=none|mild|moderate|severe extra=none|cyst|complex|parapelvic|mass|erp|stone|vessels|prominent
//               length=110 cortex=8 echo=normal|increased  volume=empty|small|half|full|distended|<mL> shape=ellipsoid|cuboid|undefined|prism
//               foley=none|balloon contents=clear|clot wall=normal|thick sex=f|m fluid=<mL>
const fs = require('fs');
const TEE = require('./load')();
const { TTE, Echo, Views, Renal } = TEE;

const out = [];
const args = process.argv.slice(3);
const opt = {}; const poses = [];
args.forEach(a => { if (a.indexOf('=') > 0 && a.indexOf(':') < 0) { const [k, v] = a.split('='); opt[k] = v; } else poses.push(a); });
function caseFrom(o, base) {
  const c = JSON.parse(JSON.stringify(base || Views.REF));
  const side = o.side || 'right', k = c[side];
  if (o.grade) k.hydro = o.grade; if (o.extra) k.extra = o.extra; if (o.length) k.length = +o.length; if (o.cortex) k.cortex = +o.cortex; if (o.echo) k.echo = o.echo;
  if (o.volume) c.bladder.volume = isNaN(+o.volume) ? o.volume : +o.volume; if (o.shape) c.bladder.shape = o.shape; if (o.foley) c.bladder.foley = o.foley; if (o.contents) c.bladder.contents = o.contents; if (o.wall) c.bladder.wall = o.wall;
  if (o.sex) c.sex = o.sex; if (o.fluid) c.fluid = +o.fluid;
  return c;
}
function applyCase(c) { Renal.setCase(c); TTE.setPosition('supine'); }
applyCase(caseFrom(opt));

function tile(name, win, st, depth) {
  const p = TTE.pose(win, st);
  if (!p) { console.error('off torso:', name); return; }
  const d = depth || TTE.WINDOWS[win].depth;
  const r = Echo.raster(p, d, 0.62);
  const blocked = TTE.centreBlock(p, d);
  out.push({ name, W: r.W, H: r.H, px: r.px, yTop: r.yTop, R: r.R, half: r.half, D: r.D, img: Buffer.from(Echo.shade(r)).toString('base64'), labels: Echo.labels(r) });
  const ar = Echo.areas(r);
  const top = Object.keys(ar).filter(k => ar[k] > 0.3 && !['SOFT', 'SKIN', 'FAT', 'MUSCLE', 'SHADOW'].includes(k))
    .sort((a, b) => ar[b] - ar[a]).map(k => `${k}:${ar[k].toFixed(1)}`).join(' ');
  console.log(name.padEnd(44), 'centre', blocked ? `BLOCKED@${blocked}mm` : 'clear', 'shadow', (Views.blockedFraction(r) * 100).toFixed(0) + '%', '\n   ', top);
}
function canonTile(v, label, c) {
  const cn = (TEE.CANON || {})[v.id]; if (!cn) { console.error('no canonical for', v.id); return; }
  applyCase(c || v.ref); const s = cn.state;
  tile(`${v.short} ${label || ''} ${s.u.toFixed(0)},${s.v.toFixed(0)} r${s.rot.toFixed(0)} f${s.fan.toFixed(0)} k${s.rock.toFixed(0)}${s.press ? ' p' + s.press.toFixed(0) : ''}`, v.window, s, v.scoreDepth);
}

if (poses[0] === '--canon') {
  Views.LIST.forEach(v => canonTile(v, Object.keys(opt).length ? JSON.stringify(opt) : 'ref', caseFrom(opt, v.ref)));
} else if (poses[0] === '--grades') {
  const side = opt.side || 'right', ids = side === 'right' ? ['rk-long', 'rk-short'] : ['lk-long', 'lk-short'];
  ['none', 'mild', 'moderate', 'severe'].forEach(g => ids.forEach(id => canonTile(Views.BY[id], g, caseFrom(Object.assign({}, opt, { grade: g })))));
  [['erp', 'extra-renal pelvis'], ['parapelvic', 'parapelvic cyst'], ['vessels', 'dilated vessels'], ['prominent', 'prominent pyramids'], ['cyst', 'simple cyst'], ['complex', 'complex cyst'], ['mass', 'mass'], ['stone', 'stone']]
    .forEach(([ex, label]) => canonTile(Views.BY[ids[0]], label, caseFrom(Object.assign({}, opt, { grade: 'none', extra: ex }))));
  canonTile(Views.BY[ids[0]], 'chronic: 80 mm, cortex 5, bright', caseFrom(Object.assign({}, opt, { grade: 'none', length: 80, cortex: 5, echo: 'increased' })));
  canonTile(Views.BY[ids[1]], 'stone', caseFrom(Object.assign({}, opt, { grade: 'none', extra: 'stone' })));
} else if (poses[0] === '--bladder') {
  const T = Views.BY['bl-trans'], Sg = Views.BY['bl-sag'];
  [['small', 'none'], ['small', 'balloon'], ['distended', 'none'], ['distended', 'balloon']].forEach(([vol, foley]) => {
    [T, Sg].forEach(v => canonTile(v, `${vol} ${foley === 'balloon' ? '+balloon' : 'no balloon'}`, caseFrom(Object.assign({}, opt, { volume: vol, foley }))));
  });
  ['empty', 'half', 'full'].forEach(vol => canonTile(T, vol, caseFrom(Object.assign({}, opt, { volume: vol }))));
  canonTile(T, 'empty +balloon', caseFrom(Object.assign({}, opt, { volume: 'empty', foley: 'balloon' })));
  ['cuboid', 'undefined', 'prism'].forEach(sh => [T, Sg].forEach(v => canonTile(v, `full ${sh}`, caseFrom(Object.assign({}, opt, { volume: 'full', shape: sh })))));
  canonTile(T, 'full clot', caseFrom(Object.assign({}, opt, { volume: 'full', contents: 'clot' })));
  canonTile(Sg, 'full thick wall', caseFrom(Object.assign({}, opt, { volume: 'full', wall: 'thick' })));
  canonTile(T, 'full male', caseFrom(Object.assign({}, opt, { volume: 'full', sex: 'm' })));
  canonTile(Sg, 'full male +balloon', caseFrom(Object.assign({}, opt, { volume: 'full', sex: 'm', foley: 'balloon' })));
} else {
  poses.forEach(a => {
    const [win, rest] = a.split(':');
    const n = rest.split(',').map(Number);
    tile(`${win} ${n.slice(0, 5).join('/')}${n[6] ? ' p' + n[6] : ''}`, win, { u: n[0], v: n[1], rot: n[2], fan: n[3], rock: n[4], press: n[6] || 0 }, n[5]);
  });
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
