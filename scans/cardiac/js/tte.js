/* tte.js — transthoracic probe pose for the parasternal, apical and subcostal windows.
   © 2026 POCUS Bedside Simulator contributors

   State per window: { u, v, rot, fan, rock }
     u, v   footprint position on the skin (mm): u ≈ patient's left, v ≈ cranial
     rot    turn about the beam axis; changes where the indicator points
     fan    tilt PERPENDICULAR to the imaging plane, about the indicator axis.
            The plane sweeps through tissue, e.g. PSAX base → apex.
     rock   tilt WITHIN the imaging plane, about the plane normal.
            Brings an off-centre structure to the centre, e.g. rocking toward the apex in A4C.

   Order is fixed and must not be reordered: rotate → fan → rock.

   Screen convention is CARDIOLOGY: the indicator is on the RIGHT of the screen, so L = +i.
   Flipping CONVENTION to 'em' puts it on the left and mirrors every view. Locked to
   'cardiology' on 11 Sep 2026, including the two IVC views.

   Each window declares the patient position it is scanned in. Parasternal and apical are
   authored in left lateral decubitus, subcostal supine; pose() sets it, so callers never
   have to. Exposes TEE.TTE. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, B = TEE.Body, DEG = V.DEG;

  var CONVENTION = 'cardiology';                 // 'cardiology' → indicator screen right
  function setConvention(c) { CONVENTION = c === 'em' ? 'em' : 'cardiology'; }
  function convention() { return CONVENTION; }

  /* Global patient-position toggle (locked decision 3). null = each window's clinical
     position (parasternal/apical decubitus, subcostal supine), which is what the views are
     calibrated in. 'supine' or 'decubitus' overrides it for every window: the torso shifts
     around the fixed heart, so the same footprint gives a different picture. */
  var POS_OVERRIDE = null;
  function setPosition(p) { POS_OVERRIDE = (p === 'supine' || p === 'decubitus') ? p : null; }
  function positionFor(w) { return POS_OVERRIDE || WINDOWS[w].pos; }

  var WINDOWS = {
    parasternal: {
      id: 'parasternal', name: 'Parasternal', pos: 'decubitus',
      home: { u: 13, v: 25, rot: 0, fan: 0, rock: 0 },
      u: [6, 34], v: [-24, 66],                  // left sternal border, 2nd–5th spaces
      i0: [-0.52, 0, 0.85],                      // reference indicator: toward the right shoulder
      lim: { rot: 180, fan: 62, rock: 45 },
      depth: 170,
      hint: 'Left sternal border. Slide up or down a space at a time.'
    },
    apical: {
      id: 'apical', name: 'Apical', pos: 'decubitus',
      home: { u: 57, v: -47, rot: 0, fan: -25, rock: 0 },
      u: [34, 82], v: [-72, -24],                // point of maximal impulse, 5th space
      i0: [1, 0, 0.12],                          // indicator toward the patient's left
      lim: { rot: 180, fan: 35, rock: 30 },
      depth: 180,
      hint: 'Over the apex beat, aiming up the long axis of the heart.'
    },
    subcostal: {
      id: 'subcostal', name: 'Subcostal', pos: 'supine',
      home: { u: -20, v: -88, rot: 0, fan: -45, rock: 0 },
      u: [-40, -6], v: [-112, -68],              // below the xiphoid, right of midline
      press: [0, 42], pressTilt: 72,             // wall compresses AND the surface turns cranial
      i0: [1, 0, 0],                             // indicator toward the patient's left
      lim: { rot: 180, fan: 62, rock: 35 },
      depth: 220,
      hint: 'Flat under the xiphoid, aiming up under the costal margin.'
    }
  };
  var ORDER = ['parasternal', 'apical', 'subcostal'];

  function clampState(w, st) {
    var W = WINDOWS[w], o = {};
    o.u = Math.max(W.u[0], Math.min(W.u[1], st.u));
    o.v = Math.max(W.v[0], Math.min(W.v[1], st.v));
    o.rot = Math.max(-W.lim.rot, Math.min(W.lim.rot, st.rot || 0));
    o.fan = Math.max(-W.lim.fan, Math.min(W.lim.fan, st.fan || 0));
    o.rock = Math.max(-W.lim.rock, Math.min(W.lim.rock, st.rock || 0));
    if (W.press) o.press = Math.max(W.press[0], Math.min(W.press[1], st.press || 0));
    return o;
  }

  /* pose(window, state) → { tip, n, L, N, Nc, i, t, state, win, surf, pos }
       n   beam direction (into the body)      L   screen-right direction (follows CONVENTION)
       N   plane normal for L (display)        Nc  plane normal in cardiology convention —
                                                   the physical plane, used for scoring
       i   physical indicator direction         t   elevational axis (out of plane)
     Returns null if the footprint falls off the torso. */
  function pose(w, state) {
    var W = WINDOWS[w]; if (!W) return null;
    var st = clampState(w, state);
    var pos = positionFor(w);
    B.setPosition(pos);
    var S = B.surface(st.u, st.v); if (!S) return null;
    var n0 = S.n, base = S.p;
    if (W.press && st.press) {
      base = V.add(S.p, V.mul(n0, st.press));                 // sink into the compressible wall
      var ax = V.norm(V.cross(n0, [0, 0, 1]));                // turn the face cranially with it
      n0 = V.norm(V.rot(n0, ax, (st.press / W.press[1]) * (W.pressTilt || 0) * DEG));
    }

    var i = V.perp(W.i0, n0);                        // reference indicator, tangent to the skin
    i = V.rot(i, n0, st.rot * DEG);                  // rotate about the beam axis
    var e = V.cross(n0, i);                          // elevational axis (out of plane)

    var n = V.rot(n0, i, st.fan * DEG);              // fan: tilt out of plane, about the indicator
    e = V.rot(e, i, st.fan * DEG);

    n = V.rot(n, e, st.rock * DEG);                  // rock: tilt in plane, about the plane normal
    i = V.rot(i, e, st.rock * DEG);

    var L = CONVENTION === 'cardiology' ? i : V.mul(i, -1);
    var N = V.norm(V.cross(L, n)), Nc = V.norm(V.cross(i, n));
    return { tip: V.add(base, V.mul(n, 2)), n: V.norm(n), L: V.norm(L), N: N, Nc: Nc, i: V.norm(i), t: V.norm(e),
      state: st, win: w, surf: S.p, pos: pos };
  }

  /* is the centre line of this pose blocked by rib or lung before it reaches the heart? */
  function centreBlock(p, depth) {
    var A = TEE.Anatomy, MAT = A.MAT, o = p.tip, n = p.n;
    for (var t = 1.5; t < depth; t += 1) {
      var m = A.classify(o[0] + n[0] * t, o[1] + n[1] * t, o[2] + n[2] * t) >> 8;
      if (m === MAT.AIR || m === MAT.BONE) return t;
    }
    return null;
  }

  TEE.TTE = {
    WINDOWS: WINDOWS, ORDER: ORDER, pose: pose, clampState: clampState, centreBlock: centreBlock,
    setConvention: setConvention, convention: convention,
    setPosition: setPosition, positionFor: positionFor, positionOverride: function () { return POS_OVERRIDE; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
