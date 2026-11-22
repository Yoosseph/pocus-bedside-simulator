/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// trace.js — NUMBERS BEFORE PICTURES. Prints the leg model without rendering it.
//   node tools/trace.js                       the vessel table, the six points, the rays
//   node tools/trace.js part=ladder pt=p1     the pressure ladder at one point
//   node tools/trace.js part=rays             only the rays through each window
//   node tools/trace.js case=...              e.g. case=thrombus:p4,echogenicity:bright
const T = require('./load')();
const Leg = T.Leg, TTE = T.TTE;
const arg = {}; process.argv.slice(2).forEach(a => { const [k, v] = a.split('='); arg[k] = v === undefined ? '1' : v; });
if (arg.case) {
  const o = {}; arg.case.split(',').forEach(kv => { const [k, v] = kv.split(':'); o[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; });
  Leg.setCase(o); console.log('case:', JSON.stringify(Leg.getCase()), '\n');
}
const part = arg.part || 'all';

if (part === 'all' || part === 'points') { Leg.tracePoints(); console.log(); }

if (part === 'all' || part === 'vessels') { Leg.traceVessels(console.log, 20); console.log(); }

if (part === 'all' || part === 'rays') {
  console.log('--- rays from each window centre line, straight in (material/mat at each change) ---');
  const rays = Leg.POINTS.map(pt => [pt.win, pt.z, pt.id]);
  rays.forEach(([w, z, id]) => {
    const W = TTE.WINDOWS[w];
    process.stdout.write((id + ' ' + w).padEnd(14));
    Leg.traceRay(console.log, z, W.phi0);
  });
  console.log();
  console.log('--- the same rays with the vessels under full compression (p = 1) ---');
  rays.forEach(([w, z, id]) => {
    const W = TTE.WINDOWS[w];
    Leg.setPress(1, z);
    process.stdout.write((id + ' ' + w).padEnd(14));
    Leg.traceRay(console.log, z, W.phi0);
    Leg.setPress(0, z);
  });
  console.log();
}

if (part === 'all' || part === 'ladder') {
  (arg.pt ? [arg.pt] : ['p1', 'p5']).forEach(id => { Leg.ladder(console.log, id); console.log(); });
}

if (part === 'all' || part === 'aim') {
  // For each point, scan the window's arc for the footprint whose BEAM passes nearest the
  // vein's centre. The surface normal of an ellipse does not point at its axis, so a window
  // centre line that looks right in x lands several mm off; this measures the aim instead of
  // guessing it, and the answer seeds calibrate.js.
  console.log('--- aim: the u on each window whose centre ray passes nearest the vein ---');
  Leg.POINTS.forEach(pt => {
    const W = TTE.WINDOWS[pt.win];
    const v = Leg.sectionAt(Leg.BY[pt.vein], pt.z), a = Leg.sectionAt(Leg.BY[pt.art], pt.z);
    let best = null;
    for (let u = W.u[0]; u <= W.u[1]; u += 0.5) {
      const p = TTE.pose(pt.win, Object.assign({}, W.home, { u, v: pt.z })); if (!p) continue;
      const s = Leg.toLeg(p.surf), n = [Leg.sgn() * p.n[0], p.n[1]];
      const mi = (tx, ty) => {               // perpendicular miss of the ray from the target
        const ex = tx - s[0], ey = ty - s[1], t = ex * n[0] + ey * n[1];
        return { miss: Math.abs(ex * n[1] - ey * n[0]), depth: t };
      };
      const mv = mi(v.cx, v.cy), ma = mi(a.cx, a.cy);
      const sc = mv.miss + 0.35 * ma.miss;
      if (!best || sc < best.sc) best = { u, sc, mv, ma, s };
    }
    if (!best) { console.log(pt.id, 'no pose on this window'); return; }
    console.log(`${pt.id} ${pt.win.padEnd(10)} u ${best.u.toFixed(1).padStart(6)}   vein miss ${best.mv.miss.toFixed(1)} mm at ${best.mv.depth.toFixed(0)} mm deep` +
      `   artery miss ${best.ma.miss.toFixed(1)} mm at ${best.ma.depth.toFixed(0)} mm deep   skin x ${best.s[0].toFixed(0)} y ${best.s[1].toFixed(0)}` +
      (best.mv.miss > 6 ? '   <-- VEIN NOT REACHABLE FROM THIS WINDOW' : ''));
  });
  console.log();
}

if (part === 'all' || part === 'windows') {
  console.log('--- window centre lines: where the footprint lands and how deep the target is ---');
  Leg.POINTS.forEach(pt => {
    const W = TTE.WINDOWS[pt.win];
    const p = TTE.pose(pt.win, Object.assign({}, W.home, { v: pt.z }));
    if (!p) { console.log(pt.id, 'NO POSE'); return; }
    const lt = Leg.toLeg(p.surf), v = Leg.sectionAt(Leg.BY[pt.vein], pt.z), a = Leg.sectionAt(Leg.BY[pt.art], pt.z);
    const dv = Math.hypot(lt[0] - v.cx, lt[1] - v.cy), da = Math.hypot(lt[0] - a.cx, lt[1] - a.cy);
    console.log(`${pt.id} ${pt.win.padEnd(10)} skin (x ${lt[0].toFixed(0)}, y ${lt[1].toFixed(0)}, z ${lt[2].toFixed(0)})` +
      `  vein ${dv.toFixed(0)} mm deep   artery ${da.toFixed(0)} mm deep   window depth ${W.depth} mm` +
      (Math.max(dv, da) + 6 > W.depth ? '   <-- TOO DEEP FOR THIS WINDOW' : ''));
  });
}
