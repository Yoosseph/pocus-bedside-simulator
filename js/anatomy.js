/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* anatomy.js — schematic normal adult heart as implicit 3D solids.

   One fixed body frame, millimetres:  +X = patient's left, +Y = anterior, +Z = cranial.
   Origin = centre of the mitral annulus.

   Chambers are authored in a heart frame (a, l, h):
     a  along the LV long axis, base → apex (anterior-left-inferior)
     l  perpendicular, patient's left-posterior
     h  perpendicular, cranial
   Vessels are authored in body coordinates.

   Every structure is a "part": a cavity solid (blood) and an outer solid (cavity + wall).
   A point is classified by walking parts in priority order (see classify()). Where two
   parts that do not communicate overlap, the higher-priority wall wins, which is what
   produces septa and the walls between adjacent vessels. Valves are thin surfaces
   evaluated first.

   The echo renderer, the scoring engine and the 3D inset all read this one model.
   TTE windows added later reuse it unchanged — only the probe pose generator differs.

   Exposes TEE.Anatomy. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V;

  /* ---------- heart frame ---------- */
  var U = V.norm([0.576, 0.754, -0.314]);            // LV long axis
  var LH = V.norm(V.cross([0, 0, -1], U));           // left-posterior
  var TH = V.cross(LH, U);                           // cranial
  function H(a, l, h) { return [a * U[0] + l * LH[0] + h * TH[0], a * U[1] + l * LH[1] + h * TH[1], a * U[2] + l * LH[2] + h * TH[2]]; }
  function Hd(a, l, h) { return V.norm(H(a, l, h)); }

  /* ---------- solids ---------- */
  function ell(c, e0, e1, r) {                        // ellipsoid; e0,e1 define axes, e2 = e0×e1
    var a0 = V.norm(e0), a1 = V.perp(e1, a0), a2 = V.cross(a0, a1);
    return { t: 'E', c: c, ax: [a0, a1, a2], r: r, br: Math.max(r[0], r[1], r[2]) };
  }
  function ellGrow(E, w) { return ell(E.c, E.ax[0], E.ax[1], [E.r[0] + w, E.r[1] + w, E.r[2] + w]); }
  function tube(pts, rads) {                          // swept tube through points, radius per point
    var segs = [], i, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], d = V.sub(b, a), L2 = V.dot(d, d);
      var mid = V.lerp(a, b, 0.5), rr = Math.max(rads[i], rads[i + 1]);
      segs.push({ a: a, d: d, L2: L2, r0: rads[i], r1: rads[i + 1], m: mid, br: Math.sqrt(L2) / 2 + rr });
    }
    pts.forEach(function (p, k) { for (var j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], p[j] - rads[k]); hi[j] = Math.max(hi[j], p[j] + rads[k]); } });
    var c = V.lerp(lo, hi, 0.5);
    return { t: 'T', pts: pts, rads: rads, segs: segs, c: c, br: V.len(V.sub(hi, lo)) / 2 };
  }
  function tubeGrow(T, w) { return tube(T.pts, T.rads.map(function (r) { return r + w; })); }
  /* smooth a polyline through control points (Catmull-Rom), n samples per span */
  function spline(ctrl, n) {
    var out = [], i, k;
    for (i = 0; i < ctrl.length - 1; i++) {
      var p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
      for (k = 0; k < n; k++) {
        var t = k / n, t2 = t * t, t3 = t2 * t, o = [];
        for (var j = 0; j < 3; j++) {
          o[j] = 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
        }
        out.push(o);
      }
    }
    out.push(ctrl[ctrl.length - 1]);
    return out;
  }

  function insideE(E, x, y, z) {
    var dx = x - E.c[0], dy = y - E.c[1], dz = z - E.c[2], a = E.ax;
    var q0 = (dx * a[0][0] + dy * a[0][1] + dz * a[0][2]) / E.r[0];
    var q1 = (dx * a[1][0] + dy * a[1][1] + dz * a[1][2]) / E.r[1];
    var q2 = (dx * a[2][0] + dy * a[2][1] + dz * a[2][2]) / E.r[2];
    return q0 * q0 + q1 * q1 + q2 * q2 <= 1;
  }
  function insideT(T, x, y, z) {
    var s = T.segs;
    for (var i = 0; i < s.length; i++) {
      var g = s[i], mx = x - g.m[0], my = y - g.m[1], mz = z - g.m[2];
      if (mx * mx + my * my + mz * mz > g.br * g.br) continue;
      var px = x - g.a[0], py = y - g.a[1], pz = z - g.a[2];
      var t = (px * g.d[0] + py * g.d[1] + pz * g.d[2]) / g.L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = px - g.d[0] * t, ey = py - g.d[1] * t, ez = pz - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
      if (ex * ex + ey * ey + ez * ez <= r * r) return true;
    }
    return false;
  }
  function inside(S, x, y, z) { return S.t === 'E' ? insideE(S, x, y, z) : insideT(S, x, y, z); }
  /* distance outside the tube's surface (negative = inside), one pass over the segments — so a
     part's cavity and outer solid are tested together (gastric build: the long abdominal
     aorta and IVC made the two-pass test the most expensive step per pixel) */
  function tubeDist(T, x, y, z) {
    var s = T.segs, best = 1e9;
    for (var i = 0; i < s.length; i++) {
      var g = s[i], mx = x - g.m[0], my = y - g.m[1], mz = z - g.m[2];
      if (mx * mx + my * my + mz * mz > g.br * g.br) continue;
      var px = x - g.a[0], py = y - g.a[1], pz = z - g.a[2];
      var t = (px * g.d[0] + py * g.d[1] + pz * g.d[2]) / g.L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = px - g.d[0] * t, ey = py - g.d[1] * t, ez = pz - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
      var d = Math.sqrt(ex * ex + ey * ey + ez * ez) - r;
      if (d < best) best = d;
    }
    return best;
  }

  /* ---------- landmarks ---------- */
  var M = [0, 0, 0];
  var APEX = H(82, 0, 0);
  var MV_RIDGE = Hd(0, 0.5, 0.866);                           // intercommissural line
  var A0 = H(-3, -12, 19);                                    // aortic valve centre
  var AR = Hd(-0.196, -0.63, 0.75);                           // aortic root axis (into aorta)
  var TVC = H(6, -46, -2);                                    // tricuspid valve centre
  var PVC = H(11, -2, 43);                                    // pulmonic valve centre
  var LA_C = H(-26, -2, 14), RA_C = H(-8, -26, -2);
  var SVC_J = H(-11, -28, 15), SVC_U = V.add(SVC_J, [-4, -5, 40]), SVC_T = V.add(SVC_J, [-6, -8, 80]);
  var IVC_J = H(-8, -27, -19), IVC_D = V.add(IVC_J, [0, -14, -30]), IVC_T = V.add(IVC_J, [2, -30, -70]);
  var PA_DIR = V.norm([0.3, -0.55, 0.78]);
  var PA_BIF = V.add(PVC, V.mul(PA_DIR, 34));

  /* ---------- parts (priority order: first = highest) ---------- */
  var parts = [];
  function part(o) { o.i = parts.length; parts.push(o); return o; }

  // Coronary sinus: runs in the posterior AV groove to its ostium in the RA floor, beside
  // the IVC. High priority so it is not swallowed by the LA/LV walls it sits between.
  var CS_OST = V.lerp(TVC, IVC_J, 0.38);
  part({ sid: 'CS', cav: tube([H(4, 24, -4), H(1, 14, -14), H(-1, 2, -18), CS_OST], [4, 4.2, 4.2, 4.5]), w: 1.3, conn: ['RA'] });

  // Aorta: root → ascending → arch → descending
  /* The descending aorta continues into the abdomen (gastric build): below the diaphragm it
     runs forward onto the lumbar bodies (see Body.spineFront) and ends at the bifurcation.
     renal v0.4 (Yuriy, 23 Sep 2026: from the right flank the aorta is always just anterior to the
     spine or partly hidden by it): below the crura it lies LEFT of the midline (x0 = −12, so +6
     is 18 mm left) on the left ANTEROLATERAL face of the rounded lumbar body (x +8 is 20 mm left of it), its centre at the
     level of the body's anterior apex — was midline, wholly in front of a flat-fronted body,
     where a plane from the right flank could cut it with no vertebra in sight. */
  var aoCtrl = [V.add(A0, V.mul(AR, -6)), A0, V.add(A0, V.mul(AR, 10)), V.add(A0, V.mul(AR, 23)),
    [-27, 28, 62], [-22, 20, 86], [-8, 0, 99], [5, -25, 101], [7, -45, 88], [-1, -56, 64],
    [-7, -58, 20], [-6, -57, -40], [-4, -46, -95], [2, -40, -130], [8, -41, -165], [8, -41, -215]];
  var aoRad = [9.5, 11.5, 15.5, 12.8, 14, 13.5, 13, 12.5, 12, 11.5, 11, 11, 11, 10.5, 10, 9.5];
  var aoPts = spline(aoCtrl, 6), aoR = [];
  (function () { // radius per sample by nearest control index interpolation
    var n = 6;
    for (var i = 0; i < aoPts.length; i++) { var k = Math.min(aoCtrl.length - 1, Math.floor(i / n)), f = (i % n) / n; aoR.push(k >= aoCtrl.length - 1 ? aoRad[k] : aoRad[k] + (aoRad[k + 1] - aoRad[k]) * f); }
  })();
  // split into labelled segments sharing endpoints
  function sub(pts, r, i0, i1) { return tube(pts.slice(i0, i1 + 1), r.slice(i0, i1 + 1)); }
  var AO_ROOT = sub(aoPts, aoR, 0, 18), AO_ASC = sub(aoPts, aoR, 18, 30), AO_ARCH = sub(aoPts, aoR, 30, 54), AO_DESC = sub(aoPts, aoR, 54, aoPts.length - 1);
  part({ sid: 'AOROOT', cav: AO_ROOT, w: 2.2, conn: ['LVOT', 'AOASC'] });
  part({ sid: 'AOASC', cav: AO_ASC, w: 2.2, conn: ['AOROOT', 'ARCH'] });
  part({ sid: 'ARCH', cav: AO_ARCH, w: 2.2, conn: ['AOASC', 'DAO'] });
  part({ sid: 'DAO', cav: AO_DESC, w: 2.4, conn: ['ARCH'] });

  // Pulmonary artery
  var rvotBase = H(20, -24, 18);
  part({ sid: 'MPA', cav: tube([V.add(PVC, V.mul(PA_DIR, -4)), PVC, V.add(PVC, V.mul(PA_DIR, 18)), PA_BIF], [10.5, 11, 12.5, 12]), w: 2, conn: ['RVOT', 'RPA', 'LPA'] });
  part({ sid: 'RPA', cav: tube(spline([PA_BIF, [-4, -12, 64], [-28, -17, 61], [-52, -16, 57]], 4), [9, 8.5, 8, 7.5, 7.5, 7.5, 7.5, 7, 7, 7, 7, 7, 7]), w: 1.8, conn: ['MPA'] });
  part({ sid: 'LPA', cav: tube(spline([PA_BIF, [38, -12, 62], [52, -28, 52]], 4), [9, 8.5, 8, 8, 7.5, 7.5, 7, 7, 7]), w: 1.8, conn: ['MPA'] });

  // Venae cavae
  // The IVC continues down the abdomen to the right of the aorta (gastric build).
  part({ sid: 'IVC', cav: tube([V.add(IVC_J, [0, 0, 4]), IVC_J, IVC_D, IVC_T, [-36, -20, -120], [-38, -18, -165], [-38, -18, -215]], [9.5, 10, 10, 9.5, 9.5, 9, 9]), w: 1.6, conn: ['RA'] });

  // Pulmonary veins and LAA
  function vein(sid, a, l, h, d, len) {
    var dir = V.norm(d), o = V.add(H(a, l, h), V.mul(dir, 11)), e = V.add(o, V.mul(dir, len));
    return part({ sid: sid, cav: tube([o, V.add(o, V.mul(dir, len * 0.5)), e], [7, 6.5, 6]), w: 1.4, conn: ['LA'] });
  }
  vein('LUPV', -30, 19, 16, V.add(V.mul(U, -0.3), V.add(V.mul(LH, 0.8), V.mul(TH, 0.5))), 32);
  vein('LLPV', -32, 20, -6, V.add(V.mul(U, -0.35), V.add(V.mul(LH, 0.85), V.mul(TH, -0.3))), 30);
  vein('RUPV', -34, -12, 16, V.add(V.mul(U, -0.7), V.add(V.mul(LH, -0.55), V.mul(TH, 0.35))), 32);
  vein('RLPV', -36, -10, -6, V.add(V.mul(U, -0.75), V.add(V.mul(LH, -0.5), V.mul(TH, -0.3))), 30);
  var LAA_D = Hd(0.8, 0.12, 0.6), LAA_O = V.add(H(-12, 6, 20), V.mul(LAA_D, 10));

  // Right ventricle: ONE swept crescent from the tricuspid annulus, round the anterior
  // aspect of the aortic root, to the pulmonic valve. Sliced into RV and RVOT for labelling
  // only; they share points, so there is no seam and no corner between them.
  /* RV cavity: a VOLUME, not a swept tube. A tube has a circular section, so any plane that
     does not run along it renders a circle — which is why the five-chamber view showed two
     round lumps. An ellipsoid elongated along the LV axis is cut as a long tapering shape in
     every apical plane. The septal side is carved away by the LV-epicardium rule, and because
     that epicardium narrows toward the apex, the RV is trimmed into a triangle automatically. */
  var RV_CAV = ell(H(28, -33, 6), U, LH, [46, 31, 29]);

  // Outflow tracts
  part({ sid: 'LVOT', cav: tube([H(15, -8, 10), H(7, -10, 14), V.add(A0, V.mul(AR, -5))], [9, 10, 10]), w: 2.5, conn: ['LV', 'AOROOT'] });
  part({ sid: 'RVOT', cav: tube(spline([H(18, -28, 10), H(16, -24, 20), H(14, -17, 30), V.add(PVC, V.mul(PA_DIR, -4))], 5), 
    [30, 28, 26, 24, 22, 20.5, 19, 18, 17, 16, 15, 14.4, 13.8, 13.2, 12.6, 12]), w: 4.5, conn: ['RV', 'MPA'] });

  // Atrioventricular funnels (atrium → annulus)
  part({ sid: 'LAFUN', cav: tube([LA_C, H(-2, 1, 0)], [16, 14]), w: 2.5, conn: ['LA', 'LV'], clip: { p: [0, 0, 0], n: V.mul(U, -1) } });
  part({ sid: 'RAFUN', cav: tube([RA_C, TVC], [15, 14]), w: 2.5, conn: ['RA', 'RV'], clip: { p: TVC, n: V.mul(U, -1) } });

  // Ventricles
  var LV_CAV = ell(H(30, 0, 0), U, LH, [52, 24, 24]);
  var LV_EPI = ell(H(30, 0, 0), U, LH, [61, 33, 33]);
  part({ sid: 'LV', cav: LV_CAV, out: LV_EPI, conn: ['LAFUN', 'LVOT'], clip: { p: [0, 0, 0], n: U }, wallSid: 'LVMYO' });
  part({ sid: 'RV', cav: RV_CAV, out: ellGrow(RV_CAV, 4.5), conn: ['RAFUN', 'RVOT'], clip: { p: TVC, n: U }, wallSid: 'RVMYO' });

  // Atria
  var LA_CAV = ell(LA_C, U, LH, [17, 22, 22]);
  part({ sid: 'LA', cav: LA_CAV, w: 2.5, conn: ['LAFUN', 'LAA', 'LUPV', 'LLPV', 'RUPV', 'RLPV'] });
  var RA_CAV = ell(RA_C, U, LH, [14, 15, 19]);
  part({ sid: 'RA', cav: RA_CAV, w: 2.5, conn: ['RAFUN', 'SVC', 'IVC'] });

  // finalise: outer solids, connection masks, bounding spheres
  var bySid = {};
  parts.forEach(function (p) { bySid[p.sid] = p; });
  parts.forEach(function (p) {
    if (!p.out) { p.out = p.cav.t === 'E' ? ellGrow(p.cav, p.w) : tubeGrow(p.cav, p.w); if (p.cav.t === 'T') p.tubeW = p.w; }
    p.connMask = 0;
    p.conn.forEach(function (s) { if (bySid[s]) p.connMask |= (1 << bySid[s].i); });
    p.connMask |= (1 << p.i);
    p.c = p.out.c; p.br = p.out.br;
  });

  /* papillary muscles (inside LV cavity) */
  var paps = [
    { sid: 'PAPAL', e: ell(H(52, 11, 11), U, LH, [13, 6.5, 6.5]) },   // anterolateral
    { sid: 'PAPPM', e: ell(H(50, -6, -14), U, LH, [13, 6.5, 6.5]) }   // posteromedial
  ];

  /* ---------- valves ---------- */
  function av(sid, c, ax, R, cuspRef) {                          // semilunar, closed
    var a = V.norm(ax), e1 = V.perp(cuspRef, a), e2 = V.cross(a, e1);
    return { sid: sid, kind: 'semi', c: c, a: a, e1: e1, e2: e2, R: R, br: R + 8 };
  }
  function avv(sid, c, n, ridge, Rv, Rw, dome) {                 // atrioventricular, closed, tented
    var a = V.norm(n), e1 = V.perp(ridge, a), e2 = V.cross(a, e1);
    return { sid: sid, kind: 'av', c: c, a: a, e1: e1, e2: e2, Rv: Rv, Rw: Rw, dome: dome, br: Math.max(Rv, Rw) + 8 };
  }
  var valves = [
    avv('MV', [0, 0, 0], U, MV_RIDGE, 17, 13, 9),
    avv('TV', TVC, Hd(1, 0.15, -0.1), Hd(0, 0.2, 1), 14, 12, 5),
    av('AV', A0, AR, 11.5, Hd(0.8, -0.4, 0)),       // RCC toward the RVOT
    av('PV', PVC, PA_DIR, 11, V.mul(U, -1))
  ];

  /* ---------- classification ---------- */
  /* Right-sided cavities are held out of the LV to guarantee the septum bows into the RV.
     The RV BODY is held out of the whole epicardium. The OUTFLOW TRACT is held only out of a
     6 mm collar around the LV cavity: my epicardial ellipsoid is a crude fat solid that
     over-reaches into the basal region the infundibulum occupies, and applying the full rule
     there deleted the proximal RVOT and relabelled it septum — which rendered as a fixed
     obstruction between RV and RVOT. The collar still guarantees a real septum between the
     outflow tract and the LV cavity. */
  var RIGHT_SIDED = { RV: 1, RA: 1, RAFUN: 1, MPA: 1 };
  var RIGHT_OUTFLOW = { RVOT: 1 };
  var MAT = { BG: 0, BLOOD: 1, MYO: 2, WALL: 3, VALVE: 4, PERI: 5, PAP: 6, LIVER: 7 };
  var LV_COLLAR = ellGrow(LV_CAV, 6);
  parts.forEach(function (p) { p.rs = !!RIGHT_SIDED[p.sid]; p.ro = !!RIGHT_OUTFLOW[p.sid]; });
  var LIVER = ell([-55, 15, -115], [1, 0, 0], [0, 1, 0], [85, 70, 55]);
  var PERI_LV = ellGrow(LV_EPI, 3.5), PERI_RV = ellGrow(parts[bySid.RV.i].out, 1.5);

  function valveHit(v, x, y, z) {
    var dx = x - v.c[0], dy = y - v.c[1], dz = z - v.c[2];
    var ax = dx * v.a[0] + dy * v.a[1] + dz * v.a[2];
    if (ax < -4 || ax > 9) return false;
    var p = dx * v.e1[0] + dy * v.e1[1] + dz * v.e1[2], q = dx * v.e2[0] + dy * v.e2[1] + dz * v.e2[2];
    if (v.kind === 'av') {
      var rr = (p / v.Rv) * (p / v.Rv) + (q / v.Rw) * (q / v.Rw);
      if (rr > 1.12) return false;
      if (rr > 0.86 && ax > -2.5 && ax < 2.5) return true;       // annulus
      if (rr > 1) return false;
      var s = v.dome * (1 - Math.abs(q) / v.Rw * 1.0);            // tent, ridge along e1
      return Math.abs(ax - s * Math.sqrt(Math.max(0, 1 - (p / v.Rv) * (p / v.Rv)))) < 1.3;
    }
    var r = Math.sqrt(p * p + q * q), f = r / v.R;
    if (f > 1.08) return false;
    if (f > 0.94 && ax > -4 && ax < 3) return true;               // annulus / sinus attachment
    if (f > 1) return false;
    var surf = 2 - 6 * f * f;
    if (Math.abs(ax - surf) < 1.0) return true;                   // cusp bellies
    if (ax >= -2.2 && ax <= 2.2) {                                // coaptation lines (Y)
      var ang = Math.atan2(q, p), k;
      for (k = 0; k < 3; k++) {
        var th = Math.PI / 3 + k * 2 * Math.PI / 3, dist = Math.abs(-Math.sin(th) * p + Math.cos(th) * q);
        if (dist < 1.1 && (Math.cos(th) * p + Math.sin(th) * q) > 0) return true;
      }
    }
    return false;
  }

  /* classify(x,y,z, active?) → code = mat*256 + sid index (sid index from SIDS)
     `active` (optional) is an array of part/valve indices pre-culled for the current plane. */
  var SIDS = [], SIDX = {};
  function sidIndex(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
  sidIndex('BG');
  parts.forEach(function (p) { p.sidI = sidIndex(p.sid); p.wallI = sidIndex(p.wallSid || 'WALL'); });
  sidIndex('IVS'); paps.forEach(function (p) { p.sidI = sidIndex(p.sid); });
  valves.forEach(function (v) { v.sidI = sidIndex(v.sid); });
  sidIndex('PERI'); sidIndex('LIVER');
  var IVS_I = SIDX.IVS, RV_OUT = parts[bySid.RV.i].out;

  function near(o, x, y, z) { var dx = x - o.c[0], dy = y - o.c[1], dz = z - o.c[2]; return dx * dx + dy * dy + dz * dz <= o.br * o.br; }
  function clipOK(p, x, y, z) { var c = p.clip; return !c || ((x - c.p[0]) * c.n[0] + (y - c.p[1]) * c.n[1] + (z - c.p[2]) * c.n[2]) >= 0; }

  function classify(x, y, z, act) {
    var i, n, v, p;
    if (FG_FN) { var fg = FG_FN(x, y, z); if (fg) return fg; }   // rib and sternum lie OVER the heart
    var vl = act ? act.valves : valves;
    for (i = 0; i < vl.length; i++) { v = vl[i]; if (near(v, x, y, z) && valveHit(v, x, y, z)) return MAT.VALVE * 256 + v.sidI; }
    var pl = act ? act.parts : parts, shell = 0, firstShell = -1;
    for (i = 0, n = pl.length; i < n; i++) {
      p = pl[i];
      /* GROUND TRUTH: in a normal heart the LV pressure exceeds the RV's at all times, so the
         septum bows INTO the RV along its whole length. Enforced geometrically — no right-sided
         cavity may enter the LV epicardium. The septum is then always a piece of the LV's own
         concentric wall and can only ever curve away from the LV cavity. Without this the RVOT,
         which is drawn before the LV, punched a bite out of the LV cavity in short axis. */
      if (!near(p, x, y, z) || !clipOK(p, x, y, z)) continue;         // cheap tests first (gastric build)
      if (p.rs && insideE(LV_EPI, x, y, z)) continue;
      if (p.ro && insideE(LV_COLLAR, x, y, z)) continue;
      var inCav;
      if (p.cav.t === 'T' && p.tubeW != null) { var td = tubeDist(p.cav, x, y, z); if (td > p.tubeW) continue; inCav = td <= 0; }
      else { if (!inside(p.out, x, y, z)) continue; inCav = inside(p.cav, x, y, z); }
      if (inCav) {
        if ((shell & ~p.connMask) === 0) {
          if (p.sid === 'LV') { for (var k = 0; k < paps.length; k++) if (insideE(paps[k].e, x, y, z)) return MAT.PAP * 256 + paps[k].sidI; }
          return MAT.BLOOD * 256 + p.sidI;
        }
        break;
      }
      shell |= (1 << p.i);
      if (firstShell < 0) firstShell = i;
    }
    if (firstShell >= 0 || i < n) {
      var owner = pl[firstShell >= 0 ? firstShell : i];
      if (owner.sid === 'LV') return MAT.MYO * 256 + (inside(RV_OUT, x, y, z) ? IVS_I : owner.wallI);
      if (owner.sid === 'RV') return MAT.MYO * 256 + owner.wallI;
      return MAT.WALL * 256 + owner.wallI;
    }
    if (insideE(PERI_LV, x, y, z) && ((x) * U[0] + y * U[1] + z * U[2]) > -2) return MAT.PERI * 256 + SIDX.PERI;
    if (inside(PERI_RV, x, y, z) && clipOK(parts[bySid.RV.i], x, y, z)) return MAT.PERI * 256 + SIDX.PERI;
    if (BG_FN) return BG_FN(x, y, z, true);                    // true: bone was already tested above
    if (insideE(LIVER, x, y, z)) return MAT.LIVER * 256 + SIDX.LIVER;
    return 0;
  }

  /* Everything outside the heart is delegated: body.js registers the torso, chest wall,
     ribs, lungs, diaphragm and liver here. With nothing registered the model is the bare
     TEE heart plus the crude liver ellipsoid, exactly as before. */
  var BG_FN = null, FG_FN = null;
  function setBackground(fn) { BG_FN = fn; }
  function setForeground(fn) { FG_FN = fn; }

  /* blocking(x,y,z): MAT.BONE, MAT.AIR or 0 — the only question the shadow pre-pass asks.
     Bone is foreground; gas lives in the background (lung, stomach, bowel). The heart parts
     contain neither, but a point inside the heart must not fall through to the lung test, so
     inside the heart's bounding sphere the full classify() is used. */
  var HEART_ZMIN = -72;                       // nothing of the heart lies below this (the vessels that do hold no gas)
  function blocking(x, y, z) {
    if (FG_FN) { var fg = FG_FN(x, y, z); if (fg) return fg >> 8; }
    var m = z > HEART_ZMIN ? classify(x, y, z) >> 8 : (BG_FN ? BG_FN(x, y, z, true) >> 8 : 0);
    return m === MAT.AIR || m === MAT.BONE ? m : 0;
  }

  /* cull parts/valves whose bounding sphere misses a plane (point o, unit normal nrm) */
  function cull(o, nrm, pad) {
    pad = pad || 0;
    function hit(s) { return Math.abs((s.c[0] - o[0]) * nrm[0] + (s.c[1] - o[1]) * nrm[1] + (s.c[2] - o[2]) * nrm[2]) <= s.br + pad; }
    return { parts: parts.filter(hit), valves: valves.filter(hit) };
  }

  var NAMES = {
    AOROOT: 'Ao root', AOASC: 'Asc Ao', ARCH: 'Arch', DAO: 'Desc Ao', MPA: 'MPA', RPA: 'RPA', LPA: 'LPA',
    SVC: 'SVC', IVC: 'IVC', CS: 'Coronary sinus', LUPV: 'LUPV', LLPV: 'LLPV', RUPV: 'RUPV', RLPV: 'RLPV', LAA: 'LAA',
    LVOT: 'LVOT', RVOT: 'RVOT', LAFUN: 'LA', RAFUN: 'RA', LV: 'LV', RV: 'RV', LA: 'LA', RA: 'RA',
    MV: 'MV', TV: 'TV', AV: 'AV', PV: 'PV', PAPAL: 'AL pap', PAPPM: 'PM pap', IVS: 'IVS', LVMYO: 'LV wall', RVMYO: 'RV wall', LIVER: 'Liver'
  };

  TEE.Anatomy = {
    U: U, LH: LH, TH: TH, H: H, Hd: Hd, MAT: MAT, SIDS: SIDS, SIDX: SIDX, NAMES: NAMES,
    parts: parts, bySid: bySid, valves: valves, paps: paps, classify: classify, blocking: blocking, cull: cull, inside: inside, setBackground: setBackground, setForeground: setForeground,
    spline: spline,
    L: { M: M, APEX: APEX, A0: A0, AR: AR, TVC: TVC, PVC: PVC, LA_C: LA_C, RA_C: RA_C, PA_BIF: PA_BIF,
      SVC_J: SVC_J, SVC_U: SVC_U, IVC_J: IVC_J, IVC_D: IVC_D, LAA: V.add(LAA_O, V.mul(LAA_D, 14)), MV_RIDGE: MV_RIDGE },
    aorta: { pts: aoPts, r: aoR }
  };
})(typeof window !== 'undefined' ? window : globalThis);
