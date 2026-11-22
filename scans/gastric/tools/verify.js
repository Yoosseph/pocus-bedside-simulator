/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// verify.js — headless checks of the view library, the case model, scoring and speed. Exit code 1 on failure.
// Usage: node tools/verify.js
//
// For every view, at its stored canonical probe state (in its own position and reference case):
//   health   the rendered (shadowed) image really shows every required structure and none of
//            the excluded ones, AND the state scores 3★ against itself — Views.health(), the
//            same rule the app uses to decide whether an advanced view may be named in
//            Explore. A basic view failing this is a FAILURE (it is an Acquire target); an
//            advanced view failing is a WARNING and is hidden from the learner.
//   robust   small hand tremor (±2 mm slide, ±4° rotate/fan/rock) still passes most of the time.
//   nearest  Explore names this view, not another, at its own canonical state.
//   position the same plane in the other patient position must NOT pass (SPEC: Acquire requires the position).
// Then the CASE MODEL (SPEC §2): across the case spread the rendered antral area at the canonical
// plane must match the designed area within 5 %, the two-diameter formula must agree with the
// counted area, the formula must round-trip, and the grade rule must give the documented grades.
// Then the quantities the feedback depends on: shadow fraction and centre-ray blocking are non-zero
// over gas. Ends with "all views pass" only when nothing failed.
const TEE = require('./load')();
const { Views, TTE, Echo, Gastric: Gs, Anatomy: A } = TEE;
let fail = 0, warn = 0;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
function why(h) {
  const bits = h.missing.map(m => m.sid ? `${m.sid} ${m.area.toFixed(2)} of ${m.want} cm²` : m)
    .concat(h.unwanted.map(u => `+${u.sid} ${u.area.toFixed(1)} cm²`));
  if (!h.selfOK && h.self) bits.push('self-score ' + (h.self.pass ? h.self.stars + '★' : 'fails: ' + (h.self.wrongPosition ? 'position ' : '') + 'missing ' + h.self.structures.missing.join(',') + (h.self.structures.unwanted.length ? ' unwanted ' + h.self.structures.unwanted.join(',') : '')));
  return bits.join('; ');
}
function bad(msg) { console.log('FAIL', msg); fail++; }
function ok(cond, msg) { if (cond) console.log('ok  ', msg); else bad(msg); }

console.log('— views —');
Views.LIST.forEach(v => {
  const c = TEE.CANON[v.id];
  if (!c) { bad(v.id.padEnd(12) + ' no canonical state'); return; }
  const h = Views.health(v.id), basic = v.tier !== 'advanced';
  if (!h.ok) {
    if (basic) { bad(v.id.padEnd(12) + ' basic view, reference image not recognisable: ' + why(h)); }
    else { console.log('WARN', v.id.padEnd(12), 'advanced view hidden from Explore:', why(h)); warn++; return; }
  }
  Views.withRef(v, () => {
    let okN = 0, N = 30;
    for (let i = 0; i < N; i++) {
      const st = Object.assign({}, c.state);
      st.u += rnd() * 4; st.v += rnd() * 4; st.rot += rnd() * 8; st.fan += rnd() * 8; st.rock += rnd() * 8;
      if (Views.score(v.id, st).pass) okN++;
    }
    const confused = Views.LIST.filter(w => w.id !== v.id && w.position === v.position && Views.shown(w) && Views.score(w.id, c.state).pass).map(w => w.id);
    const near = Views.nearest(v.window, c.state);
    const line = `${v.id.padEnd(12)} ${basic ? 'basic   ' : 'advanced'} ${v.position.padEnd(6)} robust ${String(okN).padStart(2)}/${N}  shadow ${(h.blocked * 100).toFixed(0).padStart(2)}%  centre ${h.centreBlocked ? 'blocked@' + h.centreBlocked : 'clear'}  nearest=${near.view ? near.view.id : '-'}${confused.length ? '  also passes: ' + confused.join(',') : ''}`;
    if (h.ok && okN < N * 0.6) { warn++; console.log('WARN', line); } else console.log(h.ok ? 'ok  ' : '    ', line);
    if (h.ok && (!near.view || near.view.id !== v.id) && !confused.length) bad(v.id.padEnd(12) + ' nearest-view mismatch');
    if (basic) {   // the same plane in the other position must fail, with the reason reported
      const other = v.position === 'rld' ? 'supine' : 'rld';
      TTE.setPosition(other);
      const s = Views.score(v.id, c.state);
      if (s.pass || !s.wrongPosition) bad(v.id.padEnd(12) + ' passes in the wrong patient position');
      TTE.setPosition(v.position);
    }
  });
});

