/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* views.js — the six compression points as Acquire targets, and the scoring rule.

   Each view has:
     window    'groin' | 'thigh' | 'popliteal'
     target    anatomic definition, used by tools/calibrate.js to find the canonical state:
                 pts     landmarks that must lie in the plane and inside the image
                 normal  required plane normal (± normBand degrees free) — for a short-axis
                         cut of a limb vessel this is the limb's own axis
                 centre  landmark held near the image's centre line (always the VEIN: SPEC
                         dec. 14 wants the vein centred and the artery beside it)
                 right   landmarks that must fall on the RIGHT of the screen
                 left    landmarks that must fall on the LEFT of the screen
               right/left rule out the mirrored plane; every view must have them. They are
               BODY-frame points, so they flip with the leg on their own and the mirrored
               leg needs no mirrored code (SPEC dec. 2).
     req       structures that must be visible, by lumen area (SPEC dec. 14)
     unshadowed  structures whose own area must not be behind bone
     excl      structures that must NOT be visible

   SCORING (route-independent — the plane in the body, not the controls):
     PASS = every req satisfied AND the plane normal within 25° of canonical AND the beam
            within 40° AND the vein's centre within 14 mm of the plane and inside the image
            AND the centre ray not blocked within 40 mm AND, for a stored CLIP, the artery
            indented by at least the locked fraction (SPEC dec. 8).
     ★★ = plane ≤ 12° and landmark ≤ 6 mm;  ★★★ = plane ≤ 6° and landmark ≤ 3 mm.
     Hints used → maximum ★★.                                        Exposes TEE.Views. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, Echo = TEE.Echo, TTE = TEE.TTE, Leg = TEE.Leg, K = Leg.K;

  var REF = { leg: 'left', thrombus: 'none', extent: 40, echogenicity: 'invisible',
    occlusion: 'occlusive', mimic: 'none', gsvJunction: false, habitus: 'normal' };
  function under(c, fn) { var c0 = Leg.getCase(); Leg.setCase(c); try { return fn(); } finally { Leg.setCase(c0); } }

  var TOL = { plane: 25, beam: 40, land: 14, plane2: 12, land2: 6, plane3: 6, land3: 3 };
  var MIN_AREA = 0.02;                       // cm²: a structure smaller than this is not "seen"  ⟨tune⟩
  var MIN_OF = { PERF: 0.012, PFA: 0.03, DFV: 0.03, GSV: 0.04 };   // small vessels, by their own calibre  ⟨tune⟩
  function minFor(s) { return MIN_OF[s] != null ? MIN_OF[s] : MIN_AREA; }

  /* landmarks for a point, under whatever case is current (so they mirror with the leg) */
  function marks(pt) {
    var v = Leg.sectionAt(Leg.BY[pt.vein], pt.z), a = Leg.sectionAt(Leg.BY[pt.art], pt.z);
    if (!v || !a) return null;
    return {
      vein: Leg.toBody([v.cx, v.cy, pt.z]),
      art: Leg.toBody([a.cx, a.cy, pt.z]),
      normal: [0, 0, 1]                       // the limb runs along body z: a short-axis cut
    };
  }

  var LIST = Leg.POINTS.map(function (pt) {
    return {
      id: pt.id, n: pt.n, name: pt.name, short: 'Point ' + pt.n, window: pt.win, point: pt,
      scoreDepth: TTE.WINDOWS[pt.win].depth,
      req: pt.req.slice(), unshadowed: [pt.vein, pt.art], excl: [],
      vein: pt.vein, art: pt.art
    };
  });
  var BY = {}; LIST.forEach(function (v) { BY[v.id] = v; });

  function target(v) {
    var m = marks(v.point); if (!m) return null;
    return { normal: m.normal, normBand: 20, pts: [m.vein, m.art], centre: m.vein,
      right: [m.art], left: [m.vein] };
  }

  /* ---------- rendering a state ---------- */
  function rasterFor(v, state, px, opt) {
    var p = TTE.pose(v.window, state); if (!p) return null;
    Leg.fromPose(p);                               // the pressure this state implies (SPEC §7)
    var r = Echo.raster(p, v.scoreDepth, px || 0.3, opt || { bins: 161, step: 1 });
    r.poseOut = p;
    return r;
  }

  /* How far the centre ray must stay clear of bone: only as far as the TARGET. The distal
     femur lies behind the popliteal vessels in every living knee, so a fixed 40 mm rule would
     fail point 5 for anatomy the learner cannot do anything about. */
  function clearDepth(v, p) {
    var t = target(v); if (!t) return 40;
    return Math.min(v.scoreDepth, V.len(V.sub(t.pts[1], p.tip)) + 3);
  }

  /* ---------- what is on screen ---------- */
  function structureCheck(v, r) {
    var a = Leg.areasOf(r), missing = [], seen = {};
    v.req.forEach(function (s) {
      var q = a[s] ? a[s].lumen : 0;
      seen[s] = q;
      if (q < minFor(s)) missing.push(s);
    });
    return { missing: missing, seen: seen, ok: !missing.length };
  }

  /* ---------- the answer key, computed from the rendered frames, never from the case ----------
     A CLIP is two rasters of the same plane: at rest and at the learner's maximum pressure.
       compressible      the vein's lumen has gone to zero and the artery was indented enough
       non-compressible  lumen remains at an adequate compression  -> DVT
       inadequate        the artery never indented by the locked fraction
     The artery's lateral semi-axis does not change with pressure, so the ratio of its total
     (lumen + wall) AREA between the two frames IS its anteroposterior indentation. It must be
     the OUTER area: decisions 7 and 8 lock the artery's outer diameter, and the lumen alone
     falls faster than that, because the wall keeps a fixed thickness while the lumen thins. */
  var RESIDUAL = 0.25;      // a vein flattened to less than this fraction of its resting
                            // cross-section has compressed  ⟨tune⟩
  function veinOuter(a, sid) { return a[sid].lumen + a[sid].wall + a.CLOT; }
  function callOnClip(v, rest, press) {
    var ar = Leg.areasOf(rest), ap = Leg.areasOf(press);
    var a0 = ar[v.art].lumen + ar[v.art].wall, a1 = ap[v.art].lumen + ap[v.art].wall;
    var indent = a0 > 0 ? 1 - a1 / a0 : 0;
    /* What the learner judges is whether the VEIN FLATTENED — its whole cross-section, wall
       and any thrombus in it, not just the black part. An occluded vein keeps its full
       cross-section and shows no lumen at all, so a lumen-only rule would have read it as
       compressed; a non-occlusive clot keeps part of it. */
    var o0 = veinOuter(ar, v.vein), o1 = veinOuter(ap, v.vein);
    var residual = o0 > 0 ? o1 / o0 : 0;
    var clot = Leg.clotVisible(press);
    var adequate = indent >= K.ART_INDENT * K.ADEQUATE - 1e-6;
    var call = !adequate ? 'inadequate' : (residual > RESIDUAL ? 'non-compressible' : 'compressible');
    return { call: call, adequate: adequate, indent: indent, residual: residual,
      restOuter: o0, pressOuter: o1, restLumen: ar[v.vein].lumen, pressLumen: ap[v.vein].lumen,
      clotArea: clot, echodensity: clot > MIN_AREA };
  }

  /* ---------- scoring one stored state ---------- */
  function score(id, state, hints, clip) {
    var v = BY[id], t = target(v), out = { id: id, pass: false, stars: 0, why: [] };
    var r = rasterFor(v, state, 0.3);
    if (!r) { out.why.push('offLimb'); return out; }
    var p = r.poseOut;
    var blk = TTE.centreBlock(p, clearDepth(v, p));
    if (blk != null) { out.why.push('blockedWindow'); out.block = blk; }
    var sc = structureCheck(v, r);
    if (!sc.ok) out.why.push('missing');
    out.missing = sc.missing; out.seen = sc.seen;
    /* plane and beam, against the canonical plane in LEG space (route-independent) */
    var dn = Math.acos(Math.min(1, Math.abs(V.dot(p.Nc, V.norm(t.normal))))) / V.DEG;
    var can = TEE.CANON && TEE.CANON[id];
    if (can) dn = Math.acos(Math.min(1, Math.abs(V.dot(p.Nc, can.Nc)))) / V.DEG;
    out.plane = dn;
    var beam = can ? Math.acos(Math.min(1, V.dot(p.n, can.n))) / V.DEG : 0;
    out.beam = beam;
    /* landmark: the vein's centre, distance from the plane */
    var d = Math.abs(V.dot(V.sub(t.centre, p.tip), p.Nc));
    out.land = d;
    /* mirror: the artery must be on the same side of the screen as it is at the CANONICAL
       plane of the case in hand. The canonical L is stored from the left leg, so it cannot be
       used on the right one — the side is recomputed under the current case instead. */
    var side = V.dot(V.sub(t.right[0], t.centre), p.L), want = side;
    if (can) { var cp = TTE.pose(v.window, can.state); if (cp) want = V.dot(V.sub(t.right[0], t.centre), cp.L); }
    out.mirrored = side * want < 0;
    if (out.mirrored) out.why.push('mirrored');
    if (clip) { out.clip = clip; if (!clip.adequate) out.why.push('compressHarder'); }
    if (Leg.press() > K.REST_WARN) out.why.push('restingPressure');
    out.pass = !out.why.length && dn <= TOL.plane && beam <= TOL.beam && d <= TOL.land;
    if (out.pass) {
      out.stars = 1;
      if (dn <= TOL.plane2 && d <= TOL.land2) out.stars = 2;
      if (dn <= TOL.plane3 && d <= TOL.land3) out.stars = 3;
      if (hints) out.stars = Math.min(out.stars, 2);
    }
    return out;
  }

  /* ---------- health: does the stored canonical state still render its view? ---------- */
  function health(id) {
    var v = BY[id], can = TEE.CANON && TEE.CANON[id];
    if (!can) return { ok: false, missing: ['(not calibrated)'], unwanted: [] };
    return under(can.ref || REF, function () {
      var r = rasterFor(v, can.state, 0.25, { bins: 181, step: 0.8 });
      if (!r) return { ok: false, missing: ['(no pose)'], unwanted: [] };
      var sc = structureCheck(v, r);
      var blk = TTE.centreBlock(r.poseOut, clearDepth(v, r.poseOut));
      var unwanted = blk != null ? ['blocked@' + blk.toFixed(0)] : [];
      return { ok: sc.ok && !unwanted.length, missing: sc.missing, unwanted: unwanted, seen: sc.seen, raster: r };
    });
  }

  /* ---------- which view is the learner nearest? ---------- */
  function nearestPose(win, state) {
    var best = null;
    LIST.forEach(function (v) {
      if (v.window !== win) return;
      var can = TEE.CANON && TEE.CANON[v.id]; if (!can) return;
      var p = TTE.pose(win, state); if (!p) return;
      var t = target(v); if (!t) return;
      var dn = Math.acos(Math.min(1, Math.abs(V.dot(p.Nc, can.Nc)))) / V.DEG;
      var d = Math.abs(V.dot(V.sub(t.centre, p.tip), p.Nc)) + V.len(V.sub(t.centre, p.tip)) * 0.15;
      var s = dn + d;
      if (!best || s < best.s) best = { s: s, id: v.id, name: v.name, plane: dn, land: d };
    });
    return best;
  }

  /* a sweep either side of a state, for the mimic clips of SPEC dec. 15 */
  function sweepFor(id, state, mm) {
    var v = BY[id], d = mm || 10;
    return [-d, 0, d].map(function (k) { return Object.assign({}, state, { v: state.v + k }); });
  }

  TEE.Views = { LIST: LIST, BY: BY, REF: REF, TOL: TOL, MIN_AREA: MIN_AREA, RESIDUAL: RESIDUAL, minFor: minFor, clearDepth: clearDepth, veinOuter: veinOuter,
    target: target, marks: marks, rasterFor: rasterFor, structureCheck: structureCheck,
    callOnClip: callOnClip, score: score, health: health, nearestPose: nearestPose,
    sweepFor: sweepFor, under: under };
})(typeof window !== 'undefined' ? window : globalThis);
