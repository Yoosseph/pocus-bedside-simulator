/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// verify.js — the health check. Run it after ANY change; it must end with "all views pass".
//   node tools/verify.js [--quick]
// Every quantity the learner's feedback depends on has a test here (handout §8.9): the
// residual lumen under pressure, the artery's indentation, the clot areas, the adequacy
// structures, the mirror, and the resting-pressure warning. Areas are PIXEL-COUNTED from the
// rendered frame, never taken from the design.
const TEE = require('./load')();
const { TTE, Echo, Views, Leg, CANON, V } = TEE;
const quick = process.argv.indexOf('--quick') > 0;

let fails = 0, warns = 0;
const ok = (c, msg) => { console.log((c ? 'ok  ' : 'FAIL') + '  ' + msg); if (!c) fails++; };
const warn = msg => { console.log('warn  ' + msg); warns++; };
const PX = 0.22, OPT = { bins: 181, step: 0.8 };

function shot(v, st, px) {
  const p = TTE.pose(v.window, st); if (!p) return null;
  Leg.fromPose(p);
  const r = Echo.raster(p, v.scoreDepth, px || PX, OPT);
  r.poseOut = p; return r;
}
function atPress(v, mm) {
  const c = CANON[v.id];
  return shot(v, Object.assign({}, c.state, { press: mm }));
}

console.log('— the six points at their calibrated states —');
Views.LIST.forEach(v => {
  const h = Views.health(v.id);
  ok(h.ok, `${v.id} ${v.name.padEnd(28)} ${v.req.map(k => k + ' ' + ((h.seen && h.seen[k]) || 0).toFixed(2)).join('  ')}` +
    (h.ok ? '' : '  missing ' + JSON.stringify(h.missing) + JSON.stringify(h.unwanted)));
});

console.log('\n— the mirror: the right leg is the left leg reflected (SPEC dec. 2) —');
// The vein is CENTRED at every calibrated state, so its own screen position says nothing.
// What must flip is the artery's side: medial-lateral on points 1-4 and 6, and at point 5 the
// relation is not side at all but depth — the popliteal vein lies over its artery on both legs.
function sides(leg) {
  const out = {};
  Views.under(Object.assign({}, Views.REF, { leg }), () => {
    Views.LIST.forEach(v => {
      const r = shot(v, CANON[v.id].state);
      if (!r) { out[v.id] = null; return; }
      const t = Views.target(v), d = V.sub(t.right[0], t.centre);
      out[v.id] = { side: V.dot(d, r.poseOut.L), depth: V.dot(d, r.poseOut.n), ok: Views.structureCheck(v, r).ok };
    });
  });
  return out;
}
const SL = sides('left'), SR = sides('right');
Views.LIST.forEach(v => {
  const l = SL[v.id], r = SR[v.id];
  if (!l || !r) { ok(false, v.id + ': no pose on one leg'); return; }
  ok(l.ok && r.ok, `${v.id} every required structure on both legs`);
  if (v.id === 'p5') {
    ok(l.depth > 2 && r.depth > 2, `p5 the popliteal vein lies OVER its artery on both legs (artery ${l.depth.toFixed(0)} / ${r.depth.toFixed(0)} mm deeper)`);
  } else {
    ok(l.side * r.side < 0 && Math.abs(l.side) > 3,
      `${v.id} the artery is screen-${l.side > 0 ? 'right' : 'left'} on the left leg and screen-${r.side > 0 ? 'right' : 'left'} on the right (${l.side.toFixed(1)} / ${r.side.toFixed(1)} mm) — the mirror is the model, not a flag`);
  }
});

console.log('\n— the pressure ladder, pixel-counted (SPEC §7) —');
const K = Leg.K;
Views.under(Views.REF, () => {
  Views.LIST.forEach(v => {
    const steps = [];
    for (let k = 0; k <= 10; k++) {
      const r = atPress(v, K.PRESS_MM * k / 10);
      const a = Leg.areasOf(r);
      // the artery's OUTER area (lumen + wall) is what decisions 7 and 8 lock
      steps.push({ p: k / 10, vein: a[v.vein].lumen, art: a[v.art].lumen + a[v.art].wall, outer: Views.veinOuter(a, v.vein) });
    }
    const a0 = steps[0].art, v0 = steps[0].vein;
    // 1. a normal vein's lumen reaches zero at the locked collapse pressure
    const atCollapse = steps[Math.round(K.COLLAPSE * 10)].vein;
    ok(atCollapse <= 0.05 * v0, `${v.id} normal ${v.vein}: lumen ${v0.toFixed(2)} cm² at rest -> ${atCollapse.toFixed(3)} at p=${K.COLLAPSE} (within 5 % of zero)`);
    ok(steps[10].outer <= Views.RESIDUAL * steps[0].outer, `${v.id} normal ${v.vein} flattens to ${(100 * steps[10].outer / steps[0].outer).toFixed(0)} % of its resting cross-section at p=1 (under the ${(100 * Views.RESIDUAL).toFixed(0)} % that reads as compressed)`);
    // 2. it is NOT closed appreciably before then
    ok(steps[3].vein > 0.35 * v0, `${v.id} ${v.vein} still ${(100 * steps[3].vein / v0).toFixed(0)} % open at p=0.3 — the collapse is gradual, not a switch`);
    // 3. the artery indents by the locked fraction at p=1 and by the adequate fraction at 0.7
    const i10 = 1 - steps[10].art / a0, i07 = 1 - steps[7].art / a0;
    ok(Math.abs(i10 - K.ART_INDENT) < 0.02, `${v.id} ${v.art} indents ${(100 * i10).toFixed(1)} % at p=1 (locked ${(100 * K.ART_INDENT).toFixed(0)} %)`);
    ok(i07 >= K.ART_INDENT * K.ADEQUATE - 0.015, `${v.id} ${v.art} indents ${(100 * i07).toFixed(1)} % at p=${K.ADEQUATE} — the adequacy threshold of dec. 8`);
    // 4. THE LOCK THAT MATTERS: adequacy is reached only AFTER a normal vein has closed
    const closedBy = steps.findIndex(s => s.vein <= 0.05 * v0) / 10;
    ok(closedBy <= K.ADEQUATE, `${v.id} a normal ${v.vein} is shut by p=${closedBy.toFixed(1)}, at or before the adequate pressure ${K.ADEQUATE} — so an adequate clip can never call a normal vein non-compressible`);
  });
});

