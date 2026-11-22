/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// aorta.js — where does the abdominal aorta appear relative to the spine, from the flank windows?
// Usage: node tools/aorta.js [win=ruq|luq] [dir=<js folder>]
//
// Yuriy's rule (23 Sep 2026): from the right flank the abdominal aorta is always either just
// anterior to the spine or partly hidden by it — never seen beyond (deeper than) the vertebral
// body. This drives a grid of probe states over a window, renders each, and for every visible
// aorta pixel (DAO) asks: is there vertebral bone (SPINE) in the neighbouring image columns
// (±8 mm across the screen) lying SHALLOWER than this pixel by more than 8 mm? Such a pixel is
// drawn "beyond the spine". A frame fails when more than a quarter of its visible aorta
// (≥ 0.2 cm²) is beyond the spine. It also reports the canonical states of the two kidney views.
const path = require('path');
const load = require('./load');
const arg = k => { const a = process.argv.find(s => s.startsWith(k + '=')); return a ? a.slice(k.length + 1) : null; };
const WIN = arg('win') || 'ruq', DIR = arg('dir');
const T = load(null, DIR ? path.resolve(DIR) : undefined);
const E = T.Echo, TTE = T.TTE, A = T.Anatomy;
const PX = 1.5;
function frame(win, st) {
  const p = TTE.pose(win, st); if (!p) return null;
  const r = E.raster(p, 180, PX, { bins: 121, step: 1.4 });
  const W = r.W, ao = [], sp = [];
  for (let j = 0; j < r.H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i; if (!r.inS[k]) continue;
    const n = A.SIDS[r.codes[k] & 255];
    if (n === 'DAO') ao.push([i, j]); else if (n === 'SPINE') sp.push([i, j]);
  }
  const reach = Math.round(8 / PX), step = Math.round(8 / PX);
  const minSp = new Map();
  sp.forEach(([i, j]) => { if (!minSp.has(i) || minSp.get(i) > j) minSp.set(i, j); });
  let beyond = 0;
  ao.forEach(([i, j]) => {
    let m = Infinity; for (let d = -reach; d <= reach; d++) if (minSp.has(i + d)) m = Math.min(m, minSp.get(i + d));
    if (j - m > step) beyond++;
  });
  const cm2 = ao.length * PX * PX / 100;
  return { cm2, beyond: ao.length ? beyond / ao.length : 0, spine: sp.length * PX * PX / 100 };
}
/* frames: a grid over the whole window, and a finer one around the calibrated views, which is
   where learners spend their time */
function grid(fn) {
  const W = TTE.WINDOWS[WIN];
  for (let u = W.u[0]; u <= W.u[1]; u += 15) for (let v = W.v[0]; v <= W.v[1]; v += 20)
    for (const rot of [-30, 0, 15, 45, 90]) for (const fan of [-30, -15, 0, 15, 30]) for (const rock of [-15, 0, 15]) fn(TTE.clampState(WIN, { u, v, rot, fan, rock, press: 0 }));
  T.Views.LIST.filter(v => v.window === WIN).forEach(v => { const c = T.CANON[v.id].state;
    for (let du = -10; du <= 10; du += 5) for (let dv = -15; dv <= 15; dv += 5) for (const dr of [-10, 0, 10]) for (const df of [-10, -5, 0, 5, 10]) for (const dk of [-10, 0, 10])
      fn(TTE.clampState(WIN, { u: c.u + du, v: c.v + dv, rot: c.rot + dr, fan: c.fan + df, rock: c.rock + dk, press: 0 })); });
}
let n = 0, seen = 0, floating = 0, beyond = 0; const worst = [];
grid(st => {
  const f = frame(WIN, st); if (!f) return; n++;
  if (f.cm2 < 1) return; seen++;
  if (f.spine < 0.3) { floating++; worst.push(['float', f.cm2, st]); }
  else if (f.beyond > 0.25) { beyond++; worst.push(['beyond ' + (100 * f.beyond).toFixed(0) + '%', f.cm2, st]); }
});
worst.sort((a, b) => b[1] - a[1]);
if (process.argv.includes('--beyond')) { const bb = worst.filter(w => w[0] !== 'float'); console.log(JSON.stringify(bb.slice(0, 40).filter((w, i) => i % 8 === 0).map(w => w[2]))); }
console.log(`${WIN}: ${n} frames; aorta ≥ 1 cm² in ${seen}; of those, no spine in the frame ${floating}, aorta beyond the spine ${beyond} → fail ${floating + beyond}`);
worst.slice(0, 6).forEach(w => console.log(`   ${w[0]}  aorta ${w[1].toFixed(1)} cm²  ${JSON.stringify(w[2])}`));
