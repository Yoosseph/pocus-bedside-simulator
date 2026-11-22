/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* renal.js — the renal-GU module's anatomy on top of the FAST organs: the kidney interior
   (medullary pyramids, the collecting system that dilates with the hydronephrosis grade, the
   hilum with its vein, cysts, a mass, a stone, an extra-renal pelvis), the kidney case
   (length, cortex, echogenicity) and the bladder in the paper's four shapes with a Foley
   balloon, its shaft and a lumen echodensity.

   HOW IT ATTACHES. abdomen.js (copied verbatim from the FAST package) registers its
   classifier with Body.setAbdomen(); this file re-registers a wrapper that classifies the
   two kidneys and the bladder itself and hands every other point to Abdomen.classify().
   The FAST kidney's outer ellipsoid, position and perinephric fat are kept (its ⟨tune⟩
   numbers follow whatever Yuriy fixes there); everything inside the capsule is authored
   here. The bladder is a rounded box (a superellipsoid) whose squareness is the case's
   shape; abdomen.js keeps an ellipsoid stand-in of the same semi-axes (K.BLADDER.renal) so
   the uterus, prostate, pouch and free-fluid coats stay where the FAST app puts them.

   Frames. Body frame: +X patient's left, +Y anterior, +Z cranial, mm. Kidney frame (local
   p, q, r): eL along the long axis toward the upper pole, eM toward the midline (the hilum
   side), eA anterior. Materials 40+ are this app's (the engine's stop at 28); their greys
   are registered in Echo.BASE/TEX, so echo.js is unchanged.

   GROUND TRUTH DEFINES THE GEOMETRY (SPEC §2): the grade is the one shape parameter of the
   collecting system; the bladder's counted volume is the truth Measure scores against.
   Exposes TEE.Renal. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, B = TEE.Body, Ab = TEE.Abdomen, Echo = TEE.Echo, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
  function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
  var DEG = V.DEG, X0 = B.P.X0, AS = Ab.S, GBRIGHT = MAT.GBRIGHT;

  /* ---------- materials (app numbers; greys registered with the engine's shader) ---------- */
  MAT.KPYR = 40; MAT.KCORTB = 41; MAT.CLOT = 42; MAT.MASS = 43;
  function mat(m, base, tex) { Echo.BASE[m] = base; Echo.TEX[m] = tex; }
  mat(MAT.KPYR, 0.10, 0.35);      // medullary pyramid: darker than cortex, never black  ⟨tune⟩
  mat(MAT.KCORTB, 0.40, 0.35);    // chronic-disease cortex: brighter than the liver (0.28)  ⟨tune⟩
  mat(MAT.CLOT, 0.36, 0.55);      // clot or tumour in the bladder lumen: mid-grey, coarse  ⟨tune⟩
  mat(MAT.MASS, 0.20, 0.45);      // renal mass: a little darker than cortex, heterogeneous  ⟨tune⟩

  /* ---------- structure ids and names ---------- */
  var S = {};
  ['RK_UP', 'RK_LO', 'RK_HIL', 'RK_PYR', 'RK_CAV', 'RK_ERP', 'RK_CYST', 'RK_CYST_W', 'RK_MASS', 'RK_STONE', 'RK_VEIN',
    'LK_UP', 'LK_LO', 'LK_HIL', 'LK_PYR', 'LK_CAV', 'LK_ERP', 'LK_CYST', 'LK_CYST_W', 'LK_MASS', 'LK_STONE', 'LK_VEIN',
    'BL_NECK', 'FOLEY', 'FOLEY_W', 'CATH', 'CLOT'].forEach(function (s) { S[s] = sid(s); });
  var NM = A.NAMES;
  NM.RK_UP = 'Upper pole'; NM.RK_LO = 'Lower pole'; NM.RK_HIL = 'Hilum'; NM.RK_PYR = 'Pyramid'; NM.RK_CAV = 'Collecting system'; NM.RK_ERP = 'Extra-renal pelvis';
  NM.RK_CYST = 'Cyst'; NM.RK_MASS = 'Mass'; NM.RK_STONE = 'Stone'; NM.RK_VEIN = 'Renal vein';
  NM.LK_UP = 'Upper pole'; NM.LK_LO = 'Lower pole'; NM.LK_HIL = 'Hilum'; NM.LK_PYR = 'Pyramid'; NM.LK_CAV = 'Collecting system'; NM.LK_ERP = 'Extra-renal pelvis';
  NM.LK_CYST = 'Cyst'; NM.LK_MASS = 'Mass'; NM.LK_STONE = 'Stone'; NM.LK_VEIN = 'Renal vein';
  NM.BL_NECK = 'Bladder neck'; NM.FOLEY = 'Foley balloon'; NM.CATH = 'Catheter'; NM.CLOT = 'Echodensity';
  ['RK_CAV', 'LK_CAV', 'RK_ERP', 'LK_ERP', 'RK_CYST', 'LK_CYST', 'RK_MASS', 'LK_MASS', 'RK_STONE', 'LK_STONE', 'FOLEY', 'CLOT', 'CATH'].forEach(function (s) { if (Echo.LABELLED.indexOf(s) < 0) Echo.LABELLED.push(s); });

  /* ---------- tunables (SPEC §2–3) ---------- */
  var K = {
    PFAT: Ab.K.PFAT, CAPSULE: Ab.K.CAPSULE,           // inherited from FAST (3 mm, 1 mm)
    OUTER: [55, 27, 15],                              // the FAST kidney's semi-axes at 110 mm (length, width, thickness); scaled by the case's length
    /* the kidney's turn about its long axis: its width axis runs from the lateral border to the hilum,
       and the hilum faces anteromedially (the FAST ellipsoid's own turn faces the kidney's front
       anteromedially instead — invisible in the FAST views, but it is what puts the long-axis plane
       on the posterolateral flank here). Given as the direction of the hilum in the transverse plane,
       for the right kidney (mirrored for the left)  ⟨tune⟩ */
    FRAME: { medial: [0.80, 0.60, 0] },
    SINUS: { f: [0.62, 0.41, 0.33], shift: 4 },       // sinus semi-axes as fractions of the kidney's; its centre shifted toward the hilum (mm)  ⟨tune⟩
    HILUM: { r: 5.5, ang: 10, reach: 18 },            // hilum channel: radius, direction (degrees anterior of the width axis), how far beyond the surface the pelvis may protrude  ⟨tune⟩
    VEIN: { r: 3.5, dilated: 6.5, len: 20, ant: 4.5, in: 2 },   // renal vein in the hilum, anterior to the pelvis, running `len` mm beyond the surface and `in` mm into the sinus; the "dilated vessels" mimic  ⟨tune⟩
    PYR: { rbMax: 6.5, rbFrac: 0.5, rbMin: 3.5, minH: 3, prominentDark: 0.05, prominentGrow: 1.25,   // pyramid base radius = clamp(rbFrac·height, rbMin, rbMax); shorter than minH is omitted  ⟨tune⟩
      /* where the pyramids sit: p along the long axis (−1 lower pole … +1 upper pole) and the
         angle around it (0° lateral, 90° anterior, 180° medial, −90° posterior)  ⟨tune⟩ */
      at: [[0.93, 0], [-0.93, 0], [0.30, 0], [-0.30, 0], [0, 40], [0.6, 40], [-0.6, 40], [0, -40], [0.6, -40], [-0.6, -40], [0.55, 180], [-0.55, 180]] },
    GRADE: {     // the collecting system by grade: pelvis anteroposterior diameter, major-calyx (infundibulum) radius, minor-calyx cup radius, cup offset outward from the papilla, the least cortex the cavity leaves (null: never enters the cortex)  ⟨tune⟩
      none: { ap: 0, major: 0, minor: 0, cupOff: 0, cortexMin: null },
      mild: { ap: 10, major: 3, minor: 0, cupOff: 0, cortexMin: null },
      moderate: { ap: 16, major: 4.5, minor: 4, cupOff: 1.5, cortexMin: null },
      severe: { ap: 26, major: 7, minor: 7, cupOff: 5, cupFrac: 0.7, cortexMin: 4 }   // severe: the cup's centre sits cupFrac of the way up the pyramid and its radius is at least that far, so the cavity reaches the cortex and the cap thins it to cortexMin
    },
    PELVIS: { f: [1.3, 1.1, 1.0], shift: 2, hub: 0.6 },   // pelvis semi-axes as multiples of AP/2; its centre toward the hilum; the upper/lower hubs at this fraction of the sinus half-length  ⟨tune⟩
    LENGTH: { normal: 110, small: 80 }, CORTEX: { normal: 8, thin: 5 },   // presets (mm)  ⟨tune⟩
    EXTRA: {
      /* the cyst and the mass sit on the kidney's surface where the canonical long-axis plane cuts it
         (p along the axis; the angle differs per side because the calibrated planes do)  ⟨tune⟩ */
      cyst: { r: 12, wall: 1, out: 6, at: { right: [-0.5, 40], left: [-0.5, 27] } },        // simple cortical cyst at the lower pole, protruding `out` mm
      complex: { r: 12, wall: 2.5, out: 6, at: { right: [-0.5, 40], left: [-0.5, 27] } },   // thicker wall and an internal septation
      parapelvic: { r: 8, wall: 1, c: [10, 0, 2] },           // in the sinus (local mm from the sinus centre), not connected to the pelvis  ⟨tune⟩
      mass: { r: [12, 9, 8], out: 7, at: { right: [0.5, 42], left: [0.5, 26] } },          // lobulated solid at the upper pole, breaking the outline
      erp: { ap: 14, out: 5, ant: { right: -18, left: -14 } },  // extra-renal pelvis: outside the hilum, calyces collapsed; shifted along the kidney's anterior axis to where the canonical long-axis plane passes the hilum  ⟨tune⟩
      stone: { r: 4 }                                          // in the lower-pole calyx, with a clean shadow  ⟨tune⟩
    },
    BLADDER: {
      base: [55, 30, 45],                             // the FAST full bladder's semi-axes: the shape family's proportions (lateral, anteroposterior, cranio-caudal)  ⟨tune⟩
      shapes: {                                       // the paper's factors and the squareness that produces each (verified by counting: tools/case.js)  ⟨tune⟩
        ellipsoid: { n: 4.0, f: 0.81, name: 'ellipsoid' }, cuboid: { n: 6.0, f: 0.89, name: 'cuboid' },
        undefined: { n: 3.06, f: 0.72, name: 'undefined' }, prism: { n: 4.25, f: 0.69, taper: 0.70, name: 'triangular prism' }   // fitted by tools/case.js fit=1: a true ellipsoid would be n 2 (0.52)
      },
      presets: { empty: 18, small: 50, half: 145, full: 311, distended: 500 },   // mL  ⟨tune⟩ (18/145/311 are the FAST fillings)
      front: 44, floor: -407,                         // the anterior wall stays just behind the pubis, the floor at the pelvic outlet; the bladder grows up and back  ⟨tune⟩
      wall: { normal: 3, empty: 5, thick: 6 }         // mm  ⟨tune⟩
    },
    FOLEY: { mL: 10, wall: 1, shaft: 2.5, lumen: 0.8 },   // balloon volume, wall, shaft radius, shaft lumen  ⟨tune⟩
    CLOT: { r: [9, 7, 6] }                            // lumen echodensity: three merged lumps on the posterior wall  ⟨tune⟩
  };
  K.FOLEY.R = Math.cbrt(K.FOLEY.mL * 1000 * 3 / (4 * Math.PI));   // 13.4 mm

  /* ---------- small geometry ---------- */
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function qE(l, c, r) { var a = (l[0] - c[0]) / r[0], b = (l[1] - c[1]) / r[1], d = (l[2] - c[2]) / r[2]; return Math.sqrt(a * a + b * b + d * d); }
  function d3(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  /* distance from a point to a segment a–b */
  function segDist(l, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz || 1e-9;
    var t = ((l[0] - a[0]) * dx + (l[1] - a[1]) * dy + (l[2] - a[2]) * dz) / L2; t = clamp(t, 0, 1);
    return Math.hypot(l[0] - a[0] - dx * t, l[1] - a[1] - dy * t, l[2] - a[2] - dz * t);
  }
  /* where a ray from a point inside an ellipsoid (local centre c, radii r) meets its surface: the parameter t along unit direction d */
  function rayOut(l, d, c, r) {
    var lo = 0, hi = 200;
    for (var k = 0; k < 30; k++) { var m = (lo + hi) / 2; if (qE([l[0] + d[0] * m, l[1] + d[1] * m, l[2] + d[2] * m], c, r) <= 1) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /* ---------- the kidneys ---------- */
  var ORG = Ab.organs();
  function buildKidney(side, kc) {
    var base = side === 'right' ? ORG.RKID : ORG.LKID;
    var eL = base.ax[0], med = side === 'right' ? K.FRAME.medial : [-K.FRAME.medial[0], K.FRAME.medial[1], K.FRAME.medial[2]];
    var eM = V.perp(med, eL), eA = side === 'right' ? V.norm(V.cross(eL, eM)) : V.norm(V.cross(eM, eL));   // eA: anterior (and lateral)
    var s = kc.length / K.LENGTH.normal, r = [K.OUTER[0] * s, K.OUTER[1] * s, K.OUTER[2] * s];
    var Kd = { side: side, c: base.c.slice(), eL: eL, eM: eM, eA: eA, r: r, rFat: [r[0] + K.PFAT, r[1] + K.PFAT, r[2] + K.PFAT],
      pad: Math.max(r[0], r[1], r[2]) + K.PFAT + 16, cortex: kc.cortex, cortexMat: kc.echo === 'increased' ? MAT.KCORTB : MAT.KCORTEX,
      grade: kc.hydro, extra: kc.extra, pre: side === 'right' ? 'RK_' : 'LK_' };
    Kd.sinus = { c: [0, K.SINUS.shift * s, 0], r: [r[0] * K.SINUS.f[0], r[1] * K.SINUS.f[1], r[2] * K.SINUS.f[2]] };
    Kd.hil = { dir: [0, Math.cos(K.HILUM.ang * DEG), Math.sin(K.HILUM.ang * DEG)], r: K.HILUM.r * s };
    Kd.hil.exit = rayOut(Kd.sinus.c, Kd.hil.dir, [0, 0, 0], r);          // distance from the sinus centre to the hilum surface
    Kd.hil.reach = Kd.hil.exit + K.HILUM.reach;
    // pyramids: the base sits on the inner surface of the cortex, the axis converges on the sinus centre, the papilla is where it meets the sinus
    var keep = K.CAPSULE + kc.cortex, inner = [r[0] - keep, r[1] - keep, r[2] - keep];
    var prominent = kc.extra === 'prominent';
    Kd.pyr = [];
    K.PYR.at.forEach(function (pa) {
      var p = pa[0], ps = pa[1] * DEG, w = Math.sqrt(Math.max(0, 1 - p * p));
      var bpt = [inner[0] * p, -inner[1] * w * Math.cos(ps), inner[2] * w * Math.sin(ps)];   // q negative = lateral
      var dir = V.norm(V.sub(Kd.sinus.c, bpt)), tIn = rayOut(Kd.sinus.c, V.mul(dir, -1), Kd.sinus.c, Kd.sinus.r);
      var apex = V.sub(Kd.sinus.c, V.mul(dir, tIn)), h = d3(bpt, apex) * (prominent ? K.PYR.prominentGrow : 1);
      if (h < K.PYR.minH) return;
      var rb = clamp(K.PYR.rbFrac * h, K.PYR.rbMin, K.PYR.rbMax);
      if (prominent) bpt = V.sub(apex, V.mul(dir, h));
      Kd.pyr.push({ p: p, ang: pa[1], base: bpt, apex: apex, dir: dir, out: V.mul(dir, -1), h: h, rb: rb });
    });
    // collecting system: the tree of the grade
    var g = K.GRADE[kc.hydro] || K.GRADE.none, tree = [], ap = g.ap;
    Kd.g = g; Kd.tree = tree;
    var hubU = [Kd.sinus.r[0] * K.PELVIS.hub, Kd.sinus.c[1], 0], hubL = [-Kd.sinus.r[0] * K.PELVIS.hub, Kd.sinus.c[1], 0], hubM = [0, Kd.sinus.c[1] - 0.55 * Kd.sinus.r[1], 0];
    var pel = [0, Kd.sinus.c[1] + K.PELVIS.shift, 0];
    Kd.hubs = { U: hubU, L: hubL, M: hubM }; Kd.pelvisC = pel;
    if (ap > 0) {
      tree.push({ t: 'E', c: pel, r: [K.PELVIS.f[0] * ap / 2, K.PELVIS.f[1] * ap / 2, K.PELVIS.f[2] * ap / 2] });
      [hubU, hubL, hubM].forEach(function (hb) { tree.push({ t: 'T', a: pel, b: hb, r: g.major }); tree.push({ t: 'S', c: hb, r: g.major * 1.2 }); });
      if (g.minor > 0) Kd.pyr.forEach(function (py) {
        var hb = py.p > 0.15 ? hubU : py.p < -0.15 ? hubL : hubM;
        var off = g.cupFrac ? Math.max(g.cupOff, g.cupFrac * py.h) : g.cupOff, rc = g.cupFrac ? Math.max(g.minor, g.cupFrac * py.h) : g.minor;
        var cup = V.add(py.apex, V.mul(py.out, off));
        tree.push({ t: 'T', a: hb, b: cup, r: g.minor * 0.75 }); tree.push({ t: 'S', c: cup, r: rc });
      });
    }
    var keepC = K.CAPSULE + (g.cortexMin != null ? Math.min(g.cortexMin, kc.cortex) : kc.cortex);
    Kd.cap = [r[0] - keepC, r[1] - keepC, r[2] - keepC];
    // extras
    var X = K.EXTRA, ex = kc.extra;
    function surfPt(p, angDeg, rr) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = angDeg * DEG; return [rr[0] * p, -rr[1] * w * Math.cos(a), rr[2] * w * Math.sin(a)]; }
    function outward(pt) { return V.norm([pt[0] / (r[0] * r[0]), pt[1] / (r[1] * r[1]), pt[2] / (r[2] * r[2])]); }
    if (ex === 'cyst' || ex === 'complex') {
      var cs = X[ex], at = cs.at[side], sp = surfPt(at[0], at[1], r), n = outward(sp);
      Kd.cyst = { c: V.add(sp, V.mul(n, cs.out - cs.r)), r: cs.r, wall: cs.wall, septum: ex === 'complex' ? V.norm([0.4, 0.8, 0.45]) : null };
    } else if (ex === 'parapelvic') {
      var pp = X.parapelvic; Kd.cyst = { c: V.add(Kd.sinus.c, pp.c), r: pp.r, wall: pp.wall, septum: null };
    } else if (ex === 'mass') {
      var ms = X.mass, mat_ = ms.at[side], mp = surfPt(mat_[0], mat_[1], r), mn = outward(mp), c0 = V.add(mp, V.mul(mn, ms.out - ms.r[0]));
      Kd.mass = [{ c: c0, r: ms.r[0] }, { c: V.add(c0, [7, -4, 3]), r: ms.r[1] }, { c: V.add(c0, [-6, -2, -5]), r: ms.r[2] }];
    } else if (ex === 'erp') {
      var er = X.erp, ec = V.add(V.add(Kd.sinus.c, V.mul(Kd.hil.dir, Kd.hil.exit + er.out)), [0, 0, er.ant[side] * s]);
      Kd.erp = { c: ec, r: [er.ap / 2 * 1.3, er.ap / 2 * 1.15, er.ap / 2 * 1.1] };
    } else if (ex === 'stone') {
      var lo = null; Kd.pyr.forEach(function (py) { if (!lo || py.p < lo.p) lo = py; });
      Kd.stone = { c: V.add(lo.apex, V.mul(lo.dir, 2.5)), r: X.stone.r };
    }
    // the renal vein leaves the hilum along the channel (the "dilated vessels" mimic doubles it and adds the artery behind)
    var vr = ex === 'vessels' ? K.VEIN.dilated : K.VEIN.r, hd = Kd.hil.dir, vo = [0, -hd[2] * K.VEIN.ant, hd[1] * K.VEIN.ant];   // the vein runs anterior to the pelvis in the channel (offset perpendicular to the channel's axis)
    Kd.vein = [{ a: V.add(V.add(Kd.sinus.c, V.mul(hd, K.VEIN.in)), vo), b: V.add(V.add(Kd.sinus.c, V.mul(hd, Kd.hil.exit + K.VEIN.len)), vo), r: vr }];
    if (ex === 'vessels') Kd.vein.push({ a: V.add(V.add(Kd.sinus.c, V.mul(hd, K.VEIN.in + 4)), [0, 0, -2.2 * vr]), b: V.add(V.add(Kd.sinus.c, V.mul(hd, Kd.hil.exit + K.VEIN.len)), [0, 0, -2.2 * vr]), r: vr * 0.7 });   // the artery behind it
    Kd.pyrDark = prominent ? K.PYR.prominentDark : null;
    Kd.sids = { K: side === 'right' ? AS.RKID : AS.LKID, C: side === 'right' ? AS.RKID_C : AS.LKID_C, SN: side === 'right' ? AS.RKID_S : AS.LKID_S, F: side === 'right' ? AS.RPFAT : AS.LPFAT,
      UP: S[Kd.pre + 'UP'], LO: S[Kd.pre + 'LO'], HIL: S[Kd.pre + 'HIL'], PYR: S[Kd.pre + 'PYR'], CAV: S[Kd.pre + 'CAV'], ERP: S[Kd.pre + 'ERP'],
      CYST: S[Kd.pre + 'CYST'], CYSTW: S[Kd.pre + 'CYST_W'], MASS: S[Kd.pre + 'MASS'], STONE: S[Kd.pre + 'STONE'], VEIN: S[Kd.pre + 'VEIN'] };
    return Kd;
  }
  function local(Kd, x, y, z) { var dx = x - Kd.c[0], dy = y - Kd.c[1], dz = z - Kd.c[2]; return [dx * Kd.eL[0] + dy * Kd.eL[1] + dz * Kd.eL[2], dx * Kd.eM[0] + dy * Kd.eM[1] + dz * Kd.eM[2], dx * Kd.eA[0] + dy * Kd.eA[1] + dz * Kd.eA[2]]; }
  function world(Kd, l) { return [Kd.c[0] + l[0] * Kd.eL[0] + l[1] * Kd.eM[0] + l[2] * Kd.eA[0], Kd.c[1] + l[0] * Kd.eL[1] + l[1] * Kd.eM[1] + l[2] * Kd.eA[1], Kd.c[2] + l[0] * Kd.eL[2] + l[1] * Kd.eM[2] + l[2] * Kd.eA[2]]; }
  function treeHit(tree, l) {
    for (var i = 0; i < tree.length; i++) {
      var e = tree[i];
      if (e.t === 'S') { if (d3(l, e.c) <= e.r) return true; }
      else if (e.t === 'T') { if (segDist(l, e.a, e.b) <= e.r) return true; }
      else if (qE(l, e.c, e.r) <= 1) return true;
    }
    return false;
  }
  function inChannel(Kd, l) {        // the hilum channel: a cylinder from the sinus centre out through the medial surface
    var d = V.sub(l, Kd.sinus.c), t = V.dot(d, Kd.hil.dir);
    if (t < 0 || t > Kd.hil.reach) return false;
    return Math.hypot(d[0] - Kd.hil.dir[0] * t, d[1] - Kd.hil.dir[1] * t, d[2] - Kd.hil.dir[2] * t) <= Kd.hil.r;
  }
  function pyramidHit(Kd, l) {
    for (var i = 0; i < Kd.pyr.length; i++) {
      var py = Kd.pyr[i], t = (l[0] - py.apex[0]) * py.out[0] + (l[1] - py.apex[1]) * py.out[1] + (l[2] - py.apex[2]) * py.out[2];
      if (t < 0 || t > py.h) continue;
      var ex = l[0] - py.apex[0] - py.out[0] * t, ey = l[1] - py.apex[1] - py.out[1] * t, ez = l[2] - py.apex[2] - py.out[2] * t;
      if (ex * ex + ey * ey + ez * ez <= (py.rb * t / py.h) * (py.rb * t / py.h)) return true;
    }
    return false;
  }
  /* classify a point against one kidney; 0 = not this kidney's (the fat ring included) */
  function kidneyHit(Kd, x, y, z) {
    var dx = x - Kd.c[0], dy = y - Kd.c[1], dz = z - Kd.c[2];
    if (dx * dx + dy * dy + dz * dz > Kd.pad * Kd.pad) return 0;
    var l = local(Kd, x, y, z), sd = Kd.sids, d, q;
    // things that break the outline are tested first
    if (Kd.cyst) { d = d3(l, Kd.cyst.c); if (d <= Kd.cyst.r) { if (d > Kd.cyst.r - Kd.cyst.wall) return GBRIGHT * 256 + sd.CYSTW; if (Kd.cyst.septum && Math.abs(V.dot(V.sub(l, Kd.cyst.c), Kd.cyst.septum)) <= 0.6) return GBRIGHT * 256 + sd.CYSTW; return MAT.FLUID * 256 + sd.CYST; } }
    if (Kd.mass) for (var i = 0; i < Kd.mass.length; i++) if (d3(l, Kd.mass[i].c) <= Kd.mass[i].r) return MAT.MASS * 256 + sd.MASS;
    if (Kd.erp && qE(l, Kd.erp.c, Kd.erp.r) <= 1) return MAT.FLUID * 256 + sd.ERP;
    q = qE(l, [0, 0, 0], Kd.r);
    var inCh = inChannel(Kd, l), v;
    if (q > 1) {
      if (Kd.tree.length && inCh && treeHit(Kd.tree, l)) return MAT.FLUID * 256 + sd.CAV;   // the pelvis protrudes through the hilum
      for (v = 0; v < Kd.vein.length; v++) if (segDist(l, Kd.vein[v].a, Kd.vein[v].b) <= Kd.vein[v].r) return MAT.BLOOD * 256 + sd.VEIN;
      if (qE(l, [0, 0, 0], Kd.rFat) <= 1) return MAT.PFAT * 256 + sd.F;
      return 0;
    }
    var rho = Math.hypot(l[0], l[1], l[2]), depth = rho * (1 / q - 1);   // radial depth below the surface
    if (depth <= K.CAPSULE && !inCh) return GBRIGHT * 256 + sd.C;         // no capsule across the hilar opening
    if (Kd.stone && d3(l, Kd.stone.c) <= Kd.stone.r) return MAT.BONE * 256 + sd.STONE;
    if (Kd.tree.length && (inCh || qE(l, [0, 0, 0], Kd.cap) <= 1) && treeHit(Kd.tree, l)) return MAT.FLUID * 256 + sd.CAV;   // a dilated pelvis displaces the vessels
    for (v = 0; v < Kd.vein.length; v++) if (segDist(l, Kd.vein[v].a, Kd.vein[v].b) <= Kd.vein[v].r) return MAT.BLOOD * 256 + sd.VEIN;
    if (qE(l, Kd.sinus.c, Kd.sinus.r) <= 1) return MAT.KSINUS * 256 + sd.SN;
    if (inCh) return MAT.KSINUS * 256 + sd.HIL;
    if (pyramidHit(Kd, l)) return MAT.KPYR * 256 + sd.PYR;
    var pole = l[0] > Kd.r[0] - 15 ? sd.UP : l[0] < 15 - Kd.r[0] ? sd.LO : sd.K;
    return Kd.cortexMat * 256 + pole;
  }
  /* inside the FAST kidney's fat ellipsoid (the space abdomen.js would call kidney) */
  function inFastKidney(e, x, y, z) {
    var dx = x - e.c[0], dy = y - e.c[1], dz = z - e.c[2], a = e.ax, pf = K.PFAT + 0.5;
    var q0 = (dx * a[0][0] + dy * a[0][1] + dz * a[0][2]) / (e.r[0] + pf), q1 = (dx * a[1][0] + dy * a[1][1] + dz * a[1][2]) / (e.r[1] + pf), q2 = (dx * a[2][0] + dy * a[2][1] + dz * a[2][2]) / (e.r[2] + pf);
    return q0 * q0 + q1 * q1 + q2 * q2 <= 1;
  }

  /* ---------- the bladder ---------- */
  var BLD = null;                   // the current bladder: { c, ax (semi-axes), n, taper, wall, mL, shape, foley, balloon, shaft, clot }
  function shapeQ(b, x, y, z) {     // scaled radius of the rounded box: 1 on the surface
    var u = Math.abs(x - b.c[0]) / b.ax[0], w = (z - b.c[2]) / b.ax[2], by = b.ax[1];
    if (b.taper && w > 0) by *= 1 - b.taper * w;      // the prism narrows toward the dome
    var v = Math.abs(y - b.c[1]) / by, aw = Math.abs(w), n = b.n;
    return Math.pow(Math.pow(u, n) + Math.pow(v, n) + Math.pow(aw, n), 1 / n);
  }
  function shapeVolumeFactor(n) {   // volume / (8·a·b·c) of the rounded box, from the gamma function (for the record and the fallback before the counted table exists)
    function lg(x) { var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); var s = 1.000000000190015; for (var j = 0; j < 6; j++) s += c[j] / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
    return Math.exp(3 * lg(1 + 1 / n) - lg(1 + 3 / n));
  }
  function bladderScale(shape, mL) {   // the scale k of the base semi-axes that holds mL: the counted table (js/bladder.js) or the analytic factor
    var T = TEE.BLADDER && TEE.BLADDER.tables && TEE.BLADDER.tables[shape];
    if (T && T.length > 1) {
      if (mL <= T[0][1]) return T[0][0];
      for (var i = 1; i < T.length; i++) if (mL <= T[i][1]) { var f = (mL - T[i - 1][1]) / (T[i][1] - T[i - 1][1]); return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f; }
      var a = T[T.length - 2], b = T[T.length - 1]; return b[0] + (mL - b[1]) / (b[1] - a[1]) * (b[0] - a[0]);
    }
    var sh = K.BLADDER.shapes[shape], base = K.BLADDER.base, f = shapeVolumeFactor(sh.n) * (sh.taper ? 1 - 0.2 * sh.taper : 1);
    return Math.cbrt(mL * 1000 / (f * 8 * base[0] * base[1] * base[2]));
  }
  function buildBladder(bc, sex) {
    var shapeKey = K.BLADDER.shapes[bc.shape] ? bc.shape : 'ellipsoid', sh = K.BLADDER.shapes[shapeKey];
    var mL = typeof bc.volume === 'number' ? bc.volume : (K.BLADDER.presets[bc.volume] != null ? K.BLADDER.presets[bc.volume] : K.BLADDER.presets.full);
    var k = bladderScale(shapeKey, mL), base = K.BLADDER.base;
    var ax = [base[0] * k, base[1] * k, base[2] * k];
    var wall = bc.wall === 'thick' ? K.BLADDER.wall.thick : (mL <= 25 ? K.BLADDER.wall.empty : K.BLADDER.wall.normal);
    var b = { c: [X0, K.BLADDER.front - ax[1], K.BLADDER.floor + ax[2]], ax: ax, n: sh.n, taper: sh.taper || 0, wall: wall, mL: mL, k: k, shape: shapeKey, f: sh.f, foley: bc.foley === 'balloon', contents: bc.contents };
    b.br = Math.max(ax[0], ax[1], ax[2]) + wall + 2;
    if (b.foley) {
      var R = K.FOLEY.R;
      b.balloon = { c: [X0, b.c[1] - 0.1 * ax[1], K.BLADDER.floor + R + 1], r: R };
      b.shaft = { a: b.balloon.c, b: [X0, b.c[1] - 0.1 * ax[1] - 4, B.P.zPubis - 2], r: K.FOLEY.shaft };
      b.br = Math.max(b.br, d3(b.balloon.c, b.c) + R + wall + 2);
    }
    if (bc.contents === 'clot') {
      var cr = K.CLOT.r, c0 = [X0 + 4, b.c[1] - 0.5 * ax[1], b.c[2] - 0.25 * ax[2]];
      b.clot = [{ c: c0, r: cr[0] }, { c: V.add(c0, [8, 2, 5]), r: cr[1] }, { c: V.add(c0, [-7, 3, -4]), r: cr[2] }];
    }
    b.neckZ = b.c[2] - ax[2] + 10;
    return b;
  }
  function bladderHit(b, x, y, z) {
    var dx = x - b.c[0], dy = y - b.c[1], dz = z - b.c[2];
    if (dx * dx + dy * dy + dz * dz > b.br * b.br) return 0;
    var q = shapeQ(b, x, y, z), rho = Math.hypot(dx, dy, dz) || 1e-6, dOut = rho * (1 - 1 / q);   // radial distance outside the lumen (negative inside)
    var inLumen = q <= 1, dBall = b.balloon ? d3([x, y, z], b.balloon.c) - b.balloon.r : 1e9;
    if (b.shaft && segDist([x, y, z], b.shaft.a, b.shaft.b) <= b.shaft.r && dBall > 0) {
      return (segDist([x, y, z], b.shaft.a, b.shaft.b) <= K.FOLEY.lumen ? MAT.FLUID : GBRIGHT) * 256 + S.CATH;
    }
    if (dBall <= 0) return (dBall > -K.FOLEY.wall ? GBRIGHT * 256 + S.FOLEY_W : MAT.FLUID * 256 + S.FOLEY);
    if (inLumen) {
      if (b.clot) for (var i = 0; i < b.clot.length; i++) if (d3([x, y, z], b.clot[i].c) <= b.clot[i].r) return MAT.CLOT * 256 + S.CLOT;
      return MAT.FLUID * 256 + (z < b.neckZ && Math.abs(dx) < 14 ? S.BL_NECK : AS.BLADDER);
    }
    if (dOut <= b.wall || dBall <= b.wall) return GBRIGHT * 256 + AS.BLADDER_W;
    return 0;
  }

  /* ---------- the case ---------- */
  var CASE = {
    right: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
    left: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
    bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' },
    sex: 'f', fluid: 0
  };
  var KID = { right: null, left: null };
  function getCase() { return JSON.parse(JSON.stringify(CASE)); }
  function merge(dst, src) { for (var k in src) if (src[k] !== undefined) { if (src[k] && typeof src[k] === 'object' && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]); else dst[k] = src[k]; } }
  function apply() {
    KID.right = buildKidney('right', CASE.right); KID.left = buildKidney('left', CASE.left);
    BLD = buildBladder(CASE.bladder, CASE.sex);
    /* the stand-in the FAST organs are placed against. abdomen.js's E(c, frame([1,0,0],[0,1,0]), r)
       applies its radii along (x, −z, y), so the anteroposterior and cranio-caudal semi-axes swap places here */
    Ab.K.BLADDER.renal = { c: BLD.c.slice(), r: [BLD.ax[0], BLD.ax[2], BLD.ax[1]], w: BLD.wall, mL: BLD.mL };
    Ab.setCase({ volume: CASE.fluid || 0, source: 'pelvis', sex: CASE.sex, bladder: 'renal', position: 'supine' });
  }
  function setCase(c) { if (c) merge(CASE, c); apply(); return getCase(); }
  /* one kidney's parameters by name: 'length' 'small'/'normal'/mm, 'cortex' 'thin'/'normal'/mm */
  function kidneyPreset(side, o) {
    var k = {};
    if (o.length != null) k.length = typeof o.length === 'number' ? o.length : K.LENGTH[o.length] || K.LENGTH.normal;
    if (o.cortex != null) k.cortex = typeof o.cortex === 'number' ? o.cortex : K.CORTEX[o.cortex] || K.CORTEX.normal;
    if (o.hydro != null) k.hydro = o.hydro; if (o.echo != null) k.echo = o.echo; if (o.extra != null) k.extra = o.extra;
    var c = {}; c[side] = k; return setCase(c);
  }

  /* ---------- classification (torso frame; registered with Body.setAbdomen) ---------- */
  var ABD = Ab.classify;
  function classify(x, y, z) {
    var g;
    if (z > -275 && z < -90) {
      g = kidneyHit(KID.right, x, y, z); if (g) return g;
      g = kidneyHit(KID.left, x, y, z); if (g) return g;
      if (inFastKidney(ORG.RKID, x, y, z) || inFastKidney(ORG.LKID, x, y, z)) return 0;   // the FAST kidney's space is ours: what is not kidney here is what lies around it
    }
    if (z < -290) {
      g = bladderHit(BLD, x, y, z); if (g) return g;
      var sb = Ab.organs().BL;   // the ellipsoid stand-in's leftover (where the true shape is smaller) is soft tissue, never bladder
      if (sb) { var dx = x - sb.c[0], dy = y - sb.c[1], dz = z - sb.c[2]; if (dx * dx + dy * dy + dz * dz <= (sb.br + sb.w + 1) * (sb.br + sb.w + 1)) {
        var a = sb.ax, q0 = (dx * a[0][0] + dy * a[0][1] + dz * a[0][2]) / (sb.r[0] + sb.w), q1 = (dx * a[1][0] + dy * a[1][1] + dz * a[1][2]) / (sb.r[1] + sb.w), q2 = (dx * a[2][0] + dy * a[2][1] + dz * a[2][2]) / (sb.r[2] + sb.w);
        if (q0 * q0 + q1 * q1 + q2 * q2 <= 1) return MAT.SOFT * 256 + AS.POUCH; } }
    }
    return ABD(x, y, z);
  }
  B.setAbdomen(classify);

  /* ---------- landmarks for the view definitions (functions: they follow the case) ---------- */
  function kd(side) { return KID[side]; }
  function surfW(Kd, p, angDeg) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = angDeg * DEG; return world(Kd, [Kd.r[0] * p, -Kd.r[1] * w * Math.cos(a), Kd.r[2] * w * Math.sin(a)]); }
  var L = {};
  ['right', 'left'].forEach(function (side) {
    var P = side === 'right' ? 'RK_' : 'LK_';
    L[P + 'C'] = function () { return kd(side).c.slice(); };
    L[P + 'UP'] = function () { return world(kd(side), [kd(side).r[0] - 6, 0, 0]); };
    L[P + 'LO'] = function () { return world(kd(side), [6 - kd(side).r[0], 0, 0]); };
    L[P + 'HIL'] = function () { var Kd = kd(side); return world(Kd, V.add(Kd.sinus.c, V.mul(Kd.hil.dir, Kd.hil.exit))); };
    L[P + 'SIN'] = function () { var Kd = kd(side); return world(Kd, Kd.sinus.c); };
    L[P + 'LAT'] = function () { return surfW(kd(side), 0, 0); };
    L[P + 'ANT'] = function () { return surfW(kd(side), 0, 90); };
    L[P + 'POST'] = function () { return surfW(kd(side), 0, -90); };
    L[P + 'MED'] = function () { return surfW(kd(side), 0, 180); };
  });
  L.BL_C = function () { return BLD.c.slice(); };
  L.BL_DOME = function () { return [BLD.c[0], BLD.c[1], BLD.c[2] + BLD.ax[2]]; };
  L.BL_BASE = function () { return [BLD.c[0], BLD.c[1], BLD.c[2] - BLD.ax[2]]; };
  L.BL_R = function () { return [BLD.c[0] - BLD.ax[0], BLD.c[1], BLD.c[2]]; };
  L.BL_L = function () { return [BLD.c[0] + BLD.ax[0], BLD.c[1], BLD.c[2]]; };
  L.BL_NECK = function () { return [BLD.c[0], BLD.c[1] - 0.1 * BLD.ax[1], BLD.c[2] - BLD.ax[2] + 5]; };
  L.BL_BACK = function () { return [BLD.c[0], BLD.c[1] - BLD.ax[1] - 8, BLD.c[2]]; };
  L.SPL_UP = Ab.L.SPL_UP; L.SPL_C = Ab.L.SPL_C; L.LDIA = Ab.L.LDIA; L.RDOME = Ab.L.RDOME; L.LTIP = Ab.L.LTIP;
  L.UT_C = Ab.L.UT_C; L.PR_C = Ab.L.PR_C; L.RECT = Ab.L.RECT;

  /* ---------- the grading rule on a rendered raster (Read's answer key and verify.js) ----------
     Sample points of the model (the papillae, the infundibula, the pelvis) are projected into the
     plane and the rendered structure there is read: hydronephrosis when the collecting system
     shows at the calyces or the infundibula; the grade from how far it reaches. A mimic shows
     urine elsewhere (outside the hilum, in a cyst) and grades 'none'. */
  function sampleCode(r, pose, pt) {
    var rel = V.sub(pt, pose.apex || pose.tip), x = V.dot(rel, pose.L), y = V.dot(rel, pose.n), d = Math.abs(V.dot(rel, pose.N));
    if (d > 2.5) return null;                                   // not in this plane
    var i = Math.floor((x + r.W * r.px / 2) / r.px), j = Math.floor((y - r.yTop) / r.px);
    if (i < 0 || j < 0 || i >= r.W || j >= r.H || !r.inS[j * r.W + i]) return null;
    return r.codes[j * r.W + i];
  }
  /* of the plane's pixels inside the sinus ellipsoid, the fraction still rendered as sinus fat, and
     the collecting-system area (cm²) in the plane */
  function sinusFat(side, r, pose) {
    var Kd = KID[side], cav = Kd.sids.CAV, sin = Kd.sids.SN, hil = Kd.sids.HIL, inSin = 0, fat = 0, cavPx = 0, halfW = r.W * r.px / 2, o = pose.apex || pose.tip;
    for (var j = 0; j < r.H; j++) for (var i = 0; i < r.W; i++) {
      var k = j * r.W + i; if (!r.inS[k]) continue;
      var s = r.codes[k] & 255; if (s === cav) cavPx++;
      var x = (i + 0.5) * r.px - halfW, y = r.yTop + (j + 0.5) * r.px;
      var l = local(Kd, o[0] + pose.n[0] * y + pose.L[0] * x, o[1] + pose.n[1] * y + pose.L[1] * x, o[2] + pose.n[2] * y + pose.L[2] * x);
      if (qE(l, Kd.sinus.c, Kd.sinus.r) <= 1) { inSin++; if (s === sin || s === hil) fat++; }
    }
    return { fatFrac: inSin ? fat / inSin : 0, cavArea: cavPx * r.px * r.px / 100, sinusPx: inSin };
  }
  var RULE = { severeFat: 0.08, moderateFat: 0.4, mildCav: 0.15 };   // the grading rule's thresholds on the rendered image  ⟨tune⟩
  function gradeOnRaster(side, r, pose) {
    var Kd = KID[side], cav = Kd.sids.CAV, seen = { papilla: 0, papillaTotal: 0, deep: 0, infund: 0, pelvis: 0, inPlane: 0 };
    Kd.pyr.forEach(function (py) {
      var p3 = sampleCode(r, pose, world(Kd, V.add(py.apex, V.mul(py.out, 3)))), p8 = sampleCode(r, pose, world(Kd, V.add(py.apex, V.mul(py.out, 8))));
      if (p3 == null) return;
      seen.papillaTotal++; seen.inPlane++;
      if ((p3 & 255) === cav) seen.papilla++;
      if (p8 != null && (p8 & 255) === cav) seen.deep++;
    });
    [Kd.hubs.U, Kd.hubs.L, Kd.hubs.M].forEach(function (hb) { var c = sampleCode(r, pose, world(Kd, V.lerp(Kd.pelvisC, hb, 0.5))); if (c != null) { seen.inPlane++; if ((c & 255) === cav) seen.infund++; } });
    var pc = sampleCode(r, pose, world(Kd, Kd.pelvisC)); if (pc != null) { seen.inPlane++; if ((pc & 255) === cav) seen.pelvis++; }
    var sf = sinusFat(side, r, pose), grade = 'none';
    // severe: the sinus is gone (one black cavity); moderate: papillae cupped, or most of the sinus
    // replaced; mild: black branches in a sinus that keeps most of its brightness
    if (sf.cavArea >= RULE.mildCav && sf.fatFrac < RULE.severeFat) grade = 'severe';
    else if (sf.cavArea >= RULE.mildCav && (seen.papilla >= 1 || sf.fatFrac < RULE.moderateFat)) grade = 'moderate';
    else if (sf.cavArea >= RULE.mildCav || seen.infund >= 1 || seen.pelvis) grade = 'mild';
    seen.fatFrac = sf.fatFrac; seen.cavArea = sf.cavArea;
    return { grade: grade, seen: seen };
  }

  /* ---------- traces (tools/trace.js) ---------- */
  function traceKidney(side, log) {
    var Kd = KID[side], name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
    function ray(title, l0, dir, len) {
      var d = V.norm(dir), out = [], last = null, start = 0;
      for (var s = 0; s <= len; s += 0.5) { var w = world(Kd, [l0[0] + d[0] * s, l0[1] + d[1] * s, l0[2] + d[2] * s]); var m = name(A.classify(w[0], w[1], w[2])); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
      out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
    }
    log('\n' + side.toUpperCase() + ' KIDNEY  case ' + JSON.stringify(CASE[side]) + '  semi-axes ' + Kd.r.map(function (x) { return x.toFixed(1); }).join(' × ') + '  sinus ' + Kd.sinus.r.map(function (x) { return x.toFixed(1); }).join(' × ') + ' at +' + Kd.sinus.c[1] + ' medial  hilum exit ' + Kd.hil.exit.toFixed(1) + ' mm  cap keeps ' + (Kd.r[0] - Kd.cap[0]).toFixed(1) + ' mm');
    log('  pyramids (' + Kd.pyr.length + '): p, angle → height, base radius');
    Kd.pyr.forEach(function (py) { log('    p ' + String(py.p).padStart(5) + '  ' + String(py.ang).padStart(4) + '°  h ' + py.h.toFixed(1).padStart(5) + '  rb ' + py.rb.toFixed(1)); });
    log('  collecting system: ' + Kd.tree.length + ' elements (grade ' + Kd.grade + ': pelvis AP ' + Kd.g.ap + ', major r ' + Kd.g.major + ', minor r ' + Kd.g.minor + ')');
    log('  material along rays (mm from the sinus centre; sid/material):');
    ray('sinus centre → lateral (mid)', Kd.sinus.c, [0, -1, 0], 40);
    ray('sinus centre → upper pole', Kd.sinus.c, [1, 0, 0], 70);
    ray('sinus centre → lower pole', Kd.sinus.c, [-1, 0, 0], 70);
    ray('sinus centre → hilum (out)', Kd.sinus.c, Kd.hil.dir, 60);
    ray('sinus centre → anterior', Kd.sinus.c, [0, 0, 1], 30);
    ray('sinus centre → posterior', Kd.sinus.c, [0, 0, -1], 30);
    Kd.pyr.slice(0, 4).forEach(function (py, i) { ray('pyramid ' + i + ' (p ' + py.p + ', ' + py.ang + '°): sinus → capsule', Kd.sinus.c, V.sub(py.base, Kd.sinus.c), d3(Kd.sinus.c, py.base) + 15); });
  }
  function traceBladder(log) {
    var b = BLD, name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
    log('\nBLADDER  case ' + JSON.stringify(CASE.bladder) + '  ' + b.mL + ' mL  shape ' + b.shape + ' (n ' + b.n + (b.taper ? ', taper ' + b.taper : '') + ', paper factor ' + b.f + ')  semi-axes ' + b.ax.map(function (x) { return x.toFixed(1); }).join(' × ') + '  centre ' + b.c.map(function (x) { return x.toFixed(0); }).join(',') + '  wall ' + b.wall + (b.balloon ? '  balloon r ' + b.balloon.r.toFixed(1) + ' at ' + b.balloon.c.map(function (x) { return x.toFixed(0); }).join(',') : ''));
    function ray(title, p0, dir, len) {
      var d = V.norm(dir), out = [], last = null, start = 0;
      for (var s = 0; s <= len; s += 0.5) { var m = name(A.classify(p0[0] + d[0] * s, p0[1] + d[1] * s, p0[2] + d[2] * s)); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
      out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
    }
    var zc = b.c[2];
    ray('suprapubic skin → back, at the centre height', [X0, B.skinY(X0, zc), zc], [0, -1, 0], 160);
    ray('suprapubic skin → back, at the floor + 12', [X0, B.skinY(X0, K.BLADDER.floor + 12), K.BLADDER.floor + 12], [0, -1, 0], 160);
    ray('bladder centre → up (dome)', b.c, [0, 0, 1], 80);
    ray('bladder centre → down (floor)', b.c, [0, 0, -1], 70);
    ray('bladder centre → patient left', b.c, [1, 0, 0], 80);
  }

  TEE.Renal = {
    K: K, S: S, L: L, CASE: CASE, getCase: getCase, setCase: setCase, kidneyPreset: kidneyPreset, apply: apply,
    kidney: kd, bladder: function () { return BLD; }, world: world, local: local, classify: classify,
    shapeVolumeFactor: shapeVolumeFactor, bladderScale: bladderScale, buildBladder: buildBladder, shapeQ: shapeQ,
    gradeOnRaster: gradeOnRaster, sinusFat: sinusFat, RULE: RULE, sampleCode: sampleCode, traceKidney: traceKidney, traceBladder: traceBladder,
    isUrine: function (sidIndex) { var n = SIDS[sidIndex]; return n === 'BLADDER' || n === 'BL_NECK'; }
  };
  apply();
})(typeof window !== 'undefined' ? window : globalThis);
