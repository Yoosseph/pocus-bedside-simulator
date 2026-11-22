/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* views.js — the renal-GU views, their anatomic definitions and the scoring rule.

   Each view has:
     window    'ruq' | 'luq' | 'pelvis'
     target    anatomic definition used ONLY by tools/calibrate.js to find the canonical state:
                 pts     landmarks that must lie in the plane and inside the wedge
                 normal  required plane normal (± normBand degrees free)
                 centre  landmark held near the wedge's centre line
                 right   landmarks that must fall on the RIGHT of the screen
                 left    landmarks that must fall on the LEFT of the screen
               right/left rule out the mirrored plane; every view must have them.
     req       structures that must be visible (min area set by calibration). An entry may be
               an ARRAY of alternatives: any one of them, at 30 % of ITS wanted area, satisfies
               it — the tissue behind the bladder is a uterus in one sex and a prostate or the
               rectum in the other, so one bladder target serves both sexes.
     bonus     structures named when seen, never required
     unshadowed  structures whose own in-plane area must be visible, not behind ribs (the
               calibration penalises the shadowed fraction of THIS organ, not just of the wedge)
     excl      structures that must NOT be visible (max area, cm²)
     caudal    which motion aims the plane toward the feet ('fan' or 'rock'): the sweep Read uses
               to find a small bladder or the balloon at its floor (sweepFor)
     anchor    landmark that must lie close to the plane and inside the wedge
     ref       the reference case the canonical image is rendered with (always a normal case)

   Structure areas come from the SHADOWED raster: anything behind bone or gas is not
   visible and does not count. Finding a clear rib space is therefore part of the score.

   SCORING (route-independent — the plane in the body, not the controls):
     PASS = every req satisfied AND every excl ≤ max area AND plane normal within 25° of
            canonical AND beam within 40° AND anchor within 14 mm of the plane and inside
            the wedge AND the centre ray not blocked within 40 mm.
     ★★  = plane ≤ 12° and anchor ≤ 6 mm;  ★★★ = plane ≤ 6° and anchor ≤ 3 mm.
     Hints used → maximum ★★.   (SPEC §1 decision 15)                Exposes TEE.Views. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, B = TEE.Body, R = TEE.Renal, RL = R.L;

  var NORMAL_K = { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' };
  var REF = { right: NORMAL_K, left: NORMAL_K, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'f', fluid: 0 };
  var REF_M = { right: NORMAL_K, left: NORMAL_K, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'm', fluid: 0 };
  function val(p) { return typeof p === 'function' ? p() : p; }
  function under(ref, fn) { var c0 = R.getCase(); R.setCase(ref); try { return fn(); } finally { R.setCase(c0); } }

  /* landmarks evaluated under the reference case (the calibration renders that case) */
  var P = under(REF, function () {
    var o = {}; Object.keys(RL).forEach(function (k) { o[k] = val(RL[k]); });
    var rk = R.kidney('right'), lk = R.kidney('left');
    // the long-axis plane is the kidney's own coronal plane (long axis × width axis: normal eA), which the
    // posterolateral flank looks along; the short-axis plane is normal to the long axis
    o.RK_LONG_N = rk.eA.slice(); o.LK_LONG_N = lk.eA.slice();
    o.RK_SHORT_N = rk.eL.slice(); o.LK_SHORT_N = lk.eL.slice();
    return o;
  });
  var TRANS_TILT = V.norm([0, 0.5, -0.866]);                     // transverse plane aimed 30° caudally into the pelvis (FAST)

  var LIST = [
    { id: 'rk-long', name: 'Right kidney, long axis', short: 'R kidney · long', window: 'ruq', scoreDepth: 160,
      target: { normal: P.RK_LONG_N, normBand: 20, pts: [P.RK_UP, P.RK_LO, P.RK_C], centre: P.RK_C, right: [P.RK_LO], left: [P.RK_UP] },
      seed: { u: -55, v: -194, rot: 13, fan: -24, rock: 15 },   // found by a grid over the coronal plane: both poles and the pyramid ring lit between the FAST rib shadows (kept only if it renders better than the search's optimum)
      anchor: P.RK_C, req: ['RKID', 'RK_UP', 'RK_LO', 'LIVER'], bonus: ['RK_PYR', 'LTIP'], excl: ['LV', 'RV'], unshadowed: ['RKID'], want: { RKID: 12, RK_UP: 2, RK_LO: 2, LIVER: 4, RK_PYR: 2, LTIP: 1 }, ref: REF,
      how: 'Probe on the right flank in the mid-axillary line, between the lower ribs, indicator toward the head. Rotate until the kidney is longest on screen: upper pole on the left, lower pole on the right, the liver above it.',
      teach: 'Right kidney, long axis: the whole kidney pole to pole with its dark cortex, dark pyramids and bright central sinus, the liver as the window. Hydronephrosis shows as black branches inside the bright sinus.' },

    { id: 'rk-short', name: 'Right kidney, short axis', short: 'R kidney · short', window: 'ruq', scoreDepth: 160,
      target: { normal: P.RK_SHORT_N, normBand: 20, pts: [P.RK_C, P.RK_HIL, P.RK_LAT], centre: P.RK_C, right: [P.RK_POST], left: [P.RK_ANT] },
      anchor: P.RK_C, req: ['RKID', 'RK_HIL', 'LIVER'], bonus: ['RK_VEIN'], excl: ['LV', 'RV'], unshadowed: ['RKID'], want: { RKID: 8, RK_HIL: 0.4, LIVER: 4, RK_VEIN: 0.2 }, ref: REF,
      how: 'From the long axis, rotate 90° clockwise so the indicator points anteriorly: the kidney in cross-section, C-shaped, its hilum opening toward the midline with the renal vein leaving it.',
      teach: 'Right kidney, short axis: the C-shaped section through the hilum. Hollow structures at the hilum are vessels, not calyces — check them in the long axis.' },

    { id: 'lk-long', name: 'Left kidney, long axis', short: 'L kidney · long', window: 'luq', scoreDepth: 160,
      target: { normal: P.LK_LONG_N, normBand: 20, pts: [P.LK_UP, P.LK_LO, P.LK_C], centre: P.LK_C, right: [P.LK_LO], left: [P.LK_UP] },
      seed: { u: -42, v: -149, rot: -19, fan: 29, rock: -5 },
      anchor: P.LK_C, req: ['LKID', 'LK_UP', 'LK_LO', 'SPLEEN'], bonus: ['LK_PYR', 'DIAPHRAGM'], excl: ['LV', 'RV'], unshadowed: ['LKID'], want: { LKID: 12, LK_UP: 2, LK_LO: 2, SPLEEN: 3, LK_PYR: 2, DIAPHRAGM: 0.8 }, ref: REF,
      how: 'Probe on the left flank in the posterior axillary line — higher and further back than on the right, knuckles on the bed — indicator toward the head. Rotate until the kidney is longest: spleen and upper pole on the left of the screen.',
      teach: 'Left kidney, long axis: pole to pole under the spleen. The left kidney sits higher and further back than the right; its window is the spleen, not the liver.' },

    { id: 'lk-short', name: 'Left kidney, short axis', short: 'L kidney · short', window: 'luq', scoreDepth: 160,
      target: { normal: P.LK_SHORT_N, normBand: 20, pts: [P.LK_C, P.LK_HIL, P.LK_LAT], centre: P.LK_C, right: [P.LK_POST], left: [P.LK_ANT] },
      anchor: P.LK_C, req: ['LKID', 'LK_HIL'], bonus: ['SPLEEN', 'LK_VEIN'], excl: ['LV', 'RV'], unshadowed: ['LKID'], want: { LKID: 8, LK_HIL: 0.4, SPLEEN: 3, LK_VEIN: 0.2 }, ref: REF,
      how: 'From the long axis, rotate 90° clockwise so the indicator points anteriorly: the left kidney in cross-section with its hilum toward the midline.',
      teach: 'Left kidney, short axis: the C-shaped section through the hilum; the spleen may sit at the upper edge of the picture.' },

    { id: 'bl-trans', name: 'Bladder, transverse', short: 'Bladder · transverse', window: 'pelvis', scoreDepth: 140,
      target: { normal: TRANS_TILT, normBand: 22, pts: [P.BL_C, P.BL_R, P.BL_L], centre: P.BL_C, right: [P.BL_L], left: [P.BL_R] },
      anchor: P.BL_C, req: [['BLADDER', 'FOLEY'], ['POUCH', 'FF_PEL'], ['UTERUS', 'PROST', 'SEMV', 'RECTUM']], bonus: [], excl: [], caudal: 'fan', want: { BLADDER: 14, POUCH: 1.5, FF_PEL: 1.5, UTERUS: 2.5, PROST: 1, SEMV: 0.3, RECTUM: 0.5, FOLEY: 0.5 }, ref: REF,
      how: 'Just above the pubic bone, indicator to the patient\'s right, beam aimed down into the pelvis behind the bone. The bladder fills the near field; its posterior wall and the tissue behind it lie deep.',
      teach: 'Bladder, transverse: the bladder in cross-section — measure its width and its anteroposterior depth here. A Foley balloon is a round anechoic ball with a bright rim inside the lumen.' },

    { id: 'bl-sag', name: 'Bladder, sagittal', short: 'Bladder · sagittal', window: 'pelvis', scoreDepth: 140,
      target: { normal: [1, 0, 0], normBand: 12, pts: [P.BL_C, P.BL_DOME, P.BL_BASE], centre: P.BL_C, right: [P.BL_BASE], left: [P.BL_DOME] },
      anchor: P.BL_C, req: [['BLADDER', 'FOLEY'], ['BL_NECK', 'FOLEY'], ['UTERUS', 'RECTUM', 'PROST']], bonus: [['POUCH', 'FF_PEL'], 'CATH'], excl: [], caudal: 'rock', want: { BLADDER: 14, BL_NECK: 0.4, UTERUS: 3, RECTUM: 0.5, PROST: 1, POUCH: 1.5, FF_PEL: 1.5, FOLEY: 0.5, CATH: 0.1 }, ref: REF,
      how: 'Rotate 90° from the transverse view so the indicator points to the head: the bladder in long axis, its dome on the left of the screen, its neck on the right, the uterus or rectum behind it.',
      teach: 'Bladder, sagittal: the bladder in long axis — measure its cranio-caudal length here. The balloon sits at the neck; a balloon seen below the neck, in the urethra, is a misplaced Foley.' }
  ];

  var BY = {}; LIST.forEach(function (v) { BY[v.id] = v; });
  var BASIC = LIST.slice();
  var GROUPS = [
    { id: 'ruq', name: 'Right flank', ids: ['rk-long', 'rk-short'], adv: [] },
    { id: 'luq', name: 'Left flank', ids: ['lk-long', 'lk-short'], adv: [] },
    { id: 'pelvis', name: 'Suprapubic', ids: ['bl-trans', 'bl-sag'], adv: [] }
  ];
  var PLANES = ['rk-long', 'rk-short', 'lk-long', 'lk-short', 'bl-trans', 'bl-sag'];
  function forCase(plane) { return BY[plane]; }

  var TOL = { pass: { plane: 25, beam: 40, anchor: 14 }, two: { plane: 12, anchor: 6 }, three: { plane: 6, anchor: 3 } };

  /* Wanted visible area (cm²) per required structure. Shared by tools/calibrate.js (the
     objective) and health() below, so "calibrated" and "recognisable" mean the same thing. */
  var WANT = { DIAPHRAGM: 0.8, LTIP: 1.2, POUCH: 1.5, FF_PEL: 1.5, RECTUM: 0.5, SEMV: 0.3, PROST: 1 }, WANT_DEFAULT = 5.0;
  function want(v, s) { return (v.want && v.want[s] != null) ? v.want[s] : (WANT[s] != null ? WANT[s] : WANT_DEFAULT); }
  /* a requirement is a structure name or a list of alternatives (the first is the reference case's) */
  function reqName(r) { return Array.isArray(r) ? r[0] : r; }
  function reqArea(ar, r) { if (!Array.isArray(r)) return ar[r] || 0; var best = 0; r.forEach(function (s) { best = Math.max(best, ar[s] || 0); }); return best; }
  function reqWant(v, r) { return want(v, reqName(r)); }
  function reqKey(r) { return Array.isArray(r) ? r.join('|') : r; }
  /* satisfied: a plain requirement at its calibrated minimum (or 30 % of its want); a list when
     ANY alternative shows 30 % of its own want */
  function reqSatisfied(v, c, ar, r) {
    if (!Array.isArray(r)) { var key = r, need = c && c.req && c.req[key] != null ? c.req[key] : 0.3 * want(v, r); return (ar[r] || 0) >= need; }
    for (var i = 0; i < r.length; i++) if ((ar[r[i]] || 0) >= 0.3 * want(v, r[i])) return true;
    return false;
  }

  function canon(id) { return (TEE.CANON || {})[id]; }

  /* run fn with the view's reference case, then put the learner's back */
  function withRef(v, fn) {
    var c0 = R.getCase(), p0 = TEE.TTE.position();
    R.setCase(v.ref || REF); TEE.TTE.setPosition('supine');
    try { return fn(); } finally { R.setCase(c0); TEE.TTE.setPosition(p0); }
  }

  /* health(id): is the stored canonical image of this view actually recognisable?
     Every required structure must be visible — at least 30 % of its wanted area — and no
     excluded structure may exceed 1.5 cm². Measured on the rendered, shadowed raster at the
     reference case, never assumed. */
  var healthCache = {};
  function health(id) {
    if (healthCache[id]) return healthCache[id];
    var v = BY[id], c = canon(id);
    if (!c) return (healthCache[id] = { ok: false, missing: ['no canonical state'], unwanted: [] });
    return (healthCache[id] = withRef(v, function () {
      var pose = TEE.TTE.pose(v.window, c.state);
      var r = TEE.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4 }), ar = TEE.Echo.areas(r), miss = [], extra = [];
      v.req.forEach(function (s) {
        if (!reqSatisfied(v, null, ar, s)) miss.push({ sid: reqKey(s), area: reqArea(ar, s), want: reqWant(v, s) });
      });
      v.excl.forEach(function (s) { var a = ar[s] || 0; if (a > 1.5) extra.push({ sid: s, area: a }); });
      var self = score(id, c.state, false), selfOK = !!(self.pass && self.stars === 3);
      var cb = TEE.TTE.centreBlock(pose, 80);
      return { ok: !miss.length && !extra.length && selfOK, selfOK: selfOK, self: self, missing: miss, unwanted: extra, areas: ar, blocked: blockedFraction(r), centreBlocked: cb };
    }));
  }
  function shown(v) { return v.tier !== 'advanced' || health(v.id).ok; }

  /* geometric match of a pose against a view's canonical plane. Uses the PHYSICAL plane
     normal (pose.Nc) so the score is the same whichever way the screen is flipped. */
  function planeMatch(v, pose) {
    var c = canon(v.id); if (!c) return null;
    var plane = V.angle(pose.Nc || pose.N, c.N) / V.DEG, beam = V.angle(pose.n, c.n) / V.DEG;
    var rel = V.sub(c.anchor, pose.apex || pose.tip), dist = Math.abs(V.dot(rel, pose.N));
    var ax = V.dot(rel, pose.L), ay = V.dot(rel, pose.n), Rr = pose.R || 0, half = (pose.fov || 90) / 2 * V.DEG;
    var rho = Math.sqrt(ax * ax + ay * ay);
    var inSector = rho > Rr + 5 && Math.abs(Math.atan2(ax, ay)) < half * 0.95 && rho < Rr + v.scoreDepth;
    return { plane: plane, beam: beam, anchor: dist, inSector: inSector };
  }

  /* fraction of the wedge lost behind bone or gas — drives the "right plane, blocked
     window" message, which must be distinguishable from "wrong plane" */
  function blockedFraction(r) {
    var sh = A.SIDX.SHADOW, tot = 0, k;
    for (k = 0; k < r.inS.length; k++) if (r.inS[k]) tot++;
    return tot ? r.cnt[sh] / tot : 0;
  }

  /* adequacy of an image for a view: required structures visible, unwanted absent.
     `c.req` (from the calibration) holds the minimum areas of the plain requirements; without
     a canonical state the 30 %-of-wanted rule is used, so Read can grade generated images the
     same way. */
  function structureCheck(v, pose, rasterOpt) {
    var c = canon(v.id), r = TEE.Echo.raster(pose, v.scoreDepth, 1.2, rasterOpt || { bins: 121, step: 1.4 });
    var ar = TEE.Echo.areas(r), miss = [], extra = [];
    v.req.forEach(function (s) { if (!reqSatisfied(v, c, ar, s)) miss.push(reqKey(s)); });
    v.excl.forEach(function (s) { var max = c && c.excl && c.excl[s] != null ? c.excl[s] : 1.5; if ((ar[s] || 0) > max) extra.push(s); });
    return { ok: !miss.length && !extra.length, missing: miss, unwanted: extra, areas: ar, blocked: blockedFraction(r), raster: r };
  }

  function score(id, state, hintsUsed) {
    var v = BY[id], pose = TEE.TTE.pose(v.window, state);
    if (!pose) return { pass: false, stars: 0, offTorso: true };
    var m = planeMatch(v, pose), s = structureCheck(v, pose);
    var geomOK = m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector;
    /* footprint on bone or gas: the centre of the beam stops within 4 cm of the skin. The
       plane may still be right, but an image whose middle is shadow is not the view. */
    var cb = TEE.TTE.centreBlock(pose, 80), onGas = cb != null && cb < 40;
    var pass = geomOK && s.ok && !onGas, stars = 0;
    if (pass) {
      stars = 1;
      if (m.plane <= TOL.two.plane && m.anchor <= TOL.two.anchor) stars = 2;
      if (m.plane <= TOL.three.plane && m.anchor <= TOL.three.anchor) stars = 3;
      if (hintsUsed && stars > 2) stars = 2;
    }
    /* "Right plane, blocked window": the plane is right and every missing structure WOULD be
       visible if the shadow were lifted — so the learner should re-position, not re-aim. */
    var blockedWindow = false;
    if (geomOK && !s.ok && s.missing.length) {
      var c = canon(id), r2 = TEE.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4, noBlock: true }), ar2 = TEE.Echo.areas(r2);
      blockedWindow = v.req.every(function (rq) { var key = reqKey(rq); if (s.missing.indexOf(key) < 0) return true; return reqSatisfied(v, c, ar2, rq); });
    }
    return {
      pass: pass, stars: stars, match: m, structures: s, pose: pose, state: pose.state,
      position: TEE.TTE.position(), mirrored: m.plane > 150, blockedWindow: blockedWindow, centreBlocked: onGas ? cb : null
    };
  }

  function nearest(win, state) { var p = TEE.TTE.pose(win, state); return p ? nearestPose(p) : { view: null }; }
  function nearestPose(pose) {
    var best = [];
    LIST.forEach(function (v) {
      if (pose.win && v.window !== pose.win) return;
      if (!shown(v)) return;
      var m = planeMatch(v, pose); if (!m) return;
      var cost = m.plane / TOL.pass.plane + m.anchor / TOL.pass.anchor + Math.max(0, m.beam - TOL.pass.beam) / 10 + (m.inSector ? 0 : 3);
      best.push({ v: v, m: m, cost: cost });
    });
    best.sort(function (a, b) { return a.cost - b.cost; });
    for (var i = 0; i < Math.min(3, best.length); i++) {
      var b = best[i], m = b.m;
      if (m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector && structureCheck(b.v, pose).ok)
        return { view: b.v, quality: m.plane <= 6 && m.anchor <= 3 ? 3 : m.plane <= 12 && m.anchor <= 6 ? 2 : 1, cost: b.cost };
    }
    return { view: null, closest: best[0] && best[0].v, cost: best[0] && best[0].cost };
  }

  /* Read's sweep from a canonical state: aim toward the feet (then the head) in steps until the view
     passes and, when `need` names structures (the balloon), shows each of them; returns the state
     and how far it moved, or null. Used for a small bladder behind the pubis and a balloon at the floor. */
  function sweepFor(id, state, need) {
    var v = BY[id], key = v.caudal || 'rock', steps = [0, -8, 8, -16, 16, -24, 24, -32, 32, -40, 40], dvs = [0, -10, -20, 10];
    var W = TEE.TTE.WINDOWS[v.window], presses = W.press ? [0, 15, 30] : [0];   // pressing in lets a steep caudal aim pass under the pubis
    for (var k = 0; k < presses.length; k++) for (var i = 0; i < steps.length; i++) for (var j = 0; j < dvs.length; j++) {
      var st = Object.assign({}, state); st[key] += steps[i]; st.v += dvs[j]; if (W.press) st.press = Math.max(st.press || 0, presses[k]);
      var sc = score(id, st); if (!sc.pass) continue;
      if (need && need.length) { var ar = sc.structures.areas, okN = need.every(function (s) { return (ar[s] || 0) >= 0.3 * want(v, s); }); if (!okN) continue; }
      return { state: st, moved: steps[i], dv: dvs[j], press: st.press || 0, score: sc };
    }
    return null;
  }

  /* the kidney's rendered length on a raster: the longest chord between kidney pixels (cortex,
     capsule, sinus, poles, pyramids, collecting system) — what two calipers measure */
  function kidneyLength(r, side) {
    var pre = side === 'right' ? 'RK' : 'LK', mem = {}, s;
    for (s = 1; s < A.SIDS.length; s++) { var n = A.SIDS[s]; if (n === pre + 'ID' || n === pre + 'ID_S' || n === pre + 'ID_C' || n.indexOf(pre + '_') === 0 && ['UP', 'LO', 'HIL', 'PYR', 'CAV'].indexOf(n.slice(3)) >= 0) mem[s] = 1; }
    var pts = [], halfW = r.W * r.px / 2, W = r.W, i, j;
    for (j = 0; j < r.H; j++) for (i = 0; i < W; i++) { if (mem[r.codes[j * W + i] & 255]) pts.push([(i + 0.5) * r.px - halfW, r.yTop + (j + 0.5) * r.px]); }
    if (pts.length < 2) return 0;
    var step = Math.max(1, Math.floor(pts.length / 900)), sub = pts.filter(function (_, k) { return k % step === 0; }), best = 0;
    for (i = 0; i < sub.length; i++) for (j = i + 1; j < sub.length; j++) { var dx = sub[i][0] - sub[j][0], dy = sub[i][1] - sub[j][1], d = dx * dx + dy * dy; if (d > best) best = d; }
    return Math.sqrt(best);
  }

  TEE.Views = { LIST: LIST, BASIC: BASIC, ADVANCED: [], BY: BY, GROUPS: GROUPS, PLANES: PLANES, forCase: forCase, TOL: TOL, REF: REF, REF_M: REF_M, P: P,
    WANT: WANT, WANT_DEFAULT: WANT_DEFAULT, want: want, reqKey: reqKey, reqArea: reqArea, reqWant: reqWant, reqSatisfied: reqSatisfied, health: health, shown: shown, withRef: withRef, blockedFraction: blockedFraction,
    planeMatch: planeMatch, structureCheck: structureCheck, score: score, nearest: nearest, nearestPose: nearestPose, canon: canon, kidneyLength: kidneyLength, sweepFor: sweepFor,
    resetHealth: function () { healthCache = {}; } };
})(typeof window !== 'undefined' ? window : globalThis);
