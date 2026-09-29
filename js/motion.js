/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* motion.js — turns a phone's orientation sensor into probe angles (v0.11).

   The phone is held like a probe: upright, screen toward the operator, bottom edge = probe
   face on the patient. In device coordinates (W3C: x = right across the screen, y = up the
   long axis, z = out of the screen) that makes
       beam n = −y (down the long axis)   indicator i = +x   elevational e = +z,
   so the screen plane IS the imaging plane.

   The operator taps "zero"; every reading after that is decomposed RELATIVE to the zeroed
   orientation into the simulator's own probe motions, in the simulator's fixed order
   rotate → fan → rock (tte.js). Closed form: with basis (i, e, n) at zero,
       eF = n_now × i_now          (rock happens about eF, so eF carries only rot and fan)
       fan  = asin(eF·n̂)   rot = atan2(−eF·î, eF·ê)
       rock = atan2(−i_now·n2, i_now·i1)   with i1, n2 rebuilt from rot and fan.
   tools/test-motion.js checks this against tte.js's own composition to fractions of a degree.

   Exposes TEE.Motion = { quatFromEuler, matFromQuat, decompose, Tracker }. Pure math plus a
   small Tracker that owns the zero reference; no DOM, no networking, safe to load headless. */
(function (G) {
  'use strict';
  var TEE = G.TEE || (G.TEE = {});
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;

  /* quaternion from the W3C deviceorientation intrinsic Z-X'-Y'' angles (degrees) */
  function quatFromEuler(alpha, beta, gamma) {
    var a = (alpha || 0) * D2R / 2, b = (beta || 0) * D2R / 2, g = (gamma || 0) * D2R / 2;
    var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    return [                                           // qz(alpha) * qx(beta) * qy(gamma), [x,y,z,w]
      sb * ca * cg - cb * sa * sg,
      cb * ca * sg + sb * sa * cg,
      cb * sa * cg + sb * ca * sg,
      cb * ca * cg - sb * sa * sg
    ];
  }
  /* rotate q about the device z axis by -screenAngle so a rotated screen reads the same */
  function adjustForScreen(q, screenAngleDeg) {
    var h = -(screenAngleDeg || 0) * D2R / 2, c = Math.cos(h), s = Math.sin(h);
    return [                                           // q * qz(-screen)
      q[0] * c + q[1] * s,
      q[1] * c - q[0] * s,
      q[2] * c + q[3] * s,
      q[3] * c - q[2] * s
    ];
  }
  function matFromQuat(q) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    return [
      1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
      2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
      2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)
    ];
  }
  function matT(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
  function matMul(a, b) {
    var o = new Array(9);
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++)
      o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    return o;
  }
  function clamp1(x) { return x < -1 ? -1 : x > 1 ? 1 : x; }

  /* M = relative rotation (zeroed-device coords). Returns { rot, fan, rock } in degrees. */
  function decompose(M) {
    // current beam and indicator, device coords: n = M·(0,−1,0), i = M·(1,0,0)
    var n = [-M[1], -M[4], -M[7]], i = [M[0], M[3], M[6]];
    // into the probe basis (i0=x, e0=z, n0=−y): coords = (v.x, v.z, −v.y)
    var nB = [n[0], n[2], -n[1]], iB = [i[0], i[2], -i[1]];
    var eF = [nB[1] * iB[2] - nB[2] * iB[1], nB[2] * iB[0] - nB[0] * iB[2], nB[0] * iB[1] - nB[1] * iB[0]];
    var fan = Math.asin(clamp1(eF[2]));
    var rot = Math.atan2(-eF[0], eF[1]);
    var cr = Math.cos(rot), sr = Math.sin(rot), sf = Math.sin(fan), cf = Math.cos(fan);
    var i1 = [cr, sr, 0], n2 = [sr * sf, -cr * sf, cf];
    var rock = Math.atan2(-(iB[0] * n2[0] + iB[1] * n2[1] + iB[2] * n2[2]),
      iB[0] * i1[0] + iB[1] * i1[1] + iB[2] * i1[2]);
    return { rot: rot * R2D, fan: fan * R2D, rock: rock * R2D };
  }

  /* Owns the zero reference. feed() raw sensor angles, zero() to re-reference, read() the
     latest probe angles (null until both a reading and a zero exist). */
  function Tracker() {
    this.q = null; this.M0T = null;
  }
  Tracker.prototype.feed = function (alpha, beta, gamma, screenAngleDeg) {
    if (alpha == null && beta == null && gamma == null) return;
    this.q = adjustForScreen(quatFromEuler(alpha, beta, gamma), screenAngleDeg);
    if (!this.M0T) this.zero();                        // first reading auto-zeroes
  };
  Tracker.prototype.zero = function () {
    if (this.q) this.M0T = matT(matFromQuat(this.q));
  };
  Tracker.prototype.read = function () {
    if (!this.q || !this.M0T) return null;
    return decompose(matMul(this.M0T, matFromQuat(this.q)));
  };

  TEE.Motion = { quatFromEuler: quatFromEuler, adjustForScreen: adjustForScreen, matFromQuat: matFromQuat,
    matT: matT, matMul: matMul, decompose: decompose, Tracker: Tracker };
})(typeof window !== 'undefined' ? window : globalThis);
