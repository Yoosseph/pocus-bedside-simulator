/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* body.js — torso wall, ribs, sternum, pelvis, spine, lungs, diaphragm, liver.
   ENGINE FILE, shared by the cardiac, gastric and FAST apps (copy verbatim, never fork;
   see TEE.ENGINE in vec.js).

   History. Cardiac simulator: torso ellipse, chest wall, six anterior ribs, sternum,
   asymmetric diaphragm, liver, thoracic spine. Gastric simulator: lumbar lordosis, the
   liver split into a right lobe and a left-lobe wedge, the abdominal-organ hook. FAST
   simulator: the skin surface parametrised AROUND the body (flank windows), the body
   extended to the pubis with an anteroposterior taper below the ribs, pelvic bones and
   sacrum, the ribs continued around the body with ribs 8–12 on the flanks, the diaphragm
   descending laterally and posteriorly to the costophrenic level, a lateral-inferior liver
   extension with a labelled caudal tip, and the retroperitoneal clearance ring around the
   abdominal aorta (the cardiac v0.9 fix).

   The heart in anatomy.js is fixed in the body frame; the torso is authored in a torso
   frame = body frame + (dx, dy). The torso never moves in the gastric and FAST apps, so the
   two frames coincide, but the plumbing is kept so the cardiac model still reads correctly.
   Body.classify() takes BODY-frame coordinates. Exposes TEE.Body.

   Angle convention around the body: phi = 0 at the anterior midline, positive toward the
   patient's LEFT (+X), ±90° at the flanks, ±180° at the back. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;

  /* ---------- materials beyond the heart's ---------- */
  MAT.AIR = 8; MAT.BONE = 9; MAT.SOFT = 10; MAT.DIAPH = 11; MAT.SHADOW = 12;
  MAT.FLUID = 13; MAT.FLUIDB = 14; MAT.SOLID = 15; MAT.PANC = 16; MAT.GBRIGHT = 17; MAT.GDARK = 18;
  MAT.FATR = 19; MAT.MUSCLE = 20; MAT.FAT = 21;
  MAT.RFAT = 22;                                 // retroperitoneal fat / crura / pleura around the aorta (cardiac v0.9)
  MAT.KCORTEX = 23; MAT.KSINUS = 24; MAT.SPLEEN = 25; MAT.PFAT = 26; MAT.UTERUS = 27; MAT.PROST = 28;   // FAST organs (abdomen.js)

  function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
  var I_SKIN = sid('SKIN'), I_FAT = sid('FAT'), I_MUSC = sid('MUSCLE'), I_RIB = sid('RIB'),
    I_STER = sid('STERNUM'), I_LUNG = sid('LUNG'), I_DIA = sid('DIAPHRAGM'), I_HEPV = sid('HEPV'),
    I_SHAD = sid('SHADOW'), I_SOFT = sid('SOFT'), I_SPINE = sid('SPINE'),
    I_RFAT = sid('RFAT'), I_LTIP = sid('LTIP'), I_PUBIS = sid('PUBIS'), I_ILIUM = sid('ILIUM'), I_SACRUM = sid('SACRUM');
  var I_LIVER = SIDX.LIVER;

  /* ---------- tunable geometry (torso frame, mm) ---------- */
  var P = {
    X0: -12, YC: -12, AX: 160, BY: 118,          // midline; torso ellipse centre and semi-axes
    taperZ: [-220, -380], taperBY: 90,           // the anteroposterior semi-axis tapers below the ribs  ⟨tune⟩
    zPubis: -412,                                // the body ends at the pubic symphysis (35 cm below the xiphoid)  ⟨tune⟩
    dSkin: 3, dFat: 9, dMusc: 21,                // wall layer depths from the surface
    sternHalf: 15, sternTop: 105, xiphoid: -62, sternDeep: 23,
    ribZ0: 75, ribPitch: 30, ribN: 6, ribHalf: 5, ribSlope: 0.35, ribDeep: 19,
    ribLowN: 5, ribTilt: 0.6, ribEndDeg: [55, 70, 88, 100, 135],  // ribs 8–12: mm of height per degree around the body (rise to the back, fall to the front); anterior reach (degrees from the midline)  ⟨tune⟩
    costalSlope: 0.62,                           // costal margin falls this fast laterally
    diaBase: -56, diaRise: 30, diaPeak: -60, diaWidth: 2400, diaHalf: 3.5,  // asymmetric diaphragm dome
    diaLatFrom: 105, diaLatDrop: 145,            // lateral descent of the diaphragm beyond this |dx|, to the costophrenic level  ⟨tune⟩
    diaPostFrom: 0.35, diaPostDrop: 120,         // posterior descent beyond this fraction of the AP semi-axis  ⟨tune⟩
    lungRecess: 60,                              // the lung base lies this far below the dome's height where the diaphragm has descended: the costophrenic recess holds no air  ⟨tune⟩
    lungTop: 150,
    medHalf: 15, medZmin: -55,                   // midline mediastinum (no lung)
    notchPS: { x: [-4, 46], z: [-30, 48], y: 12 },   // parasternal cardiac notch
    notchAP: { x: [26, 82], z: [-62, -8], y: 45 },   // apical cardiac notch
    liver: { c: [-48, 15, -84], r: [92, 75, 58] },   // right lobe (and the dome under the heart)
    liverL: { c: [4, 62, -92], r: [74, 22, 48] },    // left lobe: a flat wedge whose tip lies over the antrum
    liverR2: { c: [-100, -22, -150], r: [52, 50, 85] }, liverTipZ: 25,   // lateral-inferior extension of the right lobe; its lowest 25 mm are the caudal tip  ⟨tune⟩
    liverSplitX: -20, liverSplitZ: -62,              // below the costal margin, right lobe only right of this
    aoClear: 8, aoClearZmax: 15,                     // clearance ring (aortic wall + 8 mm) around the aorta below the arch (cardiac v0.9)
    spineHalf: 18, spineFront: -70, spineBack: -112, spinePitch: 30, spineDisc: 4,
    lumbarFront: -40, lumbarHalf: 24, lumbarZ: [-75, -125],   // the spine comes forward below the ribs
    sacrumTop: -300, sacrumDrop: 70, sacrumHalf: 45, sacrumThick: 32,   // the lumbar spine ends at the promontory; the sacrum curves back  ⟨tune⟩
    pubis: { z: [-412, -378], halfW: 70, d0: 9, d1: 34, ramiDeg: [35, 80], ramiZ: [-412, -386] },   // symphysis and superior rami  ⟨tune⟩
    ilium: { z: [-400, -270], deg: [80, 170], d0: 17, d1: 51 },    // iliac wing, from the crest downward, posterolateral  ⟨tune⟩
    decub: [0, 0]                                // torso offset when rolled — unused in the abdominal apps
  };

  var OFF = [0, 0], POS = 'supine';
  function setPosition(p) { POS = p || 'supine'; OFF = [0, 0]; }
  function position() { return POS; }

  /* ---------- torso cross-section (torso frame) ---------- */
  function by(z) {                                 // anteroposterior semi-axis at this height
    if (z >= P.taperZ[0]) return P.BY;
    if (z <= P.taperZ[1]) return P.taperBY;
    return P.BY + (P.taperBY - P.BY) * (P.taperZ[0] - z) / (P.taperZ[0] - P.taperZ[1]);
  }
  function byPrime(z) { return (z < P.taperZ[0] && z > P.taperZ[1]) ? (P.BY - P.taperBY) / (P.taperZ[0] - P.taperZ[1]) : 0; }
  function skinY(x, z) {                           // anterior surface at this x, or null off-torso
    var q = (x - P.X0) / P.AX; if (Math.abs(q) >= 0.995) return null;
    return P.YC + by(z == null ? 0 : z) * Math.sqrt(1 - q * q);
  }
  /* unit inward normal of the surface at a torso-frame point on it */
  function inwardAt(dx, dy, z) {
    var b = by(z), gx = 2 * dx / (P.AX * P.AX), gy = 2 * dy / (b * b), gz = -2 * dy * dy / (b * b * b) * byPrime(z);
    return V.norm([-gx, -gy, -gz]);
  }
  function inwardN(x) { return inwardAt(x - P.X0, skinY(x, 0) - P.YC, 0); }
  function phiOf(dx, dy, z) { return Math.atan2(dx / P.AX, dy / by(z)); }   // angle around the body, radians
  function surfaceAt(phi, z) {                     // skin point at an angle around the body
    var b = by(z), dx = P.AX * Math.sin(phi), dy = b * Math.cos(phi);
    return { p: [P.X0 + dx - OFF[0], P.YC + dy - OFF[1], z], n: inwardAt(dx, dy, z), t: [0, 0, 1], phi: phi };
  }
  /* skin point and inward normal in BODY coordinates for a window state.
       anterior windows (no W.side): u = x, v = z, exactly as the cardiac and gastric apps
       flank windows (W.side 'right' | 'left'): u = arc length from the window's centre line
       (W.phi0, degrees), positive toward the front of the body; v = z */
  function surface(u, v, W) {
    if (v < P.zPubis) return null;
    if (!W || !W.side || W.side === 'front') {
      var y = skinY(u, v); if (y == null) return null;
      return { p: [u - OFF[0], y - OFF[1], v], n: inwardAt(u - P.X0, y - P.YC, v), t: [0, 0, 1], phi: phiOf(u - P.X0, y - P.YC, v) };
    }
    var phi = W.phi0 * V.DEG, sgn = W.side === 'left' ? -1 : 1, s = 0, step = 1, b = by(v);
    var arc = Math.abs(u), dir = (u >= 0 ? 1 : -1) * sgn;
    while (s < arc) {                                // walk the ellipse in 1 mm steps
      var r = Math.hypot(P.AX * Math.cos(phi), b * Math.sin(phi)), ds = Math.min(step, arc - s);
      phi += dir * ds / r; s += ds;
    }
    return surfaceAt(phi, v);
  }

  function costalMargin(dx) { return P.xiphoid - P.costalSlope * Math.abs(dx); }
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function diaZ(dx) {                               // right hemidiaphragm ~-26, central tendon ~-49, left ~-56
    var t = dx - P.diaPeak;
    return P.diaBase + P.diaRise * Math.exp(-t * t / P.diaWidth);
  }
  /* the dome descends toward the lateral and posterior walls (costophrenic recesses) */
  function diaZ2(dx, dy) {
    var lat = (Math.abs(dx) - P.diaLatFrom) / (P.AX - P.diaLatFrom);
    var post = (-dy / P.BY - P.diaPostFrom) / (1 - P.diaPostFrom);
    var drop = Math.max(P.diaLatDrop * smooth(lat), P.diaPostDrop * smooth(post));
    return diaZ(dx) - drop;
  }
  /* lumbar lordosis: the front of the vertebral bodies moves forward below the costal margin */
  function spineFront(z) {
    var z0 = P.lumbarZ[0], z1 = P.lumbarZ[1];
    if (z >= z0) return P.spineFront; if (z <= z1) return P.lumbarFront;
    return P.spineFront + (P.lumbarFront - P.spineFront) * (z0 - z) / (z0 - z1);
  }
  function spineHalfAt(z) { return z < P.lumbarZ[1] ? P.lumbarHalf : z > P.lumbarZ[0] ? P.spineHalf : P.spineHalf + (P.lumbarHalf - P.spineHalf) * (P.lumbarZ[0] - z) / (P.lumbarZ[0] - P.lumbarZ[1]); }
  function sacrumFront(z) {                         // the sacrum curves backward below the promontory
    var f = (P.sacrumTop - z) / (P.sacrumTop - P.zPubis); f = f < 0 ? 0 : f > 1 ? 1 : f;
    return P.lumbarFront - P.sacrumDrop * Math.pow(f, 1.5);
  }

  function inBox(b, x, y, z) { return x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1] && y >= b.y; }

  function ellTopZ(E, x, y) {
    var c = E.c, r = E.r;
    var t = 1 - ((x - c[0]) / r[0]) * ((x - c[0]) / r[0]) - ((y - c[1]) / r[1]) * ((y - c[1]) / r[1]);
    return t <= 0 ? -1e9 : c[2] + r[2] * Math.sqrt(t);
  }
  function liverTopZ(x, y) { return Math.max(ellTopZ(P.liver, x, y), ellTopZ(P.liverR2, x, y)); }   // upper surface of the liver at this (x,y)
  function inEll(E, x, y, z) {
    var c = E.c, r = E.r, a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
    return a * a + b * b + d * d <= 1;
  }
  /* liver = right lobe (the big ellipsoid, but below the costal margin only to the right of
     liverSplitX) + the lateral-inferior extension + the left lobe wedge over the antrum */
  function insideLiver(x, y, z) {
    if (inEll(P.liverL, x, y, z)) return true;
    if (inEll(P.liverR2, x, y, z)) return true;
    if (!inEll(P.liver, x, y, z)) return false;
    return z >= P.liverSplitZ || x <= P.liverSplitX;
  }
  function isLiverTip(x, y, z) { return z < P.liverR2.c[2] - P.liverR2.r[2] + P.liverTipZ && inEll(P.liverR2, x, y, z); }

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

  /* aorta clearance ring (cardiac v0.9): a tube of aortic wall + aoClear around the
     descending aorta below the arch, so the vessel never looks embedded in liver */
  var AO = A.aorta, AO_SEG = [];
  (function () {
    for (var i = 0; i < AO.pts.length - 1; i++) {
      if (AO.pts[i][2] > P.aoClearZmax && AO.pts[i + 1][2] > P.aoClearZmax) continue;
      var a = AO.pts[i], b = AO.pts[i + 1], d = V.sub(b, a);
      AO_SEG.push({ a: a, d: d, L2: V.dot(d, d) || 1e-6, r: Math.max(AO.r[i], AO.r[i + 1]) + 2.4 + P.aoClear });
    }
  })();
  function nearAorta(x, y, z) {
    if (z > P.aoClearZmax + 30 || Math.abs(x + 10) > 60 || y > 20) return false;   // cheap box: the descending aorta lies here
    for (var i = 0; i < AO_SEG.length; i++) {
      var g = AO_SEG[i], px = x - g.a[0], py = y - g.a[1], pz = z - g.a[2];
      var t = (px * g.d[0] + py * g.d[1] + pz * g.d[2]) / g.L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = px - g.d[0] * t, ey = py - g.d[1] * t, ez = pz - g.d[2] * t;
      if (ex * ex + ey * ey + ez * ez <= g.r * g.r) return true;
    }
    return false;
  }

  /* Rib, sternum, pelvis and spine, torso-frame input. Returned as a FOREGROUND material:
     the ribcage lies over the heart, so it must be tested before the heart parts or the
     beam passes through bone as if it were not there. */
  /* height of rib index k around the body. Anterior ribs (k < ribN) keep the cardiac model's
     formula in its own domain (dy > −30); behind that, and for the lower ribs everywhere, the
     ribs run obliquely: they rise toward the back and fall toward the front at ribTilt mm per
     degree (about 28° at the flank), which is why a probe has to be rotated to fit a rib space. */
  var PHI30 = Math.acos(-30 / P.BY) / V.DEG;         // where dy = −30 (the anterior domain's posterior edge), ≈ 104.7°
  function ribAt(k, dx, phiDeg) {
    var aphi = Math.abs(phiDeg);
    if (k < P.ribN) {                                // anterior ribs, continued behind their anterior domain
      var dxEdge = P.AX * Math.sin(PHI30 * V.DEG);
      return P.ribZ0 - k * P.ribPitch - P.ribSlope * dxEdge + P.ribTilt * (aphi - PHI30);
    }
    return P.ribZ0 - k * P.ribPitch - P.ribSlope * P.AX + P.ribTilt * (aphi - 90);   // lower ribs: height at the flank ± the tilt
  }
  /* Elevational beam thickness for the VERTEBRAL BODIES only (opt-in, off by default: the
     other apps' images are unchanged). A real probe's slice is several millimetres thick, and
     a vertebral cortex within it shows — so a plane just in front of the spine still shows its
     bright edge and shadow. echo.js sets the plane's normal per raster. */
  var SLAB = { t: 0, n: [0, 0, 0] };
  function setSlab(n, t) { SLAB.t = t || 0; if (n) SLAB.n = n; }
  function spineHit(x, y, z, dx) {
    var sf = spineFront(z), hwS = spineHalfAt(z), dS = P.spineFront - P.spineBack;
    if (!(Math.abs(dx) <= hwS && y <= sf && y >= sf - dS && ((z % P.spinePitch) + P.spinePitch) % P.spinePitch > P.spineDisc)) return false;
    var ey = (y - (sf - dS / 2)) / (dS / 2), ex = dx / hwS;
    return z > P.lumbarZ[0] || ey < 0 || ex * ex + ey * ey <= 1;
  }
  function boneAt(x, y, z, dx, depth) {
    // vertebral bodies, posterior: the landmark behind the aorta; the sacrum below the promontory
    if (z < P.sacrumTop) {
      var sf2 = sacrumFront(z), hw = P.sacrumHalf + (z > P.sacrumTop - 40 ? 15 * (1 - (P.sacrumTop - z) / 40) : 0);   // alae at the top
      if (Math.abs(dx) <= hw && y <= sf2 && y >= sf2 - P.sacrumThick) return MAT.BONE * 256 + I_SACRUM;
    } else {
      if (spineHit(x, y, z, dx)) return MAT.BONE * 256 + I_SPINE;
      if (SLAB.t > 0 && z < P.lumbarZ[0] && Math.abs(dx) < 40 && y > -100 && y < -20) {
        var nn = SLAB.n;
        for (var sI = -2; sI <= 2; sI++) { if (!sI) continue; var o2 = SLAB.t * sI / 2;
          if (spineHit(x + nn[0] * o2, y + nn[1] * o2, z + nn[2] * o2, dx + nn[0] * o2)) return MAT.BONE * 256 + I_SPINE; }
      }
    }
    var dy = y - P.YC, phiDeg = phiOf(dx, dy, z) / V.DEG, aphi = Math.abs(phiDeg);
    // pelvis: pubic symphysis and superior rami in front, iliac wings at the sides and back
    if (z <= P.pubis.z[1] && z >= P.pubis.z[0]) {
      if (dy > 0 && Math.abs(dx) <= P.pubis.halfW && depth >= P.pubis.d0 && depth <= P.pubis.d1) return MAT.BONE * 256 + I_PUBIS;
      if (aphi >= P.pubis.ramiDeg[0] && aphi <= P.pubis.ramiDeg[1] && z >= P.pubis.ramiZ[0] && z <= P.pubis.ramiZ[1] && depth >= P.dMusc && depth <= P.dMusc + 20) return MAT.BONE * 256 + I_PUBIS;
    }
    if (z <= P.ilium.z[1] && z >= P.ilium.z[0] && aphi >= P.ilium.deg[0] && aphi <= P.ilium.deg[1] && depth >= P.ilium.d0 && depth <= P.ilium.d1) return MAT.BONE * 256 + I_ILIUM;
    if (depth >= P.dFat && depth <= P.sternDeep && Math.abs(dx) <= P.sternHalf && dy > -30 &&
      z >= P.xiphoid && z <= P.sternTop) return MAT.BONE * 256 + I_STER;
    if (depth < P.dFat || depth > P.ribDeep) return 0;
    var k;
    if (dy > -30) {                                   // the imaged anterior aspect, exactly as in the cardiac model
      if (Math.abs(dx) > P.sternHalf && z >= costalMargin(dx)) {
        var slope = P.ribSlope * Math.abs(dx);
        for (k = 0; k < P.ribN; k++) {
          if (Math.abs(z - (P.ribZ0 - k * P.ribPitch - slope)) <= P.ribHalf) return MAT.BONE * 256 + I_RIB;
        }
      }
    } else if (aphi <= 165) {                         // the same ribs continue behind the flank, rising toward the back
      for (k = 0; k < P.ribN; k++) if (Math.abs(z - ribAt(k, dx, phiDeg)) <= P.ribHalf) return MAT.BONE * 256 + I_RIB;
    }
    // ribs 8–12 (FAST): below the anterior costal margin, from their anterior ends round to the back
    if (aphi <= 165) {
      for (k = 0; k < P.ribLowN; k++) {
        if (aphi < P.ribEndDeg[k]) continue;
        if (Math.abs(z - ribAt(P.ribN + k, dx, phiDeg)) <= P.ribHalf) return MAT.BONE * 256 + I_RIB;
      }
    }
    return 0;
  }

  /* radial depth below the skin for a torso-frame point; robust at the ellipse centre */
  function depthOf(dx, dy, z) {
    var b = by(z == null ? 0 : z), qx = dx / P.AX, qy = dy / b, q2 = qx * qx + qy * qy;
    if (q2 >= 1) return -1;
    var q = Math.sqrt(q2);
    if (q < 1e-3) return b;
    return (1 / q - 1) * Math.hypot(dx, dy);
  }

  function foreground(bx, by_, bz) {
    var x = bx + OFF[0], y = by_ + OFF[1], z = bz;
    if (z < P.zPubis) return 0;
    var dx = x - P.X0, dy = y - P.YC, depth = depthOf(dx, dy, z);
    if (depth < 0) return 0;
    return boneAt(x, y, z, dx, depth);
  }

  /* abdominal organs (gastric.js, abdomen.js) are classified between the thoracic cavity and the liver */
  var ABD_FN = null;
  function setAbdomen(fn) { ABD_FN = fn; }
  /* another organ the diaphragm drapes over (the spleen, from abdomen.js): fn(x, y) → its top z */
  var DOME_FN = null;
  function setDomeTop(fn) { DOME_FN = fn; }
  function floorZ(x, y) {                          // height of the diaphragm sheet's centre at this (x, y), torso frame
    var f = Math.max(diaZ2(x - P.X0, y - P.YC), liverTopZ(x, y));
    if (DOME_FN) { var d = DOME_FN(x, y); if (d > f) f = d; }
    return f;
  }

  /* ---------- classification (BODY-frame input) ---------- */
  function classify(bx, by_, bz, boneDone) {
    var x = bx + OFF[0], y = by_ + OFF[1], z = bz;
    if (z < P.zPubis) return 0;                               // below the body
    var dx = x - P.X0, dy = y - P.YC, depth = depthOf(dx, dy, z);
    if (depth < 0) return 0;                                  // outside the body

    if (!boneDone) { var bn = boneAt(x, y, z, dx, depth); if (bn) return bn; }
    if (depth <= P.dSkin) return MAT.SOFT * 256 + I_SKIN;
    if (depth <= P.dFat) return MAT.FAT * 256 + I_FAT;
    if (depth <= P.dMusc) return MAT.MUSCLE * 256 + I_MUSC;

    var fz = floorZ(x, y);                                     // the diaphragm drapes over the liver dome (and the spleen)
    if (Math.abs(z - fz) <= P.diaHalf) return MAT.DIAPH * 256 + I_DIA;

    if (z > fz) {                                              // thoracic cavity
      var med = Math.abs(dx) <= P.medHalf && z >= P.medZmin;
      if (z < diaZ(dx) - P.lungRecess) return MAT.SOFT * 256 + I_SOFT;   // costophrenic recess: pleura and diaphragm muscle against the ribs, no lung
      if (!med && z < P.lungTop && !inBox(P.notchPS, x, y, z) && !inBox(P.notchAP, x, y, z))
        return MAT.AIR * 256 + I_LUNG;
      if (nearAorta(x, y, z)) return MAT.RFAT * 256 + I_RFAT;
      return MAT.SOFT * 256 + I_SOFT;
    }
    if (ABD_FN) { var g = ABD_FN(x, y, z); if (g) return g; }  // stomach, pancreas, vessels, kidneys, pelvis, free fluid
    if (insideHV(bx, by_, bz)) return MAT.BLOOD * 256 + I_HEPV;  // veins authored in body frame
    if (nearAorta(x, y, z)) return MAT.RFAT * 256 + I_RFAT;      // the aorta is always extra-hepatic
    if (insideLiver(x, y, z)) return MAT.LIVER * 256 + (isLiverTip(x, y, z) ? I_LTIP : I_LIVER);
    return MAT.SOFT * 256 + I_SOFT;
  }

  TEE.Body = {
    P: P, classify: classify, foreground: foreground, boneAt: boneAt, surface: surface, surfaceAt: surfaceAt, skinY: skinY, inwardN: inwardN, by: by, phiOf: phiOf,
    costalMargin: costalMargin, diaZ: diaZ, diaZ2: diaZ2, spineFront: spineFront, sacrumFront: sacrumFront, depthOf: depthOf, insideLiver: insideLiver, isLiverTip: isLiverTip, liverTopZ: liverTopZ, inEll: inEll, nearAorta: nearAorta, ribAt: ribAt,
    setPosition: setPosition, position: position, setAbdomen: setAbdomen, setSlab: setSlab, setDomeTop: setDomeTop, floorZ: floorZ,
    offset: function () { return OFF; },
    SID: { RIB: I_RIB, STERNUM: I_STER, LUNG: I_LUNG, DIAPHRAGM: I_DIA, HEPV: I_HEPV, SHADOW: I_SHAD, LIVER: I_LIVER, SPINE: I_SPINE, RFAT: I_RFAT, LTIP: I_LTIP, PUBIS: I_PUBIS, ILIUM: I_ILIUM, SACRUM: I_SACRUM }
  };

  /* ---------- names for labels ---------- */
  A.NAMES.LUNG = 'Lung'; A.NAMES.RIB = 'Rib'; A.NAMES.STERNUM = 'Sternum';
  A.NAMES.DIAPHRAGM = 'Diaphragm'; A.NAMES.HEPV = 'Hepatic v'; A.NAMES.LIVER = 'Liver'; A.NAMES.LTIP = 'Liver tip';
  A.NAMES.SKIN = 'Skin'; A.NAMES.FAT = 'Fat'; A.NAMES.MUSCLE = 'Muscle'; A.NAMES.SOFT = 'Soft tissue';
  A.NAMES.SHADOW = 'Shadow'; A.NAMES.SPINE = 'Vertebra'; A.NAMES.RFAT = 'Retroperitoneal fat';
  A.NAMES.PUBIS = 'Pubis'; A.NAMES.ILIUM = 'Iliac bone'; A.NAMES.SACRUM = 'Sacrum';
})(typeof window !== 'undefined' ? window : globalThis);

/* register as the background material provider for anatomy.classify */
(function (G) { G.TEE.Anatomy.setBackground(G.TEE.Body.classify); G.TEE.Anatomy.setForeground(G.TEE.Body.foreground); })(typeof window !== 'undefined' ? window : globalThis);
