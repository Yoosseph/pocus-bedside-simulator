/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* windows.js — the DVT simulator's three surface windows on the leg (app file; the engine's
   tte.js turns a window + state into a probe pose).

   Every window is a patch AROUND the limb: phi0 = the window's centre line in degrees from
   the limb's ANTERIOR midline, positive toward +x in the leg frame (lateral on either leg,
   because the leg frame mirrors with the leg); u = arc length from that line, positive the
   same way; v = leg-frame z (0 at the inguinal crease, negative downward).

   press is the depth in MILLIMETRES that the probe sinks into the limb; the pressure of
   SPEC §7 is press / press[1], so the window's maximum press IS p = 1.

   i0 = [-1, 0, 0] makes rot = 0 the SHORT AXIS with the indicator toward the patient's right
   (SPEC dec. 4) on either leg — the abdominal convention then puts the patient's right on
   screen left, so the medial vein falls screen-left on the left leg and screen-right on the
   right leg (dec. 2) with no mirroring code at all. rot = 90 is the long axis (dec. 13).
   All numbers ⟨tune⟩. */
(function (G) {
  'use strict';
  var TEE = G.TEE, LINEAR = { linear: true, width: 40 }, CURVI = { R: 60, fov: 65 };
  var PRESS = [0, TEE.Leg.K.PRESS_MM];
  var WINDOWS = {
    groin: {
      id: 'groin', name: 'Groin', pos: 'supine', phi0: -5,
      home: { u: 0, v: -15, rot: 0, fan: 0, rock: 0, press: 0 },
      u: [-34, 30], v: [-150, 10],
      press: PRESS, pressTilt: 0,
      i0: [-1, 0, 0], lim: { rot: 180, fan: 45, rock: 45 },
      depth: 40, depthRange: [30, 60], probe: LINEAR,
      hint: 'Just below the inguinal crease, a little medial to the middle of the thigh; indicator to the patient’s right.'
    },
    thigh: {
      id: 'thigh', name: 'Distal medial thigh', pos: 'supine', phi0: -35,
      home: { u: 0, v: -300, rot: 0, fan: 0, rock: 0, press: 0 },
      u: [-38, 30], v: [-330, -150],
      press: PRESS, pressTilt: 0,
      i0: [-1, 0, 0], lim: { rot: 180, fan: 45, rock: 45 },
      depth: 50, depthRange: [30, 60], probe: LINEAR,
      hint: 'Anteromedial thigh, a hand’s breadth above the knee, where the vein dives under the artery.'
    },
    popliteal: {
      id: 'popliteal', name: 'Popliteal fossa', pos: 'supine', phi0: 170,
      home: { u: 0, v: -400, rot: 0, fan: 0, rock: 0, press: 0 },
      u: [-30, 30], v: [-440, -360],
      press: PRESS, pressTilt: 0,
      i0: [-1, 0, 0], lim: { rot: 180, fan: 45, rock: 45 },
      depth: 40, depthRange: [30, 60], probe: LINEAR,
      hint: 'Behind the knee with the knee bent; the vein lies between the skin and the artery.'
    }
  };
  TEE.TTE.setWindows(WINDOWS, ['groin', 'thigh', 'popliteal']);
  TEE.TTE.setConvention('abdominal');
  /* absolute depth attenuation, per mm (SPEC §3): 0.010 leaves the 4 cm default image exactly
     as the historic renderer drew it and darkens only deeper settings. */
  TEE.Echo.setOptions({ attenAbs: 0.010, texScale: 0.45 });   // finer speckle: 5-13 MHz linear array  ⟨tune⟩
  TEE.Leg.registerGreys();
  TEE.Leg.CURVI = CURVI;                              // the Explore-only curvilinear option
})(typeof window !== 'undefined' ? window : globalThis);
