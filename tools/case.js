/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// case.js — build the bladder size ↔ volume tables (js/bladder.js) by COUNTING VOXELS, never by formula.
// Usage: node tools/case.js [px=2] [only=ellipsoid,cuboid,...] [fit=1]
//
// For each shape of SPEC §2 the lumen (no balloon) is built at a ladder of scale factors k of the base
// semi-axes and the voxels the FULL classifier labels as urine are counted on a px-mm grid (the pubis,
// the loops and every other organ carve it exactly as they do in the picture). Renal.bladderScale()
// inverts the table, so a preset of X mL renders X mL. The table also records each rung's three
// diameters, so verify.js can check that counted mL = the paper's factor × D1 × D2 × D3 within 3 %.
// fit=1 searches the squareness n (and the prism's taper) that reproduces each paper factor and prints
// them — they are then written into renal.js K.BLADDER.shapes by hand, never applied silently.
const fs = require('fs'), path = require('path');
const TEE = require('./load')(['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal']);
const { Anatomy: A, Renal, Abdomen: Ab } = TEE;
const arg = {}; process.argv.slice(2).forEach(a => { const [k, v] = a.split('='); arg[k] = v; });
const PX = +(arg.px || 2), only = arg.only ? arg.only.split(',') : null;
const KB = Renal.K.BLADDER;
const LADDER = [0.28, 0.32, 0.36, 0.4, 0.45, 0.5, 0.55, 0.6, 0.66, 0.72, 0.78, 0.85, 0.92, 1.0, 1.08, 1.16, 1.25];

function countLumen(b) {                    // mL of urine inside the built bladder, full classifier
  const r = Math.max(b.ax[0], b.ax[1], b.ax[2]) + 4, c = b.c;
  let n = 0;
  for (let z = Math.max(-412, c[2] - r) + PX / 2; z <= c[2] + r; z += PX) for (let y = c[1] - r + PX / 2; y <= c[1] + r; y += PX) for (let x = c[0] - r + PX / 2; x <= c[0] + r; x += PX) {
    if (Renal.shapeQ(b, x, y, z) > 1.02) continue;
    if (Renal.isUrine(A.classify(x, y, z) & 255)) n++;
  }
  return n * PX * PX * PX / 1000;
}
function shapeAt(shape, k, n, taper) {      // a bladder of this shape at scale k (optionally overriding n / taper)
  const sh = Object.assign({}, KB.shapes[shape]); if (n != null) sh.n = n; if (taper != null) sh.taper = taper;
  const ax = [KB.base[0] * k, KB.base[1] * k, KB.base[2] * k];
  return { c: [Ab.K.BLADDER.renal ? TEE.Body.P.X0 : TEE.Body.P.X0, KB.front - ax[1], KB.floor + ax[2]], ax, n: sh.n, taper: sh.taper || 0, wall: 3, mL: 0, k, shape, f: sh.f, foley: false, br: Math.max(...ax) + 6 };
}
/* the counted lumen for a shape at scale k, with the classifier seeing THIS bladder */
function measure(shape, k, n, taper) {
  const b = shapeAt(shape, k, n, taper);
  Renal.setCase({ bladder: { volume: 'full', shape, foley: 'none', contents: 'clear', wall: 'normal' } });
  const cur = Renal.bladder();                 // patch the live bladder to this rung
  Object.assign(cur, b); cur.neckZ = b.c[2] - b.ax[2] + 10;
  Ab.K.BLADDER.renal = { c: b.c.slice(), r: [b.ax[0], b.ax[2], b.ax[1]], w: 3, mL: 0 }; Ab.setCase({ bladder: 'renal' });
  const mL = countLumen(cur), D = [2 * b.ax[0], 2 * b.ax[1], 2 * b.ax[2]];
  return { mL, D, factor: mL * 1000 / (D[0] * D[1] * D[2]) };
}

