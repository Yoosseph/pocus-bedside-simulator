/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// trace.js — numeric trace of the abdominal model BEFORE rendering anything (rule 4 of the original app).
// Usage: node tools/trace.js [vol=100] [age=40] [contents=fluid|empty|solid] [pos=supine|rld] [size=moderate]
// Prints: (1) the stomach centre-line, sample by sample, with lumen radii, wall and the materials met
//         on the anteroposterior ray through each sample; (2) the material sequence along a straight
//         posterior ray at the midline, at the antrum's level; (3) the antral cross-section in the
//         sagittal plane x = midline: pixel-counted outer area vs the analytic estimate, and the two
//         outer diameters.
const TEE = require('./load')(['vec', 'anatomy', 'body', 'gastric', 'echo', 'tte', 'cases']);
const { V, Anatomy: A, Body: B, Gastric: Gs } = TEE;
const arg = {}; process.argv.slice(2).forEach(a => { const [k, v] = a.split('='); arg[k] = v; });
const cs = { contents: arg.contents || 'fluid', volume: +(arg.vol || 100), age: +(arg.age || 40), size: arg.size || 'moderate', weight: 70 };
const pos = arg.pos === 'rld' ? 'rld' : 'supine';
Gs.setCase(cs); B.setPosition(pos); TEE.TTE.setPosition(pos);
const t = Gs.targets();
console.log(`case ${cs.contents} ${cs.volume} mL age ${cs.age} · ${pos} · target CSA rld ${t.csaRLD.toFixed(2)} sup ${t.csaSup.toFixed(2)} cm² · grade ${t.grade} · δ ${Gs.delta(pos).toFixed(2)} mm (${(TEE.CASES ? 'table' : 'estimate')})`);

const name = c => (A.SIDS[c & 255] || '?') + '/' + (c >> 8);
function runs(f, t0, t1, step) {          // material transitions along a parametrised ray
  const out = []; let last = null, start = t0;
  for (let s = t0; s <= t1; s += step) { const m = name(f(s)); if (m !== last) { if (last) out.push(`${last}:${start.toFixed(0)}-${s.toFixed(0)}`); last = m; start = s; } }
  out.push(`${last}:${start.toFixed(0)}-`); return out.join(' ');
}

// (1) stomach centre-line
console.log('\n(1) STOMACH CENTRE-LINE  (torso frame; depth = below the skin at that x; ray = anteroposterior through the sample, from 20 mm behind the centre to the skin)');
const sh = pos === 'rld' ? Gs.K.RLD_SHIFT : [0, 0, 0];
const prep = Gs.prepared(pos);
Gs.STOMACH.smp.forEach((s, i) => {
  const c = V.add(s.c, sh), r = prep[i], skin = B.skinY(c[0]);
  const ray = runs(u => A.classify(c[0], c[1] + u, c[2]), -(r.rC + r.w + 20), skin - c[1], 0.5);
  console.log(`${String(i).padStart(2)} ${s.seg.padEnd(7)} c=(${c.map(v => v.toFixed(0)).join(',')}) depth ${(skin - c[1]).toFixed(0).padStart(3)}  rA ${r.rA.toFixed(1).padStart(4)} rC ${r.rC.toFixed(1).padStart(4)} w ${r.w.toFixed(1)}  | ${ray}`);
});

// (2) posterior ray at the midline through the antrum
const X0 = B.P.X0, am = V.add(Gs.L.ANT_MID, sh);
console.log(`\n(2) POSTERIOR RAY at x=${X0}, z=${am[2].toFixed(0)} (antrum axis), depth from the skin:`);
console.log('   ' + runs(d => A.classify(X0, B.skinY(X0) - d, am[2]), 0, 170, 0.5));
console.log(`   same ray 30 mm cranial (z=${(am[2] + 30).toFixed(0)}):`);
console.log('   ' + runs(d => A.classify(X0, B.skinY(X0) - d, am[2] + 30), 0, 170, 0.5));
console.log(`   same ray 30 mm caudal (z=${(am[2] - 30).toFixed(0)}):`);
console.log('   ' + runs(d => A.classify(X0, B.skinY(X0) - d, am[2] - 30), 0, 170, 0.5));

// (3) antral section in the sagittal plane through the midline
function section(x, px) {
  let n = 0, ymin = 1e9, ymax = -1e9, zmin = 1e9, zmax = -1e9;
  const ANT = Gs.S.ANTRUM, ANTW = Gs.S.ANTRUM_W;
  for (let y = am[1] - 60; y <= am[1] + 60; y += px) for (let z = am[2] - 70; z <= am[2] + 70; z += px) {
    const s = A.classify(x, y, z) & 255;
    if (s === ANT || s === ANTW) { n++; if (y < ymin) ymin = y; if (y > ymax) ymax = y; if (z < zmin) zmin = z; if (z > zmax) zmax = z; }
  }
  return { area: n * px * px / 100, ap: ymax - ymin + px, cc: zmax - zmin + px };
}
console.log('\n(3) ANTRAL OUTER SECTION in the plane x = midline (0.25 mm grid):');
[-2, 0, 5, 10, 15, 20, 25, 30].forEach(d => {
  Gs.setDelta(pos, d);
  const s = section(X0, 0.25);
  console.log(`   δ ${String(d).padStart(3)} mm  counted ${s.area.toFixed(2).padStart(6)} cm²  estimate ${Gs.areaEstimate(d).toFixed(2).padStart(6)}  AP ${s.ap.toFixed(1)} CC ${s.cc.toFixed(1)}  π·AP·CC/4 = ${(Math.PI * s.ap * s.cc / 400).toFixed(2)}`);
});
Gs.setCase(cs);
const s0 = section(X0, 0.25);
console.log(`   case as set: δ ${Gs.delta(pos).toFixed(2)} → counted ${s0.area.toFixed(2)} cm² vs target ${(pos === 'rld' ? t.csaRLD : t.csaSup).toFixed(2)}`);
