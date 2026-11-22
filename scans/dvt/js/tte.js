/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* tte.js — probe pose generator for surface windows (ENGINE FILE, shared by the cardiac,
   gastric and FAST apps — copy verbatim, never fork; see TEE.ENGINE in vec.js).

   The WINDOW TABLE lives in js/windows.js (one file per app) and is registered with
   TTE.setWindows(). This file only knows how to turn a window + a state into a pose.

   State: { u, v, rot, fan, rock, press }
     u, v   footprint centre on the skin (mm). Anterior windows: u = x (patient's left
            positive), v = z (cranial positive). Flank windows (W.side 'right'/'left'):
            u = arc length around the body from the window's centre line, positive toward
            the FRONT of the body; v = z.
     rot    turn about the beam axis; changes where the indicator points (0 = toward the head)
     fan    tilt PERPENDICULAR to the imaging plane, about the indicator axis.
     rock   tilt WITHIN the imaging plane, about the plane normal.
     press  how far the probe sinks into the abdominal wall (graded compression).
   Order is fixed and must not be reordered: rotate → fan → rock.

   PROBE: each window carries its probe { R, fov }: curvilinear R = 60 mm / 65° (gastric,
   FAST) or the point-apex 90° sector (R = 0, cardiac). pose() returns the virtual apex
   (R behind the footprint); echo.js fans the scan lines from it.
   A LINEAR array is { linear: true, width: <mm> } (DVT): a flat footprint with parallel scan
   lines, no apex behind the skin, so pose.R is forced to 0 and pose.lin carries the width.

   SCREEN CONVENTION: 'abdominal' puts the indicator marker on the LEFT of the screen,
   'cardiac' on the right; the display axes L/N follow it, the physical Nc/i do not, and
   scoring uses the physical plane.

   PATIENT POSITION: a string handed to Body.setPosition() ('supine', 'rld', 'decubitus',
   'trend'); each app decides what it means. Exposes TEE.TTE. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, B = TEE.Body, DEG = V.DEG;

  var CONVENTION = 'abdominal';
  function setConvention(c) { CONVENTION = c === 'cardiac' ? 'cardiac' : 'abdominal'; }
  function convention() { return CONVENTION; }

  var POSITION = 'supine';
  /* the body's position is set here AND in pose(): a raster of a stored pose must see the
     position the caller has set, not the one of the last pose() call */
  function setPosition(p) { POSITION = p || 'supine'; B.setPosition(POSITION); }
  function positionFor() { return POSITION; }
  function position() { return POSITION; }

  var PROBE = { R: 60, fov: 65 };                 // default probe if a window names none
  var WINDOWS = {}, ORDER = [];
  function setWindows(table, order) {
    WINDOWS = table; ORDER = order || Object.keys(table);
    TTE.WINDOWS = WINDOWS; TTE.ORDER = ORDER;
  }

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

  /* pose(window, state) → { tip, apex, R, fov, n, L, N, Nc, i, t, state, win, surf, pos }
       tip   centre of the footprint, 2 mm under the skin     apex  virtual apex, R behind it
       n     beam direction (into the body)                   L     screen-right direction
       N     plane normal for L (display)                     Nc    physical plane normal,
                                                                    used for scoring
       i     physical indicator direction                     t     elevational axis
     Returns null if the footprint falls off the torso. */
  function pose(w, state) {
    var W = WINDOWS[w]; if (!W) return null;
    var st = clampState(w, state);
    B.setPosition(POSITION);
    var S = B.surface(st.u, st.v, W); if (!S) return null;
    var n0 = S.n, base = S.p;
    if (W.press && st.press) {
      base = V.add(S.p, V.mul(n0, st.press));                 // sink into the compressible wall
      var tf = W.pressTilt ? (W.tiltV ? Math.max(0, Math.min(1, (st.v - W.tiltV[0]) / (W.tiltV[1] - W.tiltV[0]))) : 1) : 0;
      if (tf > 0) {
        var ax = V.norm(V.cross(n0, [0, 0, 1]));
        n0 = V.norm(V.rot(n0, ax, tf * (st.press / W.press[1]) * W.pressTilt * DEG));
      }
    }

    var i = V.perp(W.i0 || [0, 0, 1], n0);           // reference indicator, tangent to the skin
    i = V.rot(i, n0, st.rot * DEG);                  // rotate about the beam axis
    var e = V.cross(n0, i);                          // elevational axis (out of plane)

    var n = V.rot(n0, i, st.fan * DEG);              // fan: tilt out of plane, about the indicator
    e = V.rot(e, i, st.fan * DEG);

    n = V.rot(n, e, st.rock * DEG);                  // rock: tilt in plane, about the plane normal
    i = V.rot(i, e, st.rock * DEG);

    var L = CONVENTION === 'cardiac' ? i : V.mul(i, -1);
    var N = V.norm(V.cross(L, n)), Nc = V.norm(V.cross(i, n));
    n = V.norm(n);
    var tip = V.add(base, V.mul(n, 2)), pr = W.probe || PROBE;
    var lin = pr.linear ? (pr.width || 40) : 0, Rp = lin ? 0 : pr.R;
    return { tip: tip, apex: V.sub(tip, V.mul(n, Rp)), R: Rp, fov: pr.fov, lin: lin, n: n, L: V.norm(L), N: N, Nc: Nc, i: V.norm(i), t: V.norm(e),
      state: st, win: w, surf: S.p, pos: POSITION };
  }

  /* is the centre line of this pose blocked by bone or gas before `depth` mm? */
  function centreBlock(p, depth) {
    var A = TEE.Anatomy, o = p.tip, n = p.n;
    for (var t = 1.5; t < depth; t += 1) {
      if (A.blocking(o[0] + n[0] * t, o[1] + n[1] * t, o[2] + n[2] * t)) return t;
    }
    return null;
  }

  var TTE = TEE.TTE = {
    WINDOWS: WINDOWS, ORDER: ORDER, PROBE: PROBE, setWindows: setWindows, pose: pose, clampState: clampState, centreBlock: centreBlock,
    setConvention: setConvention, convention: convention,
    setPosition: setPosition, positionFor: positionFor, position: position, positionOverride: function () { return POSITION; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
