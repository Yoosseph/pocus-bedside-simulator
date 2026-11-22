/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* windows.js — the FAST simulator's surface windows (app file; the engine's tte.js turns a
   window + state into a probe pose).

   Flank windows are patches AROUND the body: side 'right' | 'left', phi0 = the window's
   centre line in degrees from the anterior midline (positive toward the patient's left),
   u = arc length from that line (positive toward the front), v = height z. The pelvic window
   is anterior: u = x, v = z, as in the other apps. All numbers ⟨tune⟩ (SPEC §4).

   `depthRange` is what the learner may dial with the bezel or [ ] — 8–24 cm on every window
   since v0.3, as in FAST v0.6. It is read by nothing but the interface: every score renders at
   the view's own scoreDepth (views.js), so the depth control cannot move a score. */
(function (G) {
  'use strict';
  var TEE = G.TEE, PROBE = { R: 60, fov: 65 };
  var WINDOWS = {
    ruq: {
      id: 'ruq', name: 'Right flank', pos: 'supine', side: 'right', phi0: -90,
      home: { u: 0, v: -200, rot: 0, fan: 0, rock: 0, press: 0 },
      u: [-55, 40], v: [-270, -150],
      i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
      depth: 160, depthRange: [80, 240], probe: PROBE,
      hint: 'Right mid-axillary line, between the lower ribs, indicator toward the head.'
    },
    luq: {
      id: 'luq', name: 'Left flank', pos: 'supine', side: 'left', phi0: 115,
      home: { u: 0, v: -185, rot: 0, fan: 0, rock: 0, press: 0 },
      u: [-40, 40], v: [-250, -130],
      i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
      depth: 160, depthRange: [80, 240], probe: PROBE,
      hint: 'Left posterior axillary line — higher and further back than on the right — indicator toward the head, knuckles on the bed.'
    },
    pelvis: {
      id: 'pelvis', name: 'Suprapubic', pos: 'supine', side: 'front',
      home: { u: -12, v: -362, rot: 0, fan: 0, rock: 0, press: 4 },
      u: [-62, 38], v: [-395, -330],
      press: [0, 40], pressTilt: 0,
      i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
      depth: 140, depthRange: [80, 240], probe: PROBE,
      hint: 'Just above the pubic bone in the midline; aim down into the pelvis, behind the bone.'
    }
  };
  TEE.TTE.setWindows(WINDOWS, ['ruq', 'luq', 'pelvis']);
  TEE.Echo.setOptions({ enhance: true, spineSlab: 6 });   // posterior acoustic enhancement behind the bladder and fluid; a 6 mm half-thick slice for the vertebral bodies (v0.4)
})(typeof window !== 'undefined' ? window : globalThis);