console.log('— case model —');
const spread = [];
[0, 50, 100, 200, 400].forEach(vol => [20, 40, 60, 80].forEach(age => spread.push({ contents: vol ? 'fluid' : 'empty', volume: vol, age })));
['small', 'moderate', 'large'].forEach(size => spread.push({ contents: 'solid', size, age: 40 }));
let worst = 0, worstCase = '';
function antralSection(pos, px, noBlock) {
  const v = Views.BY[pos === 'rld' ? 'ant-sag-rld' : 'ant-sag-sup'], c = TEE.CANON[v.id];
  TTE.setPosition(pos);
  const p = TTE.pose(v.window, c.state), r = Echo.raster(p, v.scoreDepth, px, { bins: 161, step: 1, noBlock: !!noBlock });
  const ar = Echo.areas(r);
  // outer extents along the screen axes for the two-diameter check
  const mem = {}; [Gs.S.ANTRUM, Gs.S.ANTRUM_W].forEach(s => mem[s] = 1);
  let i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1;
  for (let j = 0; j < r.H; j++) for (let i = 0; i < r.W; i++) if (mem[r.codes[j * r.W + i] & 255]) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  return { area: ar.ANTRUM || 0, w: (i1 - i0 + 1) * px, h: (j1 - j0 + 1) * px };
}
const gradeSeen = {};
spread.forEach(cs => {
  Gs.setCase(Object.assign({ weight: 70 }, cs));
  const t = Gs.targets();
  ['rld', 'supine'].forEach(pos => {
    // solid contents carry an air layer that shadows the posterior wall BY DESIGN, so their geometry is checked with blocking off
    const target = pos === 'rld' ? t.csaRLD : t.csaSup, s = antralSection(pos, 0.47, cs.contents === 'solid');
    const err = Math.abs(s.area - target) / target;
    if (err > worst) { worst = err; worstCase = `${cs.contents} ${cs.volume || cs.size} mL/${cs.age}y ${pos}`; }
    const twoD = Math.PI * s.w * s.h / 400, dErr = Math.abs(twoD - s.area) / s.area;
    if (err > 0.05) bad(`CSA ${cs.contents} ${cs.volume || cs.size}/${cs.age}y ${pos}: rendered ${s.area.toFixed(2)} vs designed ${target.toFixed(2)} cm² (${(err * 100).toFixed(1)}%)`);
    if (dErr > 0.08 && cs.contents !== 'solid') bad(`two-diameter ${cs.contents} ${cs.volume || cs.size}/${cs.age}y ${pos}: π·AP·CC/4 = ${twoD.toFixed(2)} vs counted ${s.area.toFixed(2)} cm² (${(dErr * 100).toFixed(1)}%)`);
  });
  gradeSeen[`${cs.contents}${cs.contents === 'solid' ? cs.size : cs.volume}/${cs.age}`] = t.grade;
  if (t.volume > 0 && !t.floor) {   // the formula must round-trip: a learner measuring the true area recovers the case volume
    const back = Gs.volumeFromCSA(t.csaRLD, cs.age);
    if (Math.abs(back - t.volume) > 0.5) bad(`formula round-trip ${cs.volume} mL/${cs.age}y → ${back.toFixed(1)} mL`);
  }
});
console.log(`ok   rendered antral area within 5 % of the designed area across ${spread.length * 2} case renderings (worst ${(worst * 100).toFixed(1)} % at ${worstCase})`);
// documented grade consequences (SPEC §2)
ok(gradeSeen['empty0/20'] === 0 && gradeSeen['empty0/80'] === 0, 'grade: 0 mL is Grade 0 at every age');
ok(gradeSeen['fluid50/20'] === 1 && gradeSeen['fluid50/80'] === 1, 'grade: 50 mL is Grade 1 at every age');
ok(gradeSeen['fluid100/40'] === 1 && gradeSeen['fluid100/60'] === 2, 'grade: 100 mL is Grade 1 at 40 and Grade 2 at 60');
ok(gradeSeen['fluid200/20'] === 2 && gradeSeen['fluid400/80'] === 2, 'grade: 200 and 400 mL are Grade 2 at every age');
ok(gradeSeen['solidmoderate/40'] === 2, 'grade: solid content counts as full');
Gs.setCase({ contents: 'fluid', volume: 0, age: 20 }); ok(Gs.targets().floor && Gs.targets().csaRLD === Gs.K.FLOOR, 'floor: 0 mL at age 20 renders at the floor, not at a negative area');
Gs.setCase({ contents: 'empty', secretions: 15, age: 40 }); { const t = Gs.targets(); ok(t.grade === 1 && t.floor && t.volume === 15 && Gs.contentFor('rld') === 'secretions' && Gs.contentFor('supine') === 'empty', 'secretions (v0.6): a fasting stomach with 15 mL is Grade 1, at the floor, fluid in RLD only'); }
Gs.setCase({ contents: 'empty', secretions: 0, age: 40 }); ok(Gs.targets().grade === 0 && Gs.contentFor('rld') === 'empty', 'secretions: 0 mL stays Grade 0, dry in both positions');
Gs.setCase({ contents: 'fluid', volume: 100, age: 40 }); ok(Gs.contentFor('supine') === 'secretions' && Gs.contentFor('rld') === 'fluid', 'Grade 1 case: supine shows a sliver of secretions, RLD shows the fluid');
{ // Perlas (v0.6): the antrum at its floor must be clearly larger than the pylorus over the IVC
  Gs.setCase(Views.REF); TTE.setPosition('supine');
  const rs = Echo.raster(TTE.pose('epigastric', TEE.CANON['ant-sag-sup'].state), 150, 0.5, { noBlock: true }), as = Echo.areas(rs);
  const rp = Echo.raster(TTE.pose('epigastric', TEE.CANON['ant-ivc'].state), 150, 0.5, { noBlock: true }), ap = Echo.areas(rp);
  ok(as.ANTRUM >= 1.8 * (ap.PYLORUS || 0), `antrum at the aorta level (${(as.ANTRUM || 0).toFixed(1)} cm²) is well over the pylorus at the IVC level (${(ap.PYLORUS || 0).toFixed(1)} cm²)`);
}
Gs.setCase({ contents: 'fluid', volume: 100, age: 40 }); ok(Math.abs(Gs.targets().csaRLD - 8.507) < 0.01, 'formula: 100 mL at 40 y → 8.51 cm² in RLD');
ok(Math.abs(Gs.csaFromVolume(50, 80) - 8.589) < 0.01 && Math.abs(Gs.csaFromVolume(400, 40) - 29.05) < 0.01, 'formula: 50 mL/80 y → 8.59 cm²; 400 mL/40 y → 29.05 cm²');

