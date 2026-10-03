/* windows.js — the gastric scan's window table for the shared tte.js (yoseph-renal adapter).
   The gastric app's own tte.js (v0.7) carried this table inline; the shared engine's tte.js
   (js/tte.js) takes it from TTE.setWindows() instead. The numbers are the gastric app's,
   copied unchanged (gastric-simulator v0.7, js/tte.js WINDOWS.epigastric); with this table the
   shared tte.js reproduces the gastric app's verify.js output line for line (scans/README.md). */
(function (G) {
  'use strict';
  var TEE = G.TEE, PROBE = { R: 60, fov: 65 };
  TEE.TTE.setWindows({
    epigastric: {
      id: 'epigastric', name: 'Epigastric', pos: 'supine',
      home: { u: -12, v: -118, rot: 0, fan: 0, rock: 0, press: 6 },
      u: [-60, 52], v: [-172, -66],
      press: [0, 40], pressTilt: 40, tiltV: [-110, -78],
      i0: [0, 0, 1],
      lim: { rot: 180, fan: 60, rock: 60 },
      depth: 150, depthRange: [80, 200],
      probe: PROBE,
      hint: 'Just below the xiphoid, in the midline, indicator toward the head.'
    }
  }, ['epigastric']);
})(typeof window !== 'undefined' ? window : globalThis);
