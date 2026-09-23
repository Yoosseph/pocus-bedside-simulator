/* vec.js — small 3D vector helpers. © 2026 POCUS Bedside Simulator contributors
   Plain script (no modules) so the app also runs from file://. Exposes TEE.V. */
(function (G) {
  'use strict';
  var TEE = G.TEE || (G.TEE = {});
  /* ENGINE STAMP. The engine files (vec, anatomy, body, echo, tte and the tools that read
     them) are shared verbatim by the cardiac, gastric and FAST apps. Bump the version
     whenever one of them changes, then copy the files to the other apps and re-run their
     verify.js. App-specific files (windows, gastric, abdomen, views, app, ...) are not part
     of the stamp. */
  TEE.ENGINE = { version: '2026-09-23.1', files: ['vec', 'anatomy', 'body', 'echo', 'tte'], since: 'renal-simulator-v0.3 (2026-09-12.3 + the fast-simulator-v0.8 echo.js row-band split for the high-detail pass — rasterBegin/rasterRows/shadeRows/rasterRefineRows — with this app keeping its own v0.2 shadow and uterus tones; raster codes and the synchronous shaded image byte-identical to 2026-09-12.3 on every view and case checked. body.js is still FAST v0.1: FAST v0.7 moved the sacrum, not taken here.)' };
  var V = {
    v: function (x, y, z) { return [x, y, z]; },
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
    mul: function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
    dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross: function (a, b) {
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    },
    len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
    norm: function (a) { var l = V.len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; },
    /* a + b*s + c*t */
    comb: function (a, b, s, c, t) {
      return [a[0] + b[0] * s + c[0] * t, a[1] + b[1] * s + c[1] * t, a[2] + b[2] * s + c[2] * t];
    },
    /* component of a perpendicular to unit n, normalised */
    perp: function (a, n) { var d = V.dot(a, n); return V.norm([a[0] - n[0] * d, a[1] - n[1] * d, a[2] - n[2] * d]); },
    /* rotate vector a about unit axis k by angle th (Rodrigues) */
    rot: function (a, k, th) {
      var c = Math.cos(th), s = Math.sin(th), d = V.dot(k, a) * (1 - c), x = V.cross(k, a);
      return [a[0] * c + x[0] * s + k[0] * d, a[1] * c + x[1] * s + k[1] * d, a[2] * c + x[2] * s + k[2] * d];
    },
    angle: function (a, b) {
      var d = V.dot(V.norm(a), V.norm(b));
      return Math.acos(Math.max(-1, Math.min(1, d)));
    },
    /* orthonormal frame with first axis along a, second as close as possible to hint */
    frame: function (a, hint) {
      var e1 = V.norm(a), e2 = V.perp(hint, e1), e3 = V.cross(e1, e2);
      return [e1, e2, e3];
    },
    DEG: Math.PI / 180
  };
  TEE.V = V;
})(typeof window !== 'undefined' ? window : globalThis);
