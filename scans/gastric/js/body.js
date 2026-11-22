/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* body.js — torso wall, ribs, sternum, lungs, diaphragm, liver, spine.

   Inherited from the POCUS cardiac simulator and extended for the gastric simulator:
   the lumbar spine comes forward below the costal margin, the liver is split into a right
   lobe and a thinner left lobe that lies over the antrum, and the abdominal organs of
   gastric.js are classified here, between the thoracic cavity and the liver.

   The heart in anatomy.js is fixed in the body frame; the torso is authored in a torso
   frame = body frame + (dx, dy). In this app the torso never moves (patient position is
   handled by gastric.js, which shifts the stomach), so the two frames coincide, but the
   plumbing is kept so the cardiac model still reads correctly. Body.classify() takes
   BODY-frame coordinates. Exposes TEE.Body. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;

  /* ---------- materials beyond the heart's ---------- */
  MAT.AIR = 8; MAT.BONE = 9; MAT.SOFT = 10; MAT.DIAPH = 11; MAT.SHADOW = 12;
  MAT.FLUID = 13; MAT.FLUIDB = 14; MAT.SOLID = 15; MAT.PANC = 16; MAT.GBRIGHT = 17; MAT.GDARK = 18;
  MAT.FATR = 19; MAT.MUSCLE = 20; MAT.FAT = 21;

  function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
  var I_SKIN = sid('SKIN'), I_FAT = sid('FAT'), I_MUSC = sid('MUSCLE'), I_RIB = sid('RIB'),
    I_STER = sid('STERNUM'), I_LUNG = sid('LUNG'), I_DIA = sid('DIAPHRAGM'), I_HEPV = sid('HEPV'),
    I_SHAD = sid('SHADOW'), I_SOFT = sid('SOFT'), I_SPINE = sid('SPINE');
  var I_LIVER = SIDX.LIVER;

  /* ---------- tunable geometry (torso frame, mm) ---------- */
  var P = {
    X0: -12, YC: -12, AX: 160, BY: 118,          // midline; torso ellipse centre and semi-axes
    dSkin: 3, dFat: 9, dMusc: 21,                // wall layer depths from the surface
    sternHalf: 15, sternTop: 105, xiphoid: -62, sternDeep: 23,
    ribZ0: 75, ribPitch: 30, ribN: 6, ribHalf: 5, ribSlope: 0.35, ribDeep: 19,
    costalSlope: 0.62,                           // costal margin falls this fast laterally
    diaBase: -56, diaRise: 30, diaPeak: -60, diaWidth: 2400, diaHalf: 3.5,  // asymmetric diaphragm
    lungTop: 150,
    medHalf: 15, medZmin: -55,                   // midline mediastinum (no lung)
    notchPS: { x: [-4, 46], z: [-30, 48], y: 12 },   // parasternal cardiac notch
    notchAP: { x: [26, 82], z: [-62, -8], y: 45 },   // apical cardiac notch
    liver: { c: [-48, 15, -84], r: [92, 75, 58] },   // right lobe (and the dome under the heart)
    liverL: { c: [4, 62, -92], r: [74, 22, 48] },    // left lobe: a flat wedge whose tip lies over the antrum
    liverSplitX: -20, liverSplitZ: -62,              // below the costal margin, right lobe only right of this
    // v0.5: the gastric bed is a smooth concave sweep, not a square notch. In the x–z plane the
    // liver keeps what lies OUTSIDE a quarter-ellipse cornered at (notch.x, notch.z) with radii
    // (ax, az), which meets the z = liverSplitZ edge and the x = liverSplitX edge tangentially.
    // Deep to fillY the sweep shrinks toward the old corner (radii grow with fade·(fillY−y)²),
    // so the retroperitoneal vessels stay clear of liver.
    liverNotch: { x: 37, z: -139, ax: 57, az: 77, fillY: 24, fade: 0.16 },
    spineHalf: 18, spineFront: -70, spineBack: -112, spinePitch: 30, spineDisc: 4,
    lumbarFront: -40, lumbarHalf: 24, lumbarZ: [-75, -125],   // the spine comes forward below the ribs
    decub: [0, 0]                                // torso offset when rolled — unused in this app
  };

  var OFF = [0, 0], POS = 'supine';
  function setPosition(p) { POS = (p === 'rld' || p === 'decubitus') ? p : 'supine'; OFF = [0, 0]; }
  function position() { return POS; }

  /* ---------- torso surface (torso frame) ---------- */
  function skinY(x) {                              // anterior surface at this x, or null off-torso
    var q = (x - P.X0) / P.AX; if (Math.abs(q) >= 0.995) return null;
    return P.YC + P.BY * Math.sqrt(1 - q * q);
  }
  function inwardN(x) {                            // unit inward normal of the anterior surface
    var gx = 2 * (x - P.X0) / (P.AX * P.AX), gy = 2 * (skinY(x) - P.YC) / (P.BY * P.BY);
    return V.norm([-gx, -gy, 0]);
  }
  /* skin point and inward normal in BODY coordinates */
  function surface(x, z) {
    var y = skinY(x); if (y == null) return null;
    var n = inwardN(x);
    return { p: [x - OFF[0], y - OFF[1], z], n: n, t: [0, 0, 1] };   // t = cranial tangent
  }

  function costalMargin(dx) { return P.xiphoid - P.costalSlope * Math.abs(dx); }
  function diaZ(dx) {                               // right hemidiaphragm ~-26, central tendon ~-49, left ~-56
    var t = dx - P.diaPeak;
    return P.diaBase + P.diaRise * Math.exp(-t * t / P.diaWidth);
  }
  /* lumbar lordosis: the front of the vertebral bodies moves forward below the costal margin */
  function spineFront(z) {
    var z0 = P.lumbarZ[0], z1 = P.lumbarZ[1];
    if (z >= z0) return P.spineFront; if (z <= z1) return P.lumbarFront;
    return P.spineFront + (P.lumbarFront - P.spineFront) * (z0 - z) / (z0 - z1);
  }
  function spineHalfAt(z) { return z < P.lumbarZ[1] ? P.lumbarHalf : z > P.lumbarZ[0] ? P.spineHalf : P.spineHalf + (P.lumbarHalf - P.spineHalf) * (P.lumbarZ[0] - z) / (P.lumbarZ[0] - P.lumbarZ[1]); }

  function inBox(b, x, y, z) { return x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1] && y >= b.y; }

  function liverTopZ(x, y) {                                   // upper surface of the liver at this (x,y)
    var c = P.liver.c, r = P.liver.r;
    var t = 1 - ((x - c[0]) / r[0]) * ((x - c[0]) / r[0]) - ((y - c[1]) / r[1]) * ((y - c[1]) / r[1]);
    return t <= 0 ? -1e9 : c[2] + r[2] * Math.sqrt(t);
  }
  function inEll(E, x, y, z) {
    var c = E.c, r = E.r, a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
    return a * a + b * b + d * d <= 1;
  }
  /* liver = right lobe (the big ellipsoid, but below the costal margin only to the right of
     liverSplitX) + the left lobe wedge that crosses the midline over the antrum */
  function insideLiver(x, y, z) {
    if (inEll(P.liverL, x, y, z)) return true;
    if (!inEll(P.liver, x, y, z)) return false;
    if (z >= P.liverSplitZ || x <= P.liverSplitX) return true;
    // the gastric bed (v0.5): a concave sweep in place of the two perpendicular cuts
    var N = P.liverNotch, s = y >= N.fillY ? 0 : N.fade * (N.fillY - y) * (N.fillY - y);
    var dx = (x - N.x) / (N.ax + s), dz = (z - N.z) / (N.az + s);
    return dx * dx + dz * dz >= 1;
  }

  /* hepatic veins: fan out almost flat just below the diaphragm, in the plane perpendicular
     to the IVC. Built from the IVC axis so they stay coplanar if the vessel moves. */
  var IVCJ = A.L.IVC_J, IVCD = A.L.IVC_D, HV_H = V.lerp(IVCJ, IVCD, 0.6);
  var HV_AX = V.norm(V.sub(IVCD, IVCJ));
  var HV_E1 = V.perp([1, 0, 0], HV_AX);            // patient's left-right, within the plane
  var HV_E2 = V.norm(V.cross(HV_AX, HV_E1));       // posterior-cranial, completes the plane
  function hvEnd(a, b, len) {
    return V.add(HV_H, V.mul(V.norm(V.add(V.mul(HV_E1, a), V.mul(HV_E2, b))), len));
  }
  var HVS = [[HV_H, hvEnd(-1, 0.3, 66)],           // right, toward the right lobe
    [HV_H, hvEnd(-0.4, -0.92, 58)],                // middle, in the interlobar fissure
    [HV_H, hvEnd(0.88, -0.45, 52)]];               // left, crossing toward the midline

  function insideHV(x, y, z) {
    for (var i = 0; i < HVS.length; i++) {
      var a = HVS[i][0], b = HVS[i][1];
      var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      var px = x - a[0], py = y - a[1], pz = z - a[2];
      var t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
      var r = 7.0 - 3.2 * t;
      if (ex * ex + ey * ey + ez * ez <= r * r) return true;
    }
    return false;
  }

  /* Rib, sternum and spine, torso-frame input. Returned as a FOREGROUND material: the
     ribcage lies over the heart, so it must be tested before the heart parts or the beam
     passes through bone as if it were not there. */
  function boneAt(x, y, z, dx, depth) {
    // vertebral bodies, posterior: the landmark behind the aorta
    var sf = spineFront(z);
    if (Math.abs(dx) <= spineHalfAt(z) && y <= sf && y >= sf - (P.spineFront - P.spineBack) &&
      ((z % P.spinePitch) + P.spinePitch) % P.spinePitch > P.spineDisc) return MAT.BONE * 256 + I_SPINE;
    if (y - P.YC <= -30) return 0;                            // only the imaged anterior aspect
    if (depth >= P.dFat && depth <= P.sternDeep && Math.abs(dx) <= P.sternHalf &&
      z >= P.xiphoid && z <= P.sternTop) return MAT.BONE * 256 + I_STER;
    if (depth >= P.dFat && depth <= P.ribDeep && Math.abs(dx) > P.sternHalf && z >= costalMargin(dx)) {
      var slope = P.ribSlope * Math.abs(dx);
      for (var k = 0; k < P.ribN; k++) {
        if (Math.abs(z - (P.ribZ0 - k * P.ribPitch - slope)) <= P.ribHalf) return MAT.BONE * 256 + I_RIB;
      }
    }
    return 0;
  }

  /* radial depth below the skin for a torso-frame point; robust at the ellipse centre */
  function depthOf(dx, dy) {
    var qx = dx / P.AX, qy = dy / P.BY, q2 = qx * qx + qy * qy;
    if (q2 >= 1) return -1;
    var q = Math.sqrt(q2);
    if (q < 1e-3) return P.BY;
    return (1 / q - 1) * Math.hypot(dx, dy);
  }

  function foreground(bx, by, bz) {
    var x = bx + OFF[0], y = by + OFF[1], z = bz;
    var dx = x - P.X0, dy = y - P.YC, depth = depthOf(dx, dy);
    if (depth < 0) return 0;
    return boneAt(x, y, z, dx, depth);
  }

  /* abdominal organs (gastric.js) are classified between the thoracic cavity and the liver */
  var ABD_FN = null;
  function setAbdomen(fn) { ABD_FN = fn; }

  /* ---------- classification (BODY-frame input) ---------- */
  function classify(bx, by, bz, boneDone) {
    var x = bx + OFF[0], y = by + OFF[1], z = bz;
    var dx = x - P.X0, dy = y - P.YC, depth = depthOf(dx, dy);
    if (depth < 0) return 0;                                  // outside the body

    if (!boneDone) { var bn = boneAt(x, y, z, dx, depth); if (bn) return bn; }
    if (depth <= P.dSkin) return MAT.SOFT * 256 + I_SKIN;
    if (depth <= P.dFat) return MAT.FAT * 256 + I_FAT;
    if (depth <= P.dMusc) return MAT.MUSCLE * 256 + I_MUSC;

    var floorZ = Math.max(diaZ(dx), liverTopZ(x, y));          // the diaphragm drapes over the liver dome
    if (Math.abs(z - floorZ) <= P.diaHalf) return MAT.DIAPH * 256 + I_DIA;

    if (z > floorZ) {                                          // thoracic cavity
      var med = Math.abs(dx) <= P.medHalf && z >= P.medZmin;
      if (!med && z < P.lungTop && !inBox(P.notchPS, x, y, z) && !inBox(P.notchAP, x, y, z))
        return MAT.AIR * 256 + I_LUNG;
      return MAT.SOFT * 256 + I_SOFT;
    }
    if (ABD_FN) { var g = ABD_FN(x, y, z); if (g) return g; }  // stomach, pancreas, vessels, pitfalls
    if (insideHV(bx, by, bz)) return MAT.BLOOD * 256 + I_HEPV;  // veins authored in body frame
    if (insideLiver(x, y, z)) return MAT.LIVER * 256 + I_LIVER;
    return MAT.SOFT * 256 + I_SOFT;
  }

  TEE.Body = {
    P: P, classify: classify, foreground: foreground, boneAt: boneAt, surface: surface, skinY: skinY, inwardN: inwardN,
    costalMargin: costalMargin, diaZ: diaZ, spineFront: spineFront, depthOf: depthOf, insideLiver: insideLiver,
    setPosition: setPosition, position: position, setAbdomen: setAbdomen,
    offset: function () { return OFF; },
    SID: { RIB: I_RIB, STERNUM: I_STER, LUNG: I_LUNG, DIAPHRAGM: I_DIA, HEPV: I_HEPV, SHADOW: I_SHAD, LIVER: I_LIVER, SPINE: I_SPINE }
  };

  /* ---------- names for labels ---------- */
  A.NAMES.LUNG = 'Lung'; A.NAMES.RIB = 'Rib'; A.NAMES.STERNUM = 'Sternum';
  A.NAMES.DIAPHRAGM = 'Diaphragm'; A.NAMES.HEPV = 'Hepatic v'; A.NAMES.LIVER = 'Liver';
  A.NAMES.SKIN = 'Skin'; A.NAMES.FAT = 'Fat'; A.NAMES.MUSCLE = 'Muscle'; A.NAMES.SOFT = 'Soft tissue';
  A.NAMES.SHADOW = 'Shadow'; A.NAMES.SPINE = 'Vertebra';
})(typeof window !== 'undefined' ? window : globalThis);

/* register as the background material provider for anatomy.classify */
(function (G) { G.TEE.Anatomy.setBackground(G.TEE.Body.classify); G.TEE.Anatomy.setForeground(G.TEE.Body.foreground); })(typeof window !== 'undefined' ? window : globalThis);
