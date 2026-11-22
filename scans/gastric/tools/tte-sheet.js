/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// tte-sheet.js — render probe poses to a JSON contact sheet (then tools/sheet.py).
// Usage: node tools/tte-sheet.js out.json [pos=supine|rld] [vol=100] [age=40] [contents=fluid|empty|solid] [size=moderate]
//            'epigastric:u,v,rot,fan,rock[,depth[,press]]' ...
//        node tools/tte-sheet.js out.json --canon [pos=..] [vol=..]     (all calibrated views, each in its own position and reference case)
//        node tools/tte-sheet.js out.json --cases                       (the two Acquire views across the case spread)
const fs = require('fs');
const TEE = require('./load')();
const { TTE, Echo, Views, Gastric: Gs } = TEE;

const out = [];
const args = process.argv.slice(3);
const opt = {}; const poses = [];
args.forEach(a => { if (a.indexOf('=') > 0 && a.indexOf(':') < 0) { const [k, v] = a.split('='); opt[k] = v; } else poses.push(a); });
function applyCase(o) {
  const c = {};
  if (o.vol != null) c.volume = +o.vol; if (o.age != null) c.age = +o.age; if (o.contents) c.contents = o.contents; if (o.size) c.size = o.size;
  if (o.bubbles) c.bubbles = o.bubbles === '1';
  Gs.setCase(c);
  if (o.pos) TTE.setPosition(o.pos);
}
applyCase(opt);

function tile(name, win, st, depth) {
  const p = TTE.pose(win, st);
  if (!p) { console.error('off torso:', name); return; }
  const d = depth || TTE.WINDOWS[win].depth;
  const r = Echo.raster(p, d, 0.62);
  const blocked = TTE.centreBlock(p, d);
  out.push({ name, W: r.W, H: r.H, px: r.px, yTop: r.yTop, R: r.R, half: r.half, D: r.D, img: Buffer.from(Echo.shade(r)).toString('base64'), labels: Echo.labels(r) });
  const ar = Echo.areas(r);
  const top = Object.keys(ar).filter(k => ar[k] > 0.4 && !['SOFT', 'SKIN', 'FAT', 'MUSCLE', 'SHADOW'].includes(k))
    .sort((a, b) => ar[b] - ar[a]).map(k => `${k}:${ar[k].toFixed(1)}`).join(' ');
  console.log(name.padEnd(30), 'centre', blocked ? `BLOCKED@${blocked}mm` : 'clear', 'shadow', (Views.blockedFraction(r) * 100).toFixed(0) + '%', '\n   ', top);
}

if (poses[0] === '--canon') {
  Views.LIST.forEach(v => {
    const c = (TEE.CANON || {})[v.id];
    if (!c) { console.error('no canonical for', v.id); return; }
    const s = c.state;
    Views.withRef(v, () => {
      applyCase(opt);                       // command-line case/position override the reference
      if (!opt.pos) TTE.setPosition(v.position);
      tile(`${v.short} ${TTE.position()} ${s.u.toFixed(0)},${s.v.toFixed(0)} r${s.rot.toFixed(0)} f${s.fan.toFixed(0)} k${s.rock.toFixed(0)} p${(s.press || 0).toFixed(0)}`, v.window, s, v.scoreDepth);
    });
  });
} else if (poses[0] === '--cases') {
  const spread = [['empty', 0, 40], ['fluid', 50, 40], ['fluid', 100, 40], ['fluid', 200, 40], ['fluid', 400, 40], ['fluid', 100, 80], ['solid', 0, 40, 'moderate']];
  Views.BASIC.forEach(v => {
    const c = (TEE.CANON || {})[v.id]; if (!c) return;
    spread.forEach(([contents, vol, age, size]) => {
      Gs.setCase({ contents, volume: vol, age, size: size || 'moderate' }); TTE.setPosition(v.position);
      const t = Gs.targets();
      tile(`${v.short} ${contents} ${vol}mL/${age}y → ${(v.position === 'rld' ? t.csaRLD : t.csaSup).toFixed(1)}cm² G${t.grade}`, v.window, c.state, v.scoreDepth);
    });
  });
} else {
  poses.forEach(a => {
    const [win, rest] = a.split(':');
    const n = rest.split(',').map(Number);
    tile(`${win} ${TTE.position()} ${n.slice(0, 5).join('/')}${n[6] ? ' p' + n[6] : ''}`, win, { u: n[0], v: n[1], rot: n[2], fan: n[3], rock: n[4], press: n[6] || 0 }, n[5]);
  });
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