console.log('\n— the call rule on real clips, computed from the frames (SPEC §7) —');
const CASES = [
  ['negative', { thrombus: 'none' }, 'p1', 'compressible'],
  ['occlusive clot at p1', { thrombus: 'p1', echogenicity: 'bright' }, 'p1', 'non-compressible'],
  ['non-occlusive at p1', { thrombus: 'p1', echogenicity: 'faint', occlusion: 'non-occlusive' }, 'p1', 'non-compressible'],
  ['invisible acute at p5', { thrombus: 'p5', echogenicity: 'invisible' }, 'p5', 'non-compressible'],
  ['occlusive at p4', { thrombus: 'p4', echogenicity: 'bright' }, 'p4', 'non-compressible'],
  ['long clot at p3', { thrombus: 'long', echogenicity: 'faint' }, 'p3', 'non-compressible']
];
CASES.forEach(([nm, c, id, want]) => {
  Views.under(Object.assign({}, Views.REF, c), () => {
    const v = Views.BY[id];
    const rest = atPress(v, 0), press = atPress(v, K.PRESS_MM);
    const call = Views.callOnClip(v, rest, press);
    ok(call.call === want, `${nm.padEnd(22)} -> ${call.call.padEnd(17)} (want ${want}); artery indented ${(100 * call.indent).toFixed(1)} %, the vein flattens to ${(100 * call.residual).toFixed(0)} % of its resting cross-section, echodensity ${call.echodensity ? call.clotArea.toFixed(2) + ' cm²' : 'none'}`);
  });
});

console.log('\n— the third zone: an isolated mid-femoral clot is invisible at all six points —');
Views.under(Object.assign({}, Views.REF, { thrombus: 'midfem', echogenicity: 'faint', extent: 40 }), () => {
  let clean = 0;
  Views.LIST.forEach(v => {
    const call = Views.callOnClip(v, atPress(v, 0), atPress(v, K.PRESS_MM));
    if (call.call === 'compressible') clean++;
  });
  ok(clean === Views.LIST.length, `all ${clean}/${Views.LIST.length} named points read COMPRESSIBLE — this is the DVT the six points miss`);
  // now sweep the femoral vein down the thigh and find it
  const v = Views.BY.p6, c = CANON.p6, hits = [];
  for (let z = -150; z >= -300; z -= 10) {
    const st = Object.assign({}, c.state, { v: z });
    const rest = shot(v, st), press = shot(v, Object.assign({}, st, { press: K.PRESS_MM }));
    if (!rest || !press) continue;
    if (Views.callOnClip(v, rest, press).call === 'non-compressible') hits.push(z);
  }
  ok(hits.length > 0, `the sweep down the thigh finds it at z ${hits.length ? hits[0] + ' to ' + hits[hits.length - 1] : '(NOWHERE — the third zone would be pointless)'} mm`);
});

console.log('\n— an inadequate clip is INADEQUATE, not positive, even when a clot is visible —');
[['negative', { thrombus: 'none' }], ['occlusive clot', { thrombus: 'p1', echogenicity: 'bright' }]].forEach(([nm, c]) => {
  Views.under(Object.assign({}, Views.REF, c), () => {
    const v = Views.BY.p1;
    const rest = atPress(v, 0), half = atPress(v, K.PRESS_MM * 0.4);
    const call = Views.callOnClip(v, rest, half);
    ok(call.call === 'inadequate', `${nm.padEnd(16)} pressed only to p=0.4 -> ${call.call} (artery indented ${(100 * call.indent).toFixed(1)} %, under the ${(100 * K.ART_INDENT * K.ADEQUATE).toFixed(1)} % needed)`);
  });
});