console.log('— feedback quantities —');
Gs.setCase(Views.REF); TTE.setPosition('supine');
const over = TTE.pose('epigastric', { u: -12, v: -168, rot: 0, fan: 0, rock: 0, press: 4 });   // over the transverse colon
const rOver = Echo.raster(over, 150, 1.2, { bins: 121, step: 1.4 });
ok(Views.blockedFraction(rOver) > 0.2, `shadow fraction is counted: ${(Views.blockedFraction(rOver) * 100).toFixed(0)} % of the wedge over colon gas`);
const cbOver = TTE.centreBlock(over, 80);
ok(cbOver != null && cbOver < 60, `centre ray blocked at ${cbOver} mm over colon gas`);
const cbCanon = TTE.centreBlock(TTE.pose('epigastric', TEE.CANON['ant-sag-sup'].state), 80);
ok(cbCanon == null, 'centre ray clear to 80 mm at the supine canonical state');
const sOver = Views.score('ant-sag-sup', { u: -12, v: -168, rot: 0, fan: 0, rock: 0, press: 4 });
ok(!sOver.pass, 'a footprint over the colon does not pass the supine antral view');

// a stored pose must render in the position the caller has set, even after the other
// position was rendered in between (Measure renders the supine thumbnail, then measures the
// truth on the frozen RLD pose)
Gs.setCase({ contents: 'fluid', volume: 200, age: 65, weight: 75 }); TTE.setPosition('rld');
const pf = TTE.pose('epigastric', TEE.CANON['ant-sag-rld'].state), a1 = Echo.areas(Echo.raster(pf, 150, 0.6, { noBlock: true })).ANTRUM;
TTE.setPosition('supine'); TTE.pose('epigastric', TEE.CANON['ant-sag-rld'].state); TTE.setPosition('rld');
const a2 = Echo.areas(Echo.raster(pf, 150, 0.6, { noBlock: true })).ANTRUM;
ok(Math.abs(a1 - a2) < 0.05, `a stored RLD pose renders the RLD antrum after the supine plane was rendered (${a1.toFixed(2)} vs ${a2.toFixed(2)} cm²)`);

// speed at the app's interactive and settled resolutions
Gs.setCase(Views.REF); TTE.setPosition('rld');
const p = TTE.pose('epigastric', TEE.CANON['ant-sag-rld'].state);
[[150 / 130, 'interactive', { bins: 91, step: 1.6 }], [150 / 320, 'settled', { bins: 161, step: 1 }]].forEach(([px, name, o]) => {
  let t0 = Date.now(), n = 0;
  while (Date.now() - t0 < 1000) { Echo.raster(p, 150, px, o); n++; }
  console.log(`raster ${name.padEnd(11)} ${(1000 / n).toFixed(1)} ms/frame`);
});
const shown = Views.LIST.filter(Views.shown).length;
console.log(`${shown}/${Views.LIST.length} views shown to the learner (${Views.BASIC.length} basic + ${shown - Views.BASIC.length} advanced)`);

// (yoseph-renal: the published-copy check is gone — this scan is not published from here)
console.log(fail ? `${fail} FAILURES, ${warn} warnings` : `all views pass (${warn} warnings)`);
process.exit(fail ? 1 : 0);
