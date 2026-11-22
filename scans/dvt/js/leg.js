/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* leg.js — the thigh and knee: limb, femur, muscles, the proximal venous tree and its
   compliance under pressure, the clots and the mimics.

   This file REPLACES body.js for the DVT app. It exposes the small surface the engine
   actually uses — setPosition, surface(u, v, W), classify, foreground — as TEE.Body, and
   registers itself with Anatomy.setBackground / setForeground. It must load BEFORE echo.js
   (which builds its grey table from MAT.* at load time) and BEFORE tte.js (which captures
   TEE.Body at load time), i.e. exactly in body.js's slot. body.js itself is NOT loaded; it
   stays in the package only so tools/regress.js can substitute this package's engine into
   the other apps.

   FRAMES (SPEC §2). Authored in a LEG frame with the engine's axes (+X patient's left,
   +Y anterior, +Z cranial, mm) whose origin is the centre of the limb's cross-section at the
   inguinal crease of the leg being drawn. Mapped into the body frame by

       s = +1 (left leg) | -1 (right leg)
       body.x = X0 + s*(X_OFF + leg.x)      body.y = leg.y      body.z = Z_CREASE + leg.z

   so MEDIAL is -x in the leg frame on either leg: the vessels are authored once and the
   right leg is the single sign s. Z_CREASE = -412 (the pubis level of the torso model) keeps
   the limb clear of anatomy.js's heart, which classify() tests before this background.

   GROUND TRUTH IS THE COMPRESSION (SPEC §7). Every vessel is a swept elliptical tube whose
   cross-section at a height is a function of the LOCAL pressure under the footprint. A normal
   vein's anteroposterior semi-axis shrinks linearly and the walls touch at p = 0.6; an artery
   indents 10 % at p = 1 and pulses; a clot's cross-section never changes and the wall
   collapses onto it. The deformation applies to the LUMEN, the wall follows, the neighbours
   are untouched. Pressure falls off with distance along the limb from the footprint, so the
   vein collapses under the probe and not 5 cm away. Exposes TEE.Leg (and TEE.Body). */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;

  /* ---------- materials ---------- */
  /* 8–28 are body.js's numbers, kept identical so echo.js's shared grey table still applies
     to skin, fat, muscle, bone, shadow, blood and fluid. 29+ are this app's. */
  MAT.AIR = 8; MAT.BONE = 9; MAT.SOFT = 10; MAT.DIAPH = 11; MAT.SHADOW = 12;
  MAT.FLUID = 13; MAT.FLUIDB = 14; MAT.SOLID = 15; MAT.PANC = 16; MAT.GBRIGHT = 17; MAT.GDARK = 18;
  MAT.FATR = 19; MAT.MUSCLE = 20; MAT.FAT = 21; MAT.RFAT = 22;
  MAT.KCORTEX = 23; MAT.KSINUS = 24; MAT.SPLEEN = 25; MAT.PFAT = 26; MAT.UTERUS = 27; MAT.PROST = 28;
  MAT.VWALL = 29;      // vein wall — thin, bright; a collapsed vein is nothing but this
  MAT.AWALL = 30;      // artery wall — bright, thicker
  MAT.CLOTF = 31;      // faint thrombus
  MAT.CLOTB = 32;      // bright (older) thrombus
  MAT.NERVE = 33;      // honeycomb of fascicles
  MAT.NODEC = 34;      // lymph-node cortex, hypoechoic
  MAT.TENDON = 35;     // hamstring / sartorius tendon, bright fibrillar
  MAT.LMUSC = 36;      // limb muscle. NOT echo.js's MAT.MUSCLE, whose shade rule carries a
                       // sine keyed to the body's anterior axis (tuned for the abdominal
                       // rectus) that draws diagonal corduroy across a thigh.

  function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
  var S = {};
  ['SKIN', 'FAT', 'MUSCLE', 'TENDON', 'FEMUR', 'TIBIA', 'SHADOW', 'SOFT',
    'CFV', 'CFV_W', 'CFA', 'CFA_W', 'GSV', 'GSV_W', 'SFA', 'SFA_W', 'PFA', 'PFA_W', 'PERF', 'PERF_W',
    'FV', 'FV_W', 'DFV', 'DFV_W', 'POPV', 'POPV_W', 'POPA', 'POPA_W',
    'CLOT', 'VALVE', 'NERVE', 'NODE', 'NODE_H', 'CYST', 'SEC'].forEach(function (s) { S[s] = sid(s); });
  var NM = A.NAMES;
  NM.SKIN = 'Skin'; NM.FAT = 'Fat'; NM.MUSCLE = 'Muscle'; NM.TENDON = 'Tendon'; NM.FEMUR = 'Femur'; NM.TIBIA = 'Tibia';
  NM.CFV = 'CFV'; NM.CFA = 'CFA'; NM.GSV = 'GSV'; NM.SFA = 'SFA'; NM.PFA = 'Deep femoral a'; NM.PERF = 'Perforator v';
  NM.FV = 'Femoral v'; NM.DFV = 'Deep femoral v'; NM.POPV = 'Popliteal v'; NM.POPA = 'Popliteal a';
  NM.CLOT = 'Thrombus'; NM.VALVE = 'Valve'; NM.NERVE = 'Femoral n'; NM.NODE = 'Lymph node'; NM.NODE_H = 'Hilum';
  NM.CYST = "Baker's cyst"; NM.SEC = 'Echo contrast';

  /* greys. echo.js loads AFTER this file, so its BASE/TEX tables do not exist yet; windows.js
     (which loads after echo.js) calls registerGreys(). */
  function registerGreys() {
    var E = TEE.Echo; if (!E) return false;
    function m(k, base, tex) { E.BASE[k] = base; E.TEX[k] = tex; }
    m(MAT.VWALL, 0.72, 0.18); m(MAT.AWALL, 0.84, 0.16);
    m(MAT.CLOTF, 0.22, 0.40); m(MAT.CLOTB, 0.50, 0.30);
    m(MAT.NERVE, 0.58, 0.55); m(MAT.NODEC, 0.20, 0.25); m(MAT.TENDON, 0.76, 0.35);
    m(MAT.LMUSC, 0.33, 0.55);
    ['CFV', 'CFA', 'GSV', 'SFA', 'PFA', 'PERF', 'FV', 'DFV', 'POPV', 'POPA', 'CLOT', 'VALVE',
      'NERVE', 'NODE', 'CYST', 'SEC', 'FEMUR', 'TIBIA', 'MUSCLE', 'FAT', 'TENDON'].forEach(function (s) {
        if (E.LABELLED.indexOf(s) < 0) E.LABELLED.push(s);
      });
    return true;
  }

  /* ---------- locked numbers and tunables (SPEC §1, §4) ---------- */
  var K = {
    X0: -12, X_OFF: 75, Z_CREASE: -412,          // leg frame -> body frame  ⟨tune⟩
    SKIN: 2,                                     // mm
    FAT: { normal: 12, deep: 26 },               // subcutaneous fat by habitus  ⟨tune⟩
    DEEP_DROP: 18,                               // deep habitus also sinks the vessels this far  ⟨tune⟩
    /* limb cross-section: [z, semi-axis lateral, semi-axis anteroposterior, axis x] */
    LIMB: [[40, 66, 74, 2], [0, 62, 70, 0], [-120, 56, 62, -6], [-260, 48, 52, -13],
      [-350, 46, 50, -17], [-400, 50, 53, -18], [-440, 46, 49, -18], [-490, 43, 47, -18]],
    COLLAPSE: 0.6,          // pressure at which a normal vein's walls touch  ⟨tune⟩ (SPEC dec. 7)
    ADEQUATE: 0.7,          // pressure at which the artery is indented enough for a clip to count (SPEC dec. 8)
    ART_INDENT: 0.10,       // artery AP indentation at p = 1  ⟨tune⟩
    PULSE: 0.05,            // artery radius change, fraction  ⟨tune⟩
    VEIN_WIDEN: 0.30,       // vein widens this fraction laterally at p = 1  ⟨tune⟩
    REST_WARN: 0.2,         // resting pressure above this earns "release the resting pressure"
    PRESS_MM: 15,           // full pressure sinks the probe this far into the limb  ⟨tune⟩
    SIGMA: 18,              // mm: beyond the footprint, pressure falls as exp(-(dz/SIGMA)^2)  ⟨tune⟩
    ELEV: 5,                // mm: the linear array's elevational (out-of-plane) face width  ⟨tune⟩
    WALL_V: 0.5, WALL_A: 0.9,   // wall thickness, mm  ⟨tune⟩
    VALVE_T: 0.5,               // valve leaflet thickness, mm  ⟨tune⟩
    FEMUR_R: 15, CONDYLE: [24, 22, 20], TIB_R: 22    // ⟨tune⟩
  };

  /* ---------- small helpers ---------- */
  function lerpTable(tab, z, i0, i1) {             // piecewise-linear in the table's z (column 0, descending)
    var n = tab.length, a, b, t, k;
    if (z >= tab[0][0]) { a = tab[0]; t = 0; b = a; }
    else if (z <= tab[n - 1][0]) { a = tab[n - 1]; t = 0; b = a; }
    else {
      for (k = 0; k < n - 1; k++) if (z <= tab[k][0] && z >= tab[k + 1][0]) break;
      a = tab[k]; b = tab[k + 1]; t = (a[0] - z) / (a[0] - b[0]);
    }
    var out = [];
    for (k = i0; k <= i1; k++) out.push(a[k] + (b[k] - a[k]) * t);
    return out;
  }
  function segDist(pts, x, y, z) {                 // distance to a polyline
    var best = 1e9, i;
    for (i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      var px = x - a[0], py = y - a[1], pz = z - a[2], q = dx * dx + dy * dy + dz * dz;
      var t = q ? (px * dx + py * dy + pz * dz) / q : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (d < best) best = d;
    }
    return best;
  }

  /* ---------- the limb ---------- */
  var HAB = 'normal';
  function limbAt(z) { var v = lerpTable(K.LIMB, z, 1, 3); return { ax: v[0], ay: v[1], cx: v[2] }; }
  function fatT() { return K.FAT[HAB] || K.FAT.normal; }
  function vesselDrop() { return HAB === 'deep' ? K.DEEP_DROP : 0; }
  /* scaled radius of the limb's ellipse: 1 on the skin */
  function limbQ(lx, ly, lz) {
    var L = limbAt(lz), dx = (lx - L.cx) / L.ax, dy = ly / L.ay;
    return Math.sqrt(dx * dx + dy * dy);
  }
  /* depth below the skin along the ray from the limb's axis (mm, > 0 inside) */
  function limbDepth(lx, ly, lz) {
    var L = limbAt(lz), q = limbQ(lx, ly, lz);
    if (q >= 1) return -1;
    var r = Math.hypot(lx - L.cx, ly);
    return q > 1e-6 ? r * (1 / q - 1) : Math.min(L.ax, L.ay);
  }

  /* ---------- vessels ---------- */
  /* nodes: [z, cx, cy, a, b] descending in z. kind 'vein' | 'artery'. */
  /* nodes MUST be ordered from the highest z downward: sectionAt() and lerpTable() both
     assume it, and a table written the other way round silently makes the vessel vanish. */
  function vessel(sidName, kind, nodes, opt) {
    opt = opt || {};
    if (nodes[0][0] < nodes[nodes.length - 1][0]) throw new Error('leg.js: ' + sidName + ' nodes are not in descending z');
    return {
      sid: sidName, i: S[sidName], iw: S[sidName + '_W'], kind: kind,
      z0: nodes[0][0], z1: nodes[nodes.length - 1][0], nodes: nodes,
      wall: kind === 'artery' ? K.WALL_A : K.WALL_V,
      compliant: opt.rigid ? false : true, drop: opt.drop !== false
    };
  }
  var VES = [
    vessel('CFA', 'artery', [[20, 8, 48, 4.6, 4.6], [-20, 7, 45, 4.6, 4.6], [-50, 6, 43, 4.5, 4.5]]),
    vessel('CFV', 'vein', [[20, -4, 46, 6.2, 6.2], [-20, -5, 44, 6.1, 6.1], [-50, -6, 42, 5.9, 5.9], [-72, -7, 41, 5.7, 5.7]]),
    vessel('GSV', 'vein', [[-29, -11, 46, 2.9, 2.9], [-33, -13, 48, 2.9, 2.9], [-40, -16, 50, 2.8, 2.8],
      [-50, -22, 53, 2.6, 2.6], [-70, -30, 57, 2.4, 2.4], [-100, -34, 58, 2.2, 2.2], [-140, -36, 56, 2.1, 2.1]]),
    /* below the femoral triangle the bundle runs down the MEDIAL thigh, roofed by sartorius,
       into the adductor canal, and only swings back toward the midline at the hiatus */
    vessel('SFA', 'artery', [[-50, 6, 43, 4.2, 4.2], [-120, 0, 36, 4.1, 4.1], [-200, -10, 30, 3.9, 3.9],
      [-280, -20, 24, 3.8, 3.8], [-330, -24, 16, 3.6, 3.6], [-362, -20, -10, 3.4, 3.4]]),
    vessel('PFA', 'artery', [[-50, 6, 43, 3.4, 3.4], [-62, 10, 38, 3.3, 3.3], [-80, 14, 32, 3.2, 3.2], [-120, 18, 24, 3.0, 3.0], [-160, 20, 16, 2.8, 2.8]]),
    /* the lateral perforator has to fall inside the SAME 40 mm footprint as the vein at
       point 3, so it sits just lateral and superficial to the deep femoral artery  ⟨tune⟩ */
    vessel('PERF', 'vein', [[-46, 10, 46, 1.3, 1.3], [-62, 10, 46.5, 1.6, 1.6], [-78, 11, 45.5, 1.3, 1.3]]),
    vessel('FV', 'vein', [[-72, -7, 41, 4.7, 4.7], [-120, -7, 34, 4.6, 4.6], [-200, -15, 27, 4.5, 4.5],
      [-280, -25, 20, 4.4, 4.4], [-330, -29, 11, 4.3, 4.3], [-362, -24, -16, 4.2, 4.2]]),
    vessel('DFV', 'vein', [[-72, -7, 41, 3.7, 3.7], [-100, 2, 35, 3.6, 3.6], [-140, 10, 25, 3.5, 3.5], [-180, 14, 15, 3.3, 3.3]]),
    vessel('POPA', 'artery', [[-358, -11, -12, 3.4, 3.4], [-400, -8, -24, 3.5, 3.5], [-440, -6, -26, 3.4, 3.4], [-476, -5, -26, 3.3, 3.3]]),
    vessel('POPV', 'vein', [[-358, -13, -18, 4.2, 4.2], [-400, -9, -34, 4.4, 4.4], [-440, -7, -36, 4.3, 4.3], [-476, -6, -36, 4.2, 4.2]])
  ];
  var BY = {}; VES.forEach(function (v) { BY[v.sid] = v; });

  /* the six compression points (SPEC §1 dec. 1, §6) */
  var POINTS = [
    { id: 'p1', n: 1, name: 'Common femoral vein', z: -15, win: 'groin', vein: 'CFV', art: 'CFA', req: ['CFV', 'CFA'] },
    { id: 'p2', n: 2, name: 'Saphenofemoral junction', z: -33, win: 'groin', vein: 'CFV', art: 'CFA', req: ['CFV', 'CFA', 'GSV'] },
    { id: 'p3', n: 3, name: 'Femoral artery bifurcation', z: -68, win: 'groin', vein: 'CFV', art: 'SFA', req: ['CFV', 'SFA', 'PFA', 'PERF'] },
    { id: 'p4', n: 4, name: 'Femoral vein bifurcation', z: -85, win: 'groin', vein: 'FV', art: 'SFA', req: ['FV', 'DFV', 'SFA', 'PFA'] },
    { id: 'p5', n: 5, name: 'Popliteal vein', z: -400, win: 'popliteal', vein: 'POPV', art: 'POPA', req: ['POPV', 'POPA'] },
    { id: 'p6', n: 6, name: 'Distal femoral vein', z: -300, win: 'thigh', vein: 'FV', art: 'SFA', req: ['FV', 'SFA'] }
  ];
  var PBY = {}; POINTS.forEach(function (p) { PBY[p.id] = p; });

  /* ---------- the case ---------- */
  var CASE = { leg: 'left', thrombus: 'none', extent: 40, echogenicity: 'invisible', occlusion: 'occlusive',
    mimic: 'none', gsvJunction: false, habitus: 'normal' };
  var CLOTS = [];                                  // [{ves, z0, z1, fa, fb, mat}]
  var SGN = 1;                                     // +1 left leg, -1 right

  function clotMat() {
    return CASE.echogenicity === 'bright' ? MAT.CLOTB : CASE.echogenicity === 'faint' ? MAT.CLOTF : MAT.BLOOD;
  }
  function buildClots() {
    CLOTS = [];
    var occ = CASE.occlusion !== 'non-occlusive', fa = occ ? 1.0 : 0.72, fb = occ ? 1.0 : 0.58, m = clotMat(), e = CASE.extent;
    function add(sidName, zc, len) {
      var v = BY[sidName]; if (!v) return;
      var z0 = Math.min(v.z0, zc + len / 2), z1 = Math.max(v.z1, zc - len / 2);
      if (z0 <= z1) return;
      CLOTS.push({ v: v, z0: z0, z1: z1, fa: fa, fb: fb, mat: m });
    }
    var t = CASE.thrombus;
    if (t && t !== 'none') {
      if (t === 'long') { add('CFV', -40, 90); add('FV', -85, 40); }
      else if (t === 'midfem') add('FV', -200, e);
      else if (PBY[t]) add(PBY[t].vein, PBY[t].z, e);
    }
    if (CASE.gsvJunction) CLOTS.push({ v: BY.GSV, z0: -30, z1: -75, fa: 1, fb: 1, mat: CASE.echogenicity === 'invisible' ? MAT.CLOTF : m });
    if (CASE.gsvJunction === 'junction') CLOTS.push({ v: BY.CFV, z0: -28, z1: -40, fa: 0.55, fb: 0.5, mat: MAT.CLOTF });
  }
  function clotAt(v, z) {
    for (var i = 0; i < CLOTS.length; i++) { var c = CLOTS[i]; if (c.v === v && z <= c.z0 && z >= c.z1) return c; }
    return null;
  }
  function setCase(o) {
    for (var k in o) if (o[k] !== undefined) CASE[k] = o[k];
    SGN = CASE.leg === 'right' ? -1 : 1;
    HAB = CASE.habitus === 'deep' ? 'deep' : 'normal';
    buildClots();
    return CASE;
  }
  function getCase() { var o = {}; for (var k in CASE) o[k] = CASE[k]; return o; }

  /* ---------- pressure and pulsation ---------- */
  var PRESS = 0, PZ = 0, PHZ = 3, PHASE = 0;
  /* p: 0..1 at the footprint; z0: leg-frame height of the footprint centre; halfZ: how far
     the footprint itself reaches along the limb (the tissue under the face is compressed
     evenly; only beyond the face does the pressure fall away). A linear array's face is
     `width` long by `ELEV` wide, so halfZ is ~20 mm in the long axis and ~2.5 in the short. */
  function setPress(p, z0, halfZ) {
    PRESS = p < 0 ? 0 : p > 1 ? 1 : p; PZ = z0 || 0;
    PHZ = halfZ == null ? 3 : halfZ;
  }
  function setPhase(t) { PHASE = t; }               // radians; the artery's radius follows it
  /* the local pressure a vessel feels at this height */
  function pressAt(z) {
    if (!PRESS) return 0;
    var d = Math.abs(z - PZ) - PHZ; if (d <= 0) return PRESS;
    d /= K.SIGMA; return PRESS * Math.exp(-d * d);
  }
  /* read the pressure, the footprint height AND the footprint's reach along the limb straight
     off a pose. Call this before every raster, or the vessels will be drawn at the last
     pressure set — views.js and every tool do. */
  function fromPose(pose) {
    var L = toLeg(pose.surf || pose.tip), W = TEE.TTE.WINDOWS[pose.win];
    var mx = (W && W.press) ? W.press[1] : K.PRESS_MM;
    var wid = (W && W.probe && W.probe.width) ? W.probe.width : 40;
    var halfZ = Math.abs(pose.i[2]) * wid / 2 + Math.abs(pose.t[2]) * K.ELEV / 2;
    setPress((pose.state.press || 0) / (mx || 1), L[2], halfZ);
    return PRESS;
  }
  function press() { return PRESS; }

  /* the deformed cross-section of a vessel at a height, or null outside it */
  function sectionAt(v, z) {
    if (z > v.z0 || z < v.z1) return null;
    var s = lerpTable(v.nodes, z, 1, 4), cx = s[0], cy = s[1] - vesselDrop(), a = s[2], b = s[3];
    var q = pressAt(z), a0 = a, b0 = b, c = clotAt(v, z), ca = 0, cb = 0;
    if (c) { ca = a * c.fa; cb = b * c.fb; }
    if (v.kind === 'artery') {
      var pul = 1 + K.PULSE * Math.sin(PHASE);
      a *= pul; b = b * pul * (1 - K.ART_INDENT * q);
    } else if (v.compliant) {
      /* a squashed vein widens because its lumen has to go somewhere; a lumen full of solid
         thrombus has nowhere to go, so the widening is scaled by the free fraction of the
         lumen. Without this an OCCLUDED vein grew a crescent of new lumen under pressure. */
      a = a * (1 + K.VEIN_WIDEN * (c ? 1 - c.fb : 1) * q);
      b = b * (1 - q / K.COLLAPSE);
      if (c) { if (b < cb) b = cb; }                       // the wall collapses ONTO the clot
      if (b < v.wall) b = v.wall;                          // walls touching: a bright double line
    }
    return { cx: cx, cy: cy, a: a, b: b, a0: a0, b0: b0, ca: ca, cb: cb, clot: c, q: q };
  }
  /* scaled radius inside the deformed ellipse (1 on the outer wall) */
  function vesQ(s, lx, ly) { var dx = (lx - s.cx) / s.a, dy = (ly - s.cy) / s.b; return Math.sqrt(dx * dx + dy * dy); }

  function vesselHit(lx, ly, lz) {
    for (var i = 0; i < VES.length; i++) {
      var v = VES[i], s = sectionAt(v, lz); if (!s) continue;
      if (Math.abs(lx - s.cx) > s.a + v.wall || Math.abs(ly - s.cy) > s.b + v.wall) continue;
      var q = vesQ(s, lx, ly); if (q > 1) continue;
      /* Wall = between the outer ellipse and the ellipse shrunk by `wall` in BOTH semi-axes.
         (The radial-distance approximation used for round organs elsewhere fails on a flat
         ellipse: off the centre line it reads several mm of "clearance" across a lumen only
         a fraction of a millimetre tall, so a fully collapsed vein kept a sliver of lumen and
         the compressibility ground truth of SPEC §7 would have been wrong.) */
      var ia = s.a - v.wall, ib = s.b - v.wall;
      if (ia < 0.01) ia = 0.01; if (ib < 0.01) ib = 0.01;
      var dxi = (lx - s.cx) / ia, dyi = (ly - s.cy) / ib;
      if (dxi * dxi + dyi * dyi > 1) return (v.kind === 'artery' ? MAT.AWALL : MAT.VWALL) * 256 + v.iw;
      if (s.clot && s.ca > 0) {                            // thrombus inside the lumen
        var cq = Math.hypot((lx - s.cx) / s.ca, (ly - s.cy) / s.cb);
        if (cq <= 1) return s.clot.mat * 256 + S.CLOT;
      }
      if (v.sid === 'FV' && CASE.mimic === 'valve') {      // two leaflets, thin: a filament in long axis
        if ((Math.abs(lz + 150) < K.VALVE_T || Math.abs(lz + 250) < K.VALVE_T) && Math.abs(lx - s.cx) < s.a * 0.8)
          return MAT.VWALL * 256 + S.VALVE;
      }
      if (CASE.mimic === 'sec' && (v.sid === 'CFV' || v.sid === 'FV')) return MAT.FLUIDB * 256 + S.SEC;
      return MAT.BLOOD * 256 + v.i;
    }
    return 0;
  }

  /* ---------- bone (foreground: drawn over everything, and it shadows) ---------- */
  /* polylines are [x, y, z] in the leg frame, like every other polyline in this file */
  var FEMUR = [[20, -14, 20], [14, -12, -120], [6, -10, -260], [2, -8, -370]];
  var CONDYLE = [[-396, -18, 4], [-396, 16, 4]];             // [z, x, y]: medial and lateral condyle
  var TIBIA = [[-4, -2, -432], [-4, -2, -490]];
  function boneHit(lx, ly, lz) {
    if (lz > 30 || lz < -495) return false;
    if (lz > -380 && segDist(FEMUR, lx, ly, lz) <= K.FEMUR_R) return true;
    if (lz <= -374 && lz >= -420) {
      for (var i = 0; i < CONDYLE.length; i++) {
        var c = CONDYLE[i], dx = (lx - c[1]) / K.CONDYLE[0], dy = (ly - c[2]) / K.CONDYLE[1], dz = (lz - c[0]) / K.CONDYLE[2];
        if (dx * dx + dy * dy + dz * dz <= 1) return true;
      }
    }
    if (lz <= -424 && segDist(TIBIA, lx, ly, lz) <= K.TIB_R) return true;
    return false;
  }

  /* ---------- mimics ---------- */
  function mimicHit(lx, ly, lz) {
    var m = CASE.mimic;
    if (m === 'node') {                                     // oval 15 x 8, near the saphenous junction, 1-2 cm long
      var dx = (lx + 24) / 4.2, dy = (ly - 56) / 4.0, dz = (lz + 33) / 7.5;
      var q = dx * dx + dy * dy + dz * dz;
      if (q <= 1) return (q <= 0.20 ? MAT.FATR * 256 + S.NODE_H : MAT.NODEC * 256 + S.NODE);
    }
    if (m === 'cyst') {                                     // medial popliteal fossa, superficial to the vessels
      var ex = (lx + 28) / 11, ey = (ly + 40) / 6, ez = (lz + 405) / 9;
      if (ex * ex + ey * ey + ez * ez <= 1) return MAT.FLUID * 256 + S.CYST;
      if (segDist([[-28, -40, -405], [-15, -26, -400]], lx, ly, lz) <= 2.2) return MAT.FLUID * 256 + S.CYST;
    }
    if (m === 'nerve') {                                    // honeycomb lateral to the artery at the crease
      var L = lerpTable([[20, 14, 46, 4.6, 3.0], [-40, 16, 42, 4.1, 2.8], [-90, 18, 35, 3.5, 2.5]], lz, 1, 4);
      if (lz <= 20 && lz >= -90) {
        var nx = (lx - L[0]) / L[2], ny = (ly - L[1] + vesselDrop()) / L[3];
        if (nx * nx + ny * ny <= 1) return MAT.NERVE * 256 + S.NERVE;
      }
    }
    return 0;
  }

  /* ---------- muscle compartments and tendons ---------- */
  function tendonHit(lx, ly, lz) {
    if (lz < -350 && lz > -430) {                           // hamstring tendons at the back of the knee
      if (segDist([[-30, -34, -340], [-26, -40, -400]], lx, ly, lz) <= 5) return true;
      if (segDist([[26, -32, -340], [22, -38, -400]], lx, ly, lz) <= 4.5) return true;
    }
    if (lz > -260 && lz < 10) {                             // sartorius, crossing the thigh medially
      if (segDist([[26, 44, 0], [4, 46, -120], [-16, 40, -250]], lx, ly, lz) <= 6) return true;
    }
    return false;
  }

  /* ---------- classification ---------- */
  function toLeg(p) { return [SGN * (p[0] - K.X0) - K.X_OFF, p[1], p[2] - K.Z_CREASE]; }
  function toBody(l) { return [K.X0 + SGN * (K.X_OFF + l[0]), l[1], K.Z_CREASE + l[2]]; }

  /* foreground: bone lies over everything, exactly as ribs do in body.js */
  function foreground(bx, by, bz) {
    var lz = bz - K.Z_CREASE; if (lz > 30 || lz < -495) return 0;
    var lx = SGN * (bx - K.X0) - K.X_OFF;
    if (limbQ(lx, by, lz) > 1) return 0;
    return boneHit(lx, by, lz) ? MAT.BONE * 256 + (lz <= -424 ? S.TIBIA : S.FEMUR) : 0;
  }

  function classify(bx, by, bz, boneDone) {
    var lz = bz - K.Z_CREASE; if (lz > 30 || lz < -495) return 0;
    var lx = SGN * (bx - K.X0) - K.X_OFF, ly = by;
    var d = limbDepth(lx, ly, lz); if (d < 0) return 0;         // outside the limb
    if (!boneDone && boneHit(lx, ly, lz)) return MAT.BONE * 256 + (lz <= -424 ? S.TIBIA : S.FEMUR);
    var c = vesselHit(lx, ly, lz); if (c) return c;             // vessels are never carved by anything
    c = mimicHit(lx, ly, lz); if (c) return c;
    if (d <= K.SKIN) return MAT.SOFT * 256 + S.SKIN;
    if (d <= K.SKIN + fatT()) return MAT.FAT * 256 + S.FAT;
    if (tendonHit(lx, ly, lz)) return MAT.TENDON * 256 + S.TENDON;
    /* the femoral triangle and the adductor canal are fat-filled, so the vessels sit in fat,
       not in muscle: a lens of fat around the vessel bundle down the front of the thigh */
    if (lz > -300 && ly > 0) {
      var a = BY.CFA, f = sectionAt(BY.CFV, lz) || sectionAt(BY.FV, lz);
      if (f && Math.hypot((lx - f.cx) / 20, (ly - f.cy) / 14) <= 1) return MAT.FAT * 256 + S.FAT;
    }
    return MAT.LMUSC * 256 + S.MUSCLE;
  }

  /* ---------- the surface, for tte.js ---------- */
  /* Windows are patches AROUND the limb: W.phi0 = the window's centre line in degrees from
     the ANTERIOR midline of the limb (positive toward the patient's left in the leg frame,
     i.e. laterally on the left leg), u = arc length from that line, v = leg-frame z. */
  function surfaceAt(phi, lz) {
    var L = limbAt(lz), dx = L.ax * Math.sin(phi), dy = L.ay * Math.cos(phi);
    var lp = [L.cx + dx, dy, lz];
    /* inward normal of the ellipse, in the leg frame, then into the body frame */
    var gx = dx / (L.ax * L.ax), gy = dy / (L.ay * L.ay), n = V.norm([-gx, -gy, 0]);
    return { p: toBody(lp), n: [SGN * n[0], n[1], 0], t: [0, 0, 1], phi: phi };
  }
  function surface(u, v, W) {
    if (v > 30 || v < -495) return null;
    var phi = (W && W.phi0 ? W.phi0 : 0) * V.DEG, L = limbAt(v), s = 0, step = 1;
    var arc = Math.abs(u), dir = u >= 0 ? 1 : -1;
    while (s < arc) {                                        // walk the ellipse in 1 mm steps
      var r = Math.hypot(L.ax * Math.cos(phi), L.ay * Math.sin(phi)), ds = Math.min(step, arc - s);
      phi += dir * ds / r; s += ds;
    }
    return surfaceAt(phi, v);
  }

  var POS = 'supine';
  function setPosition(p) { POS = p || 'supine'; }
  function position() { return POS; }

  /* ---------- measurement, for verify.js and the answer key ---------- */
  /* lumen and wall areas per vessel straight out of a raster's per-sid counts (cm²). The
     LUMEN count is the ground truth for compressibility: a fully collapsed vein is all wall
     and has zero lumen, while Echo.areas() folds the wall back in and would not show it. */
  function areasOf(r) {
    var a = r.px * r.px / 100, out = {};
    VES.forEach(function (v) { out[v.sid] = { lumen: r.cnt[v.i] * a, wall: r.cnt[v.iw] * a }; });
    out.CLOT = r.cnt[S.CLOT] * a;
    out.SEC = r.cnt[S.SEC] * a;
    return out;
  }
  /* was the thrombus an ECHODENSITY, or invisible (isoechoic with blood)? counted by material */
  function clotVisible(r) {
    var n = 0;
    for (var k = 0; k < r.codes.length; k++) {
      if ((r.codes[k] & 255) !== S.CLOT) continue;
      var m = r.codes[k] >> 8; if (m === MAT.CLOTF || m === MAT.CLOTB) n++;
    }
    return n * r.px * r.px / 100;
  }

  /* ---------- traces: numbers before pictures (SPEC §4, handout §8.1) ---------- */
  function traceVessels(log, step) {
    log = log || console.log; step = step || 10;
    log('--- down the limb, leg frame (mm). depth = below the nearest skin, anterior unless the vessel is posterior ---');
    log('   z   limb ax/ay   ' + VES.map(function (v) { return v.sid.padEnd(13); }).join(''));
    for (var z = 0; z >= -480; z -= step) {
      var L = limbAt(z), row = String(z).padStart(5) + '  ' + L.ax.toFixed(0) + '/' + L.ay.toFixed(0) + '  cx' + L.cx.toFixed(0).padStart(4) + '  ';
      VES.forEach(function (v) {
        var s = sectionAt(v, z);
        if (!s) { row += ''.padEnd(13); return; }
        var dep = s.cy >= 0 ? (limbAt(z).ay - s.cy) : (limbAt(z).ay + s.cy);
        row += (('x' + s.cx.toFixed(0) + ' d' + Math.abs(dep).toFixed(0) + ' ø' + (2 * s.a).toFixed(1))).padEnd(13);
      });
      log(row);
    }
  }
  function traceRay(log, lz, phiDeg) {
    log = log || console.log;
    var s = surfaceAt((phiDeg || 0) * V.DEG, lz), p = s.p, n = s.n, out = [], last = null;
    for (var t = 0; t < 70; t += 0.25) {
      var c = classify(p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t, false);
      var name = c ? (SIDS[c & 255] + '/' + (c >> 8)) : 'void';
      if (name !== last) { out.push(t.toFixed(1) + ' ' + name); last = name; }
    }
    log('ray z=' + lz + ' phi=' + (phiDeg || 0) + '°: ' + out.join('  |  '));
  }
  function tracePoints(log) {
    log = log || console.log;
    log('--- the six points, at rest ---');
    POINTS.forEach(function (pt) {
      var v = sectionAt(BY[pt.vein], pt.z), a = sectionAt(BY[pt.art], pt.z);
      if (!v || !a) { log(pt.id + ' ' + pt.name + ': MISSING ' + (v ? pt.art : pt.vein)); return; }
      var L = limbAt(pt.z), front = v.cy >= 0;
      log(pt.id + ' n' + pt.n + ' ' + pt.name.padEnd(28) + ' z' + String(pt.z).padStart(5) +
        '  vein x' + v.cx.toFixed(1).padStart(6) + ' y' + v.cy.toFixed(1).padStart(6) + ' ø' + (2 * v.a).toFixed(1) +
        '  art x' + a.cx.toFixed(1).padStart(6) + ' y' + a.cy.toFixed(1).padStart(6) + ' ø' + (2 * a.a).toFixed(1) +
        '  vein is ' + (v.cx < a.cx ? 'MEDIAL' : 'lateral') + ' and ' +
        (front ? (v.cy < a.cy ? 'deeper' : 'shallower') : (v.cy < a.cy ? 'deeper(post)' : 'superficial(post)')) +
        '  depth ' + (front ? (L.ay - v.cy) : (L.ay + v.cy)).toFixed(0) + ' mm from the ' + (front ? 'front' : 'back'));
    });
  }
  /* the pressure ladder: the lumen area a vessel SHOULD have, by design, at each pressure */
  function ladder(log, ptId) {
    log = log || console.log;
    var pt = PBY[ptId || 'p1'], v = BY[pt.vein], a = BY[pt.art];
    log('pressure ladder at ' + pt.id + ' (' + pt.name + '), design areas in mm²');
    log('   p     vein a×b        vein area   artery b   artery indent');
    for (var p = 0; p <= 1.0001; p += 0.1) {
      setPress(p, pt.z);
      var s = sectionAt(v, pt.z), sa = sectionAt(a, pt.z), s0 = (function () { setPress(0, pt.z); var q = sectionAt(a, pt.z); setPress(p, pt.z); return q; })();
      log('  ' + p.toFixed(1) + '  ' + s.a.toFixed(2) + '×' + s.b.toFixed(2) + '   ' +
        (Math.PI * s.a * s.b).toFixed(1).padStart(9) + '   ' + sa.b.toFixed(2).padStart(8) + '   ' +
        (100 * (1 - sa.b / s0.b)).toFixed(1).padStart(6) + ' %');
    }
    setPress(0, pt.z);
  }

  var Leg = TEE.Leg = {
    K: K, S: S, VES: VES, BY: BY, POINTS: POINTS, PBY: PBY,
    setCase: setCase, getCase: getCase, setPress: setPress, setPhase: setPhase, fromPose: fromPose, press: press, pressAt: pressAt,
    sectionAt: sectionAt, limbAt: limbAt, toLeg: toLeg, toBody: toBody, sgn: function () { return SGN; },
    areasOf: areasOf, clotVisible: clotVisible, registerGreys: registerGreys,
    /* the skeleton, for legui.js: the drawing is generated from the SAME numbers as the
       images, so it can never disagree with them and follows every ⟨tune⟩ change */
    BONE: { FEMUR: FEMUR, CONDYLE: CONDYLE, TIBIA: TIBIA, R: K.FEMUR_R, CR: K.CONDYLE, TR: K.TIB_R },
    traceVessels: traceVessels, traceRay: traceRay, tracePoints: tracePoints, ladder: ladder,
    /* the engine's Body interface */
    P: K, classify: classify, foreground: foreground, surface: surface, surfaceAt: surfaceAt,
    setPosition: setPosition, position: position
  };
  TEE.Body = Leg;
  A.setBackground(classify); A.setForeground(foreground);
  buildClots();
})(typeof window !== 'undefined' ? window : globalThis);
