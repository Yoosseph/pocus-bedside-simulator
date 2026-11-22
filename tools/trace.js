/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// trace.js — numeric trace of the renal-GU model BEFORE rendering anything (rule 4 of the original app).
// Usage: node tools/trace.js [part=kidney|bladder|lines|all] [side=right|left] [grade=none,mild,moderate,severe] [extra=none|cyst|...] [length=110] [cortex=8]
//        [volumes=empty,small,half,full,distended] [shapes=ellipsoid,...] [foley=none,balloon]
// (1) KIDNEY: the frame, every pyramid's height, the collecting system's element count, and the
//     material sequence along the pelvis-to-papilla rays at each grade (cavity, sinus fat left,
//     pyramid, cortex, capsule, fat) and along the long axis and the hilum.
// (2) BLADDER: each preset in each shape, with and without the balloon: the sequence down the
//     suprapubic midline and across the lumen.
// (3) LINES: the FAST axillary-line traces (materials at rib depth, first bone or air).
const TEE = require('./load')();
const { V, Anatomy: A, Body: B, TTE, Renal } = TEE;
const arg = {}; process.argv.slice(2).forEach(a => { const [k, v] = a.split('='); arg[k] = v; });
const part = arg.part || 'all';
const list = (s, d) => (s ? s.split(',') : d);
TTE.setPosition('supine');

if (part === 'kidney' || part === 'all') {
  const sides = list(arg.side, ['right']), grades = list(arg.grade, ['none', 'mild', 'moderate', 'severe']);
  sides.forEach(side => grades.forEach(grade => {
    const c = {}; c[side] = { hydro: grade, extra: arg.extra || 'none', length: +(arg.length || 110), cortex: +(arg.cortex || 8), echo: arg.echo || 'normal' };
    Renal.setCase(c);
    Renal.traceKidney(side, console.log);
  }));
  Renal.setCase({ right: { hydro: 'none', extra: 'none', length: 110, cortex: 8, echo: 'normal' }, left: { hydro: 'none', extra: 'none', length: 110, cortex: 8, echo: 'normal' } });
}
if (part === 'bladder' || part === 'all') {
  const vols = list(arg.volumes, ['empty', 'small', 'full', 'distended']), shapes = list(arg.shapes, ['ellipsoid']), foleys = list(arg.foley, ['none', 'balloon']);
  shapes.forEach(shape => vols.forEach(vol => foleys.forEach(foley => {
    Renal.setCase({ bladder: { volume: vol, shape, foley, contents: arg.contents || 'clear', wall: arg.wall || 'normal' }, sex: arg.sex || 'f' });
    Renal.traceBladder(console.log);
  })));
  Renal.setCase({ bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' } });
}
if (part === 'lines' || part === 'all') {
  const name = c => (A.SIDS[c & 255] || '?');
  function runs(f, t0, t1, step) { const out = []; let last = null, start = t0; for (let s = t0; s <= t1; s += step) { const m = name(f(s)); if (m !== last) { if (last) out.push(`${last}:${start.toFixed(0)}`); last = m; start = s; } } out.push(`${last}:${start.toFixed(0)}-`); return out.join(' '); }
  function line(title, phiDeg, z0, z1) {
    console.log(`\n${title}  (phi ${phiDeg}°; columns: z · material at 12 mm · first bone/air along the normal · sequence to 200 mm)`);
    for (let z = z0; z >= z1; z -= 5) {
      const Sf = B.surfaceAt(phiDeg * V.DEG, z), p = Sf.p, n = Sf.n;
      const at = t => A.classify(p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t);
      let blk = null;
      for (let t = 1.5; t < 200; t += 1) { const m = A.blocking(p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t); if (m) { blk = `${m === A.MAT.AIR ? 'air' : 'bone'}@${t}`; break; } }
      console.log(`${String(z).padStart(5)}  ${name(at(12)).padEnd(9)} ${(blk || 'clear').padEnd(9)} ${runs(at, 0, 200, 1)}`);
    }
  }
  line('RIGHT MID-AXILLARY LINE', -90, -100, -260);
  line('LEFT POSTERIOR AXILLARY LINE', 115, -90, -240);
  line('SUPRAPUBIC MIDLINE (anterior)', 0, -290, -412);
}