console.log('\n— the invisible clot really is invisible, and the others really are not —');
['invisible', 'faint', 'bright'].forEach(e => {
  Views.under(Object.assign({}, Views.REF, { thrombus: 'p1', echogenicity: e }), () => {
    const v = Views.BY.p1, r = atPress(v, 0);
    const vis = Leg.clotVisible(r), a = Leg.areasOf(r);
    ok(e === 'invisible' ? vis < 0.01 : vis > 0.1,
      `${e.padEnd(10)} clot: echodensity ${vis.toFixed(2)} cm² (the clot occupies ${a.CLOT.toFixed(2)} cm² either way — compression is the only sign of an acute one)`);
  });
});

console.log('\n— pressure is local: the vein collapses under the probe and not 5 cm away —');
Views.under(Views.REF, () => {
  const v = Views.BY.p1, c = CANON.p1;
  const here = atPress(v, K.PRESS_MM);
  const away = shot(v, Object.assign({}, c.state, { v: c.state.v - 50, press: K.PRESS_MM }));
  // at the far state the probe presses THERE; ask what the vein does back at p1's height
  Leg.setPress(1, c.state.v - 50, 3);
  const s = Leg.sectionAt(Leg.BY.CFV, c.state.v);
  Leg.setPress(0, 0);
  ok(Leg.areasOf(here)[v.vein].lumen < 0.01, 'pressing at the point shuts the vein there');
  ok(s.b > 0.8 * s.b0, `pressing 50 mm away leaves the vein at ${(100 * s.b / s.b0).toFixed(0)} % of its height at the point`);
});

console.log('\n— the mimics render where they belong —');
[['node', 'p2', 'NODE'], ['cyst', 'p5', 'CYST'], ['nerve', 'p1', 'NERVE'], ['sec', 'p1', 'SEC']].forEach(([m, id, sidName]) => {
  Views.under(Object.assign({}, Views.REF, { mimic: m }), () => {
    const v = Views.BY[id], r = atPress(v, 0);
    const area = r.cnt[Leg.S[sidName]] * r.px * r.px / 100;
    ok(area > 0.02, `${m.padEnd(6)} at ${id}: ${area.toFixed(2)} cm² on screen`);
  });
});

console.log('\n— the deep habitus is deeper and dimmer, and the curvilinear option rescues it —');
Views.under(Object.assign({}, Views.REF, { habitus: 'deep' }), () => {
  const v = Views.BY.p1, W = TTE.WINDOWS.groin, keep = W.depth;
  W.depth = 60; v.scoreDepth = 60;
  const r = shot(v, CANON.p1.state);
  const a = Leg.areasOf(r);
  const img = Echo.shade(r, 1);
  let s = 0, n = 0;
  for (let k = 0; k < r.W * r.H; k++) if (r.inS[k] && (r.codes[k] >> 8) !== TEE.Anatomy.MAT.SHADOW) { s += img[k * 4]; n++; }
  ok(a.CFV.lumen > 0.2, `deep habitus: the CFV is still found at 6 cm (${a.CFV.lumen.toFixed(2)} cm²), mean grey ${(s / n).toFixed(0)}`);
  W.depth = keep; v.scoreDepth = keep;
});

if (!quick) {
  console.log('\n— robustness under a hand tremor (±2 mm, ±4°) —');
  Views.under(Views.REF, () => {
    Views.LIST.forEach(v => {
      const c = CANON[v.id]; let pass = 0, tot = 0;
      for (const du of [-2, 0, 2]) for (const dv of [-2, 0, 2]) for (const df of [-4, 0, 4]) {
        tot++;
        const st = Object.assign({}, c.state, { u: c.state.u + du, v: c.state.v + dv, fan: (c.state.fan || 0) + df });
        const r = shot(v, st, 0.3); if (!r) continue;
        if (Views.structureCheck(v, r).ok) pass++;
      }
      if (pass === tot) ok(true, `${v.id} robust ${pass}/${tot}`);
      else if (pass >= tot * 0.7) warn(`${v.id} robust ${pass}/${tot}`);
      else ok(false, `${v.id} robust only ${pass}/${tot}`);
    });
  });
}

console.log('\n— timing —');
Views.under(Views.REF, () => {
  const v = Views.BY.p1, t0 = Date.now();
  for (let i = 0; i < 5; i++) shot(v, CANON.p1.state, 0.35);
  const ti = (Date.now() - t0) / 5;
  const t1 = Date.now();
  for (let i = 0; i < 3; i++) shot(v, CANON.p1.state, 0.2);
  console.log(`raster interactive ${ti.toFixed(1)} ms/frame   settled ${((Date.now() - t1) / 3).toFixed(1)} ms/frame`);
});

// (yoseph-renal: the published-copy check is gone — this scan is not published from here)

console.log(`\n${Views.LIST.length}/${Views.LIST.length} points shown to the learner`);
console.log(fails ? `${fails} FAILURES` : `all views pass${warns ? ' (' + warns + ' warning' + (warns > 1 ? 's' : '') + ')' : ' (0 warnings)'}`);
process.exit(fails ? 1 : 0);
