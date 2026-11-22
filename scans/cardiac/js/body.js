/* body.js — torso wall, ribs, sternum, lungs, diaphragm, liver and hepatic veins.
   © 2026 POCUS Bedside Simulator contributors

   The heart in anatomy.js is fixed in the body frame. The TORSO is what moves when the
   patient is rolled: in left lateral decubitus the heart falls anteriorly and to the
   patient's left, which is identical to the torso shifting posteriorly and to the right
   around a stationary heart. That keeps ONE heart model (rule 2 of the original app) and one set
   of body solids; only a two-number offset changes.

     torso frame  = body frame + (dx, dy, 0)      dx,dy = 0 supine

   Everything in P below is authored in the torso frame. Body.classify() takes BODY-frame
   coordinates and converts internally, so callers never see the offset.

   Acoustic windows exist where lung is absent between skin and heart: the cardiac notch
   boxes. Ribs are modelled on top of the notch, so the learner must still aim into an
   intercostal space. Exposes TEE.Body. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;

  /* ---------- new materials ---------- */
  MAT.AIR = 8; MAT.BONE = 9; MAT.SOFT = 10; MAT.DIAPH = 11; MAT.SHADOW = 12; MAT.RFAT = 13;

  function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
  var I_SKIN = sid('SKIN'), I_FAT = sid('FAT'), I_MUSC = sid('MUSCLE'), I_RIB = sid('RIB'),
    I_STER = sid('STERNUM'), I_LUNG = sid('LUNG'), I_DIA = sid('DIAPHRAGM'), I_HEPV = sid('HEPV'),
    I_SHAD = sid('SHADOW'), I_SOFT = sid('SOFT'), I_SPINE = sid('SPINE'), I_STOM = sid('STOMACH'), I_RFAT = sid('RFAT');
  var I_LIVER = SIDX.LIVER;

  /* The aorta is retroperitoneal: it runs BEHIND the liver and is never inside it. The liver
     solid is a crude ellipsoid whose posterior surface, near the midline, reached the aortic
     wall and swallowed the front half of the vessel (measured 11 Sep 2026: up to half the
     aortic circumference bordered by liver between z −60 and −120). A clearance tube — the
     vessel wall plus 8 mm for the crura, pleura and periaortic fat — is carved out of the
     liver and rendered as fat, brighter than liver or soft tissue, so the liver's posterior
     edge shows and the aorta lies in its own bed. Soft tissue and liver render at almost the
     same grey, so without the bed the vessel still LOOKED embedded even where it was not
     (the IVC short-axis reference cuts the aorta at z −12…−2, above the model's diaphragm).
     Body frame, like the vessels; applied along the descending aorta below the arch. */
  var AO_CLEAR = A.tubeGrow(A.tube(A.aorta.pts, A.aorta.r), 2.4 + 8), AO_BED_TOP = 15;
  function nearAorta(bx, by, bz) { return bz < AO_BED_TOP && A.inside(AO_CLEAR, bx, by, bz); }

  /* ---------- tunable geometry (torso frame, mm) ---------- */
  var P = {
    X0: -12, YC: -12, AX: 160, BY: 118,          // midline; torso ellipse centre and semi-axes
    dSkin: 3, dFat: 9, dMusc: 21,                // chest-wall layer depths from the surface
    sternHalf: 15, sternTop: 105, xiphoid: -62, sternDeep: 23,
    ribZ0: 75, ribPitch: 30, ribN: 6, ribHalf: 5, ribSlope: 0.35, ribDeep: 19,
    costalSlope: 0.62,                           // costal margin falls this fast laterally
    diaBase: -56, diaRise: 30, diaPeak: -60, diaWidth: 2400, diaHalf: 3.5,  // asymmetric diaphragm
    lungTop: 150,
    medHalf: 15, medZmin: -55,                   // midline mediastinum (no lung)
    notchPS: { x: [-4, 46], z: [-30, 48], y: 12 },   // parasternal cardiac notch
    notchAP: { x: [26, 82], z: [-62, -8], y: 45 },   // apical cardiac notch
    liver: { c: [-48, 15, -84], r: [92, 75, 58] },
    stomach: { c: [58, 8, -78], r: [46, 42, 40] },
    spineHalf: 18, spineFront: -70, spineBack: -112, spinePitch: 30, spineDisc: 4,
    decub: [10, 4]                               // heart shift left / anterior when rolled
  };

  var OFF = [0, 0], POS = 'supine';
  function setPosition(p) { POS = (p === 'decubitus') ? 'decubitus' : 'supine'; OFF = POS === 'decubitus' ? P.decub : [0, 0]; }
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

  function inBox(b, x, y, z) { return x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1] && y >= b.y; }

  function liverTopZ(x, y) {                                   // upper surface of the liver at this (x,y)
    var c = P.liver.c, r = P.liver.r;
    var t = 1 - ((x - c[0]) / r[0]) * ((x - c[0]) / r[0]) - ((y - c[1]) / r[1]) * ((y - c[1]) / r[1]);
    return t <= 0 ? -1e9 : c[2] + r[2] * Math.sqrt(t);
  }

  function insideLiver(x, y, z) {
    var c = P.liver.c, r = P.liver.r;
    var a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
    return a * a + b * b + d * d <= 1;
  }

  /* hepatic veins: two tributaries meeting the IVC about 20 mm below the RA junction */
  /* The three hepatic veins fan out almost FLAT just below the diaphragm, in the plane
     perpendicular to the IVC. Aiming the middle and left ones steeply caudal, as before, put
     them out of plane so only the right one ever appeared. Built from the IVC axis so they
     stay coplanar if the vessel moves. */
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

  /* Rib and sternum, torso-frame input. Returned as a FOREGROUND material: the ribcage lies
     over the heart, so it must be tested before the heart parts or the beam passes through
     bone as if it were not there. */
  function boneAt(x, y, z, dx, depth) {
    // vertebral bodies, posterior: the landmark behind the descending aorta
    if (Math.abs(dx) <= P.spineHalf && y <= P.spineFront && y >= P.spineBack &&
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

  function foreground(bx, by, bz) {
    var x = bx + OFF[0], y = by + OFF[1], z = bz;
    var dx = x - P.X0, dy = y - P.YC;
    var qx = dx / P.AX, qy = dy / P.BY, q2 = qx * qx + qy * qy;
    if (q2 >= 1) return 0;
    var q = Math.sqrt(q2) || 1e-6;
    return boneAt(x, y, z, dx, (1 / q - 1) * Math.hypot(dx, dy));
  }

  /* ---------- classification (BODY-frame input) ---------- */
  function classify(bx, by, bz) {
    var x = bx + OFF[0], y = by + OFF[1], z = bz;
    var dx = x - P.X0, dy = y - P.YC;
    var qx = dx / P.AX, qy = dy / P.BY, q2 = qx * qx + qy * qy;
    if (q2 >= 1) return 0;                                    // outside the body
    var q = Math.sqrt(q2) || 1e-6;
    var depth = (1 / q - 1) * Math.hypot(dx, dy);             // radial depth below the skin

    var bn = boneAt(x, y, z, dx, depth); if (bn) return bn;
    if (depth <= P.dSkin) return MAT.SOFT * 256 + I_SKIN;
    if (depth <= P.dFat) return MAT.SOFT * 256 + I_FAT;
    if (depth <= P.dMusc) return MAT.SOFT * 256 + I_MUSC;

    var floorZ = Math.max(diaZ(dx), liverTopZ(x, y));          // the diaphragm drapes over the liver dome
    if (Math.abs(z - floorZ) <= P.diaHalf) return MAT.DIAPH * 256 + I_DIA;

    if (z > floorZ) {                                          // thoracic cavity
      var med = Math.abs(dx) <= P.medHalf && z >= P.medZmin;
      if (!med && z < P.lungTop && !inBox(P.notchPS, x, y, z) && !inBox(P.notchAP, x, y, z))
        return MAT.AIR * 256 + I_LUNG;
      if (nearAorta(bx, by, bz)) return MAT.RFAT * 256 + I_RFAT;   // periaortic fat and pleura behind the heart
      return MAT.SOFT * 256 + I_SOFT;
    }
    var st = P.stomach, sa = (x - st.c[0]) / st.r[0], sb = (y - st.c[1]) / st.r[1], sc2 = (z - st.c[2]) / st.r[2];
    if (sa * sa + sb * sb + sc2 * sc2 <= 1) return MAT.AIR * 256 + I_STOM;   // gastric gas
    if (insideHV(bx, by, bz)) return MAT.BLOOD * 256 + I_HEPV;  // veins authored in body frame
    if (nearAorta(bx, by, bz)) return MAT.RFAT * 256 + I_RFAT;  // periaortic bed: the liver never encloses the aorta
    if (insideLiver(x, y, z)) return MAT.LIVER * 256 + I_LIVER;
    return MAT.SOFT * 256 + I_SOFT;
  }

  TEE.Body = {
    P: P, classify: classify, foreground: foreground, boneAt: boneAt, surface: surface, skinY: skinY, inwardN: inwardN,
    costalMargin: costalMargin, diaZ: diaZ, setPosition: setPosition, position: position,
    offset: function () { return OFF; },
    SID: { RIB: I_RIB, STERNUM: I_STER, LUNG: I_LUNG, DIAPHRAGM: I_DIA, HEPV: I_HEPV, SHADOW: I_SHAD, LIVER: I_LIVER }
  };

  /* ---------- names for labels ---------- */
  A.NAMES.LUNG = 'Lung'; A.NAMES.RIB = 'Rib'; A.NAMES.STERNUM = 'Sternum';
  A.NAMES.DIAPHRAGM = 'Diaphragm'; A.NAMES.HEPV = 'Hepatic v'; A.NAMES.LIVER = 'Liver';
  A.NAMES.SKIN = 'Skin'; A.NAMES.FAT = 'Fat'; A.NAMES.MUSCLE = 'Muscle'; A.NAMES.SOFT = 'Soft tissue';
  A.NAMES.SHADOW = 'Shadow'; A.NAMES.SPINE = 'Spine'; A.NAMES.STOMACH = 'Stomach gas'; A.NAMES.RFAT = 'Retroperitoneal fat';
})(typeof window !== 'undefined' ? window : globalThis);

/* register as the background material provider for anatomy.classify */
(function (G) { G.TEE.Anatomy.setBackground(G.TEE.Body.classify); G.TEE.Anatomy.setForeground(G.TEE.Body.foreground); })(typeof window !== 'undefined' ? window : globalThis);
