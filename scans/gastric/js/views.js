/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* views.js — the gastric ultrasound views, their anatomic definitions and the scoring rule.

   Each view has:
     window    'epigastric' (the only window)
     position  'supine' | 'rld' — the patient position the view is obtained in (and
               calibrated in). Acquire requires the learner to be in it.
     target    anatomic definition used ONLY by tools/calibrate.js to find the canonical state:
                 pts     landmarks that must lie in the plane and inside the sector
                 normal  required plane normal (± normBand degrees free)
                 centre  landmark held near the sector centre line
                 away    landmarks that must be at least d mm off the plane
                 right   landmarks that must fall on the RIGHT of the screen
                 left    landmarks that must fall on the LEFT of the screen
               right/left rule out the mirrored plane; every view must have them.
     req       structures that must be visible (min area set by calibration)
     excl      structures that must NOT be visible (max area, cm²)
     anchor    landmark that must lie close to the plane and inside the sector
     ref       the reference case the canonical image is rendered with

   Structure areas come from the SHADOWED raster: anything behind bone or gas is not
   visible and does not count. Finding a clear window is therefore part of the score.

   SCORING (route-independent — the plane in the body, not the controls):
     PASS = right patient position AND every req ≥ min area AND every excl ≤ max area
            AND plane normal within 25° of canonical AND beam within 40° of canonical
            AND anchor within 14 mm of the plane and inside the sector.
     ★★  = plane ≤ 12° and anchor ≤ 6 mm;  ★★★ = plane ≤ 6° and anchor ≤ 3 mm.
     Hints used → maximum ★★.   (SPEC §1 decision 14)                Exposes TEE.Views. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, Gs = TEE.Gastric, GL = Gs.L, HL = A.L;

  var SAG = [1, 0, 0], TRANS = [0, 0, 1];
  var SH = Gs.K.RLD_SHIFT;
  function shifted(p) { return V.add(p, SH); }
  var IVC_125 = [-36, -20, -125], IVC_165 = [-38, -18, -165], LIV_R = [-40, 58, -95], DUOD_B = [-62, 32, -120], GB_C = GL.GB_C;
  var REF = { contents: 'fluid', volume: 100, age: 40, weight: 70, size: 'moderate', bubbles: false };

  var LIST = [
    { id: 'ant-sag-sup', name: 'Antrum, sagittal, supine', short: 'Antrum · supine', window: 'epigastric', position: 'supine', scoreDepth: 150,
      target: { normal: SAG, normBand: 6, pts: [GL.ANT_MID, GL.AO_MID, GL.AO_CAUD], centre: GL.ANT_MID, right: [GL.AO_CAUD], left: [GL.LIVER_L],
        vis: [GL.ANT_MID, GL.PANC_MID, GL.AO_MID, GL.LIVER_L, GL.SMA_MID, GL.AO_CAUD] }, anchor: GL.ANT_MID,
      req: ['LIVER', 'ANTRUM', 'PANC', 'DAO'], excl: ['GB', 'LV', 'RV'], want: { ANTRUM: 2.5, PANC: 1.5, DAO: 4, LIVER: 3 }, ref: REF,
      how: 'Probe in the midline just below the xiphoid, indicator toward the head, patient supine. The antrum sits under the left lobe of the liver, in front of the pancreas, with the aorta in long axis behind.',
      teach: 'Sagittal antrum, supine. Liver on the left of the screen, pancreas and the long axis of the aorta deep to the antrum. In this position a small volume leaves the antrum collapsed.' },

    { id: 'ant-sag-rld', name: 'Antrum, sagittal, right lateral', short: 'Antrum · RLD', window: 'epigastric', position: 'rld', scoreDepth: 150,
      target: { normal: SAG, normBand: 6, pts: [shifted(GL.ANT_MID), GL.AO_MID, GL.AO_CAUD], centre: shifted(GL.ANT_MID), right: [GL.AO_CAUD], left: [GL.LIVER_L],
        vis: [shifted(GL.ANT_MID), GL.PANC_MID, GL.AO_MID, GL.LIVER_L, GL.SMA_MID, GL.AO_CAUD] }, anchor: shifted(GL.ANT_MID),
      req: ['LIVER', 'ANTRUM', 'PANC', 'DAO'], excl: ['GB', 'LV', 'RV'], want: { ANTRUM: 5, PANC: 1.5, DAO: 4, LIVER: 3 }, ref: REF,
      how: 'Roll the patient onto the right side, then the same midline sagittal plane: indicator to the head, aorta in long axis behind the antrum.',
      teach: 'Sagittal antrum, right lateral decubitus — the position the volume formula requires. Gravity pools the contents in the antrum, which is why the same stomach looks fuller here than supine.' }
  ];

  /* ---- advanced views: named in Explore when the plane matches, never Acquire targets ---- */
  var ADV = [
    // v0.5 (Yuriy): at the IVC level the stomach segment on screen is the PYLORUS. The id is
    // kept so saved progress (explored views) carries over.
    { id: 'ant-ivc', name: 'Pylorus at the IVC level', short: 'Pylorus · IVC level', window: 'epigastric', position: 'supine', scoreDepth: 150,
      target: { normal: SAG, normBand: 8, pts: [GL.PYL_IVC, IVC_125, IVC_165], centre: GL.PYL_IVC, right: [IVC_165], left: [LIV_R], vis: [GL.PYL_IVC, IVC_125, LIV_R] }, anchor: GL.PYL_IVC,
      req: ['PYLORUS', 'IVC', 'LIVER'], excl: ['DAO', 'ANTRUM'], want: { IVC: 2.5, PYLORUS: 1, LIVER: 3 }, ref: REF,   // v0.6: the antrum is excluded so the plane sits on the pylorus proper, not the junction
      teach: 'Slid to the patient’s right of the aorta: the antrum has narrowed into the pylorus, which now lies over the IVC — thinner-walled than the aorta and changing with breathing.' },

    { id: 'ant-trans', name: 'Antrum, transverse', short: 'Antrum · transverse', window: 'epigastric', position: 'supine', scoreDepth: 150,
      target: { normal: TRANS, normBand: 8, pts: [GL.ANT_MID, GL.ANT_L, GL.ANT_R], centre: GL.ANT_MID, right: [GL.ANT_L, GL.BODY_C], left: [GL.ANT_R, IVC_125], vis: [GL.ANT_MID, GL.ANT_L, GL.ANT_R, GL.PANC_MID] }, anchor: GL.ANT_MID,
      req: ['ANTRUM', 'PANC', 'DAO'], excl: [], want: { ANTRUM: 4, PANC: 2, DAO: 1.5 }, ref: REF,
      seed: { u: -12.6, v: -132.5, rot: 81.8, fan: 3.4, rock: -0.1, press: 0 },    // v0.6: the v0.5 midline solution; the bigger antrum moved the grid's best start off to the right
      teach: 'Rotated 90° from the sagittal plane: the antrum runs across the screen with the body of the pancreas behind it and the aorta and IVC in cross-section.' },

    { id: 'body-lsc', name: 'Gastric body, left subcostal', short: 'Body · left subcostal', window: 'epigastric', position: 'supine', scoreDepth: 150,
      target: { pts: [GL.BODY_C, GL.FUNDUS_C, GL.ANT_L], centre: GL.BODY_C, right: [GL.ANT_L], left: [GL.FUNDUS_C], vis: [GL.BODY_C, GL.ANT_L] }, anchor: GL.BODY_C,
      req: ['GBODY', 'LIVER'], excl: [], want: { GBODY: 3, LIVER: 2 }, ref: REF,
      seed: { u: 52, v: -172, rot: -61.5, fan: -54.4, rock: 24.1, press: 20.3 },    // v0.6: the v0.5 solution (cost 18); without it the descent settled in a poor basin (cost 60)
      teach: 'Under the left costal margin, aiming up toward the fundus: the body of the stomach, usually with an air cap that shadows what lies behind it.' },

    { id: 'pyl-duod', name: 'Pylorus and duodenal bulb', short: 'Pylorus · duodenum', window: 'epigastric', position: 'supine', scoreDepth: 130,
      target: { pts: [GL.ANT_R, GL.PYL, DUOD_B], centre: GL.PYL, right: [GL.ANT_R], left: [DUOD_B], vis: [GL.ANT_R, GL.PYL, DUOD_B] }, anchor: GL.PYL,
      req: ['ANTRUM', 'PYLORUS', 'DUOD'], excl: [], want: { ANTRUM: 1.5, PYLORUS: 0.5, DUOD: 0.8 }, ref: REF,
      teach: 'Following the antrum to the patient’s right: the thick-walled pylorus and the duodenal bulb beyond it. A fluid-filled bulb is the structure most often mistaken for the antrum.' }
  ];
  ADV.forEach(function (v) { v.tier = 'advanced'; LIST.push(v); });

  var BY = {}; LIST.forEach(function (v) { BY[v.id] = v; });
  var BASIC = LIST.filter(function (v) { return v.tier !== 'advanced'; });
  var GROUPS = [
    { id: 'epigastric', name: 'Epigastric', ids: ['ant-sag-sup', 'ant-sag-rld'], adv: ['ant-ivc', 'ant-trans', 'body-lsc', 'pyl-duod'] }
  ];

  var TOL = { pass: { plane: 25, beam: 40, anchor: 14 }, two: { plane: 12, anchor: 6 }, three: { plane: 6, anchor: 3 } };

  /* Wanted visible area (cm²) per required structure. Shared by tools/calibrate.js (the
     objective) and health() below, so "calibrated" and "recognisable" mean the same thing. */
  var WANT = { MV: 0.5, TV: 0.5, AV: 0.5, PV: 0.5, PYLORUS: 0.5, SMA: 0.4, SPLV: 0.3, CELIAC: 0.3 }, WANT_DEFAULT = 5.0;
  var VALVE = { MV: 1, TV: 1, AV: 1, PV: 1 };
  function want(v, s) { return (v.want && v.want[s] != null) ? v.want[s] : (WANT[s] != null ? WANT[s] : WANT_DEFAULT); }

  function canon(id) { return (TEE.CANON || {})[id]; }

  /* run fn with the view's reference case and position, then put the learner's back */
  function withRef(v, fn) {
    var c0 = Gs.getCase(), p0 = TEE.TTE.position();
    Gs.setCase(v.ref || REF); TEE.TTE.setPosition(v.position);
    try { return fn(); } finally { Gs.setCase(c0); TEE.TTE.setPosition(p0); }
  }

  /* health(id): is the stored canonical image of this view actually recognisable?
     Every required structure must be visible — at least 30 % of its wanted area — and no
     excluded structure may exceed 1.5 cm². Measured on the rendered, shadowed raster at the
     reference case, never assumed. Advanced views that fail are HIDDEN from Explore. */
  var healthCache = {};
  function health(id) {
    if (healthCache[id]) return healthCache[id];
    var v = BY[id], c = canon(id);
    if (!c) return (healthCache[id] = { ok: false, missing: ['no canonical state'], unwanted: [] });
    return (healthCache[id] = withRef(v, function () {
      var pose = TEE.TTE.pose(v.window, c.state);
      var r = TEE.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4 }), ar = TEE.Echo.areas(r), miss = [], extra = [];
      v.req.forEach(function (s) {
        var a = ar[s] || 0, need = VALVE[s] ? 0.08 : 0.3 * want(v, s);
        if (a < need) miss.push({ sid: s, area: a, want: want(v, s) });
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
    var ax = V.dot(rel, pose.L), ay = V.dot(rel, pose.n), R = pose.R || 0, half = (pose.fov || 90) / 2 * V.DEG;
    var rho = Math.sqrt(ax * ax + ay * ay);
    var inSector = rho > R + 5 && Math.abs(Math.atan2(ax, ay)) < half * 0.95 && rho < R + v.scoreDepth;
    return { plane: plane, beam: beam, anchor: dist, inSector: inSector };
  }

  /* fraction of the sector lost behind bone or gas — drives the "right plane, blocked
     window" message, which must be distinguishable from "wrong plane" */
  function blockedFraction(r) {
    var sh = A.SIDX.SHADOW, tot = 0, k;
    for (k = 0; k < r.inS.length; k++) if (r.inS[k]) tot++;
    return tot ? r.cnt[sh] / tot : 0;
  }

  function structureCheck(v, pose) {
    var c = canon(v.id), r = TEE.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4 });
    var ar = TEE.Echo.areas(r), miss = [], extra = [];
    Object.keys(c.req).forEach(function (s) { if ((ar[s] || 0) < c.req[s]) miss.push(s); });
    Object.keys(c.excl).forEach(function (s) { if ((ar[s] || 0) > c.excl[s]) extra.push(s); });
    return { ok: !miss.length && !extra.length, missing: miss, unwanted: extra, areas: ar, blocked: blockedFraction(r) };
  }

  function score(id, state, hintsUsed) {
    var v = BY[id], pose = TEE.TTE.pose(v.window, state);
    if (!pose) return { pass: false, stars: 0, offTorso: true };
    var m = planeMatch(v, pose), s = structureCheck(v, pose);
    var posOK = !v.position || TEE.TTE.position() === v.position;
    var geomOK = m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector;
    /* footprint on bone or gas: the centre of the beam stops within 4 cm of the skin. The
       plane may still be right, but an image whose middle is shadow is not the view. */
    var cb = TEE.TTE.centreBlock(pose, 80), onGas = cb != null && cb < 40;
    var pass = geomOK && s.ok && posOK && !onGas, stars = 0;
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
      blockedWindow = s.missing.every(function (sid) { return (ar2[sid] || 0) >= c.req[sid]; });
    }
    return {
      pass: pass, stars: stars, match: m, structures: s, pose: pose, state: pose.state,
      wrongPosition: !posOK, position: TEE.TTE.position(), needPosition: v.position,
      mirrored: m.plane > 150,
      blockedWindow: blockedWindow,
      centreBlocked: onGas ? cb : null
    };
  }

  function nearest(win, state) { var p = TEE.TTE.pose(win, state); return p ? nearestPose(p) : { view: null }; }
  function nearestPose(pose) {
    var best = [], pos = TEE.TTE.position();
    LIST.forEach(function (v) {
      if (pose.win && v.window !== pose.win) return;
      if (v.position && v.position !== pos) return;      // the same plane is a different view in the other position
      if (!shown(v)) return;                             // a broken reference image must never name a view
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

  TEE.Views = { LIST: LIST, BASIC: BASIC, ADVANCED: LIST.filter(function (v) { return v.tier === 'advanced'; }), BY: BY, GROUPS: GROUPS, TOL: TOL, REF: REF,
    WANT: WANT, WANT_DEFAULT: WANT_DEFAULT, want: want, health: health, shown: shown, withRef: withRef, blockedFraction: blockedFraction,
    planeMatch: planeMatch, structureCheck: structureCheck, score: score, nearest: nearest, nearestPose: nearestPose, canon: canon,
    resetHealth: function () { healthCache = {}; } };
})(typeof window !== 'undefined' ? window : globalThis);