const shapes = Object.keys(KB.shapes).filter(s => !only || only.includes(s));
if (arg.fit) {
  // free-space factor (the geometry alone, at a scale where nothing carves the lumen): search n / taper
  shapes.forEach(shape => {
    const sh = KB.shapes[shape], target = sh.f;
    const geomFactor = (n, taper) => { const b = shapeAt(shape, 0.5, n, taper); b.c = [0, 0, 0]; let cnt = 0, tot = 0; const r = Math.max(...b.ax) + 2, p = 1;
      for (let z = -r; z <= r; z += p) for (let y = -r; y <= r; y += p) for (let x = -r; x <= r; x += p) { if (Renal.shapeQ(b, x, y, z) <= 1) cnt++; }
      return cnt * p * p * p / (8 * b.ax[0] * b.ax[1] * b.ax[2]); };
    if (!sh.taper) {
      let lo = 2, hi = 12; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (Renal.shapeVolumeFactor(m) < target) lo = m; else hi = m; }
      console.log(shape.padEnd(10), 'paper factor', target, '→ n', ((lo + hi) / 2).toFixed(2), ' (analytic; counted at n', sh.n, '=', geomFactor(sh.n).toFixed(3) + ')');
    } else {
      let best = null;
      for (let n = 3; n <= 7; n += 0.25) for (let t = 0.3; t <= 0.8; t += 0.05) { const f = geomFactor(n, t); if (!best || Math.abs(f - target) < Math.abs(best.f - target)) best = { n, t, f }; }
      console.log(shape.padEnd(10), 'paper factor', target, '→ n', best.n.toFixed(2), 'taper', best.t.toFixed(2), 'counted', best.f.toFixed(3), ' (current n', sh.n, 'taper', sh.taper, '=', geomFactor(sh.n, sh.taper).toFixed(3) + ')');
    }
  });
  process.exit(0);
}

const tables = {}, factors = {}, t0 = Date.now();
shapes.forEach(shape => {
  const rows = [];
  LADDER.forEach(k => { const m = measure(shape, k); rows.push([k, +m.mL.toFixed(1), m.D.map(d => +d.toFixed(1)), +m.factor.toFixed(3)]); });
  for (let i = 1; i < rows.length; i++) if (rows[i][1] <= rows[i - 1][1]) console.log('!! not monotonic', shape, 'at k', rows[i][0]);
  tables[shape] = rows.map(r => [r[0], r[1]]);
  const big = rows.filter(r => r[1] > 100); factors[shape] = +(big.reduce((s, r) => s + r[3], 0) / big.length).toFixed(3);
  console.log(shape.padEnd(10), rows.map(r => `${r[0]}→${r[1].toFixed(0)}`).join(' '), `\n           factor counted ${factors[shape]} (paper ${KB.shapes[shape].f})  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
});
const outPath = path.join(__dirname, '..', 'js', 'bladder.js');
let prev = {}, prevF = {};
if (fs.existsSync(outPath) && only) { try { const B = require('./load')(['vec', 'bladder']).BLADDER; prev = B.tables || {}; prevF = B.factors || {}; } catch (e) { } }
const out = { generated: new Date().toISOString(), px: PX, base: KB.base, tables: Object.assign({}, prev, tables), factors: Object.assign({}, prevF, factors) };
fs.writeFileSync(outPath, '/* bladder.js — GENERATED by tools/case.js: scale k of the base semi-axes → counted urine volume (mL) per bladder shape,\n   counted at ' + PX + ' mm voxels with the full classifier. Do not edit by hand.   © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */\n(function (G) { (G.TEE || (G.TEE = {})).BLADDER = ' + JSON.stringify(out) + '; if (G.TEE.Renal) G.TEE.Renal.apply(); })(typeof window !== \'undefined\' ? window : globalThis);\n');
console.log('wrote js/bladder.js with', Object.keys(out.tables).length, 'tables');
