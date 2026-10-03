/* views.js — the six basic POCUS cardiac views, their anatomic definitions and the scoring rule.
   © 2026 POCUS Bedside Simulator contributors

   Each view has:
     window   parasternal | apical | subcostal  (fixes the probe footprint region and the
              patient position the view is calibrated in)
     target   anatomic definition used ONLY by tools/calibrate.js to find the canonical state:
                pts     landmarks that must lie in the plane and inside the sector
                normal  required plane normal (short-axis views)
                centre  landmark held near the sector centre line
                away    landmarks that must be at least d mm off the plane
                right   landmarks that must fall on the RIGHT of the screen
                left    landmarks that must fall on the LEFT of the screen
              TEE used the omniplane range to rule out the mirrored plane. TTE has no
              omniplane, so right/left do that job, per the locked cardiology convention.
     req      structures that must be visible (min area set by calibration)
     excl     structures that must NOT be visible (max area, cm²)
     anchor   landmark that must lie close to the plane and inside the sector

   Structure areas come from the SHADOWED raster: anything behind rib or lung is not
   visible and does not count. Acquiring a clear window is therefore part of the score.

   SCORING (route-independent within a window — the plane in the heart, not the controls):
     PASS = every req ≥ min area AND every excl ≤ max area
            AND plane normal within 25° of canonical AND beam within 40° of canonical
            AND anchor within 14 mm of the plane and inside the sector.
     ★★  = plane ≤ 12° and anchor ≤ 6 mm;  ★★★ = plane ≤ 6° and anchor ≤ 3 mm.
     Hints used → maximum ★★.
   Pass tolerances are deliberately looser than the TEE app's (novice learners, and the
   window itself is now a constraint); the star thresholds are unchanged. Exposes TEE.Views. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, L = A.L;

  var M = L.M, APEX = L.APEX, A0 = L.A0, AR = L.AR, TVC = L.TVC, RA_C = L.RA_C;
  var LV_MID = A.H(30, 0, 0), LV_50 = A.H(50, 0, 0), PAP = A.H(48, 0, 0);
  var LV_BAS = A.H(20, 0, 0), LV_APX = A.H(68, 0, 0);
  var RV_PLAX = A.H(22, -26, 5), RV_MID = A.H(30, -26, 4), RV_PAP = A.H(48, -26, 6);
  var IVS_P = A.H(25, -14, 3), PAPAL = A.H(52, 11, 11), PAPPM = A.H(50, -6, -14);
  var AO_14 = V.add(A0, V.mul(AR, 14)), LA_C = L.LA_C, PVC = L.PVC, PA_BIF = L.PA_BIF;
  var RVOT_B = A.H(20, -24, 18), LAA_P = L.LAA, LVOT_M = A.H(10, -9, 11);
  var SVC_J = L.SVC_J, RUPV_O = A.H(-34, -12, 16), CS_OST = V.lerp(TVC, L.IVC_J, 0.38);
  var LIV_A = [-35, 40, -70], LIV_B = [-60, 20, -55], DAO_AB = [-6.5, -57.5, -30];
  var IVC_J = L.IVC_J, IVC_AX = V.norm(V.sub(L.IVC_D, L.IVC_J));
  var IVC_25 = V.add(IVC_J, V.mul(IVC_AX, 25)), IVC_45 = V.add(IVC_J, V.mul(IVC_AX, 45));

  var LIST = [
    { id: 'plax', name: 'Parasternal long axis', short: 'PLAX', window: 'parasternal', scoreDepth: 170,
      target: { away: [[SVC_J, 12]], pts: [M, LV_50, A0, V.add(A0, V.mul(AR, 18))], right: [A0], left: [LV_50] , vis: [LV_MID, LV_50, RV_PLAX, IVS_P, M, A0, AO_14, LA_C] }, anchor: A0,
      req: ['LV', 'RV', 'IVS', 'MV', 'AV', 'AOROOT', 'LA'], excl: ['RA', 'TV', 'SVC', 'RUPV'],
      how: 'Left sternal border, 3rd–4th intercostal space, indicator to the right shoulder.',
      teach: 'The reference parasternal image. Aorta and left atrium on the right of the screen, apex to the left. Slide a space up or down if ribs block the image.' },

    { id: 'psax-mid', name: 'Parasternal short axis, mid-ventricular', short: 'PSAX-mid', window: 'parasternal', scoreDepth: 160,
      target: { normal: A.U, pts: [PAP, A.H(48, 16, 0), A.H(48, -16, 0), A.H(48, 0, 14)], centre: PAP, left: [A.H(48, -26, 6)] , vis: [PAPAL, PAPPM, RV_PAP, PAP] }, anchor: PAP,
      seed: { u: 8, v: 36, rot: -80, fan: 46, rock: -10 },
      want: { RV: 1.3, LV: 10 },
      req: ['LV', 'RV', 'PAPAL', 'PAPPM'], excl: ['MV', 'AV', 'LA'],
      how: 'From PLAX, rotate 90° clockwise, then fan to the papillary muscle level.',
      teach: 'Both papillary muscles in one circular LV. Fanning toward the base brings in the mitral valve; toward the apex they disappear.' },

    { id: 'a4c', name: 'Apical four-chamber', short: 'A4C', window: 'apical', scoreDepth: 180,
      target: { pts: [M, APEX, TVC], away: [[A0, 14]], right: [LV_MID], left: [TVC] , vis: [LV_MID, RV_MID, LA_C, RA_C, M, TVC] }, anchor: TVC,
      req: ['LV', 'RV', 'LA', 'RA', 'MV', 'TV'], excl: ['LVOT', 'AOROOT'],
      how: 'Over the apex beat in left lateral decubitus, indicator to the patient\u2019s left.',
      teach: 'Left heart on the right of the screen. If the LVOT appears you have rotated toward five-chamber; rock the beam away from the aorta.' },

    { id: 'sc4c', name: 'Subcostal four-chamber', short: 'SC4C', window: 'subcostal', scoreDepth: 210,
      target: { pts: [M, TVC], centre: V.lerp(LV_MID, TVC, 0.45), away: [[A0, 12]], right: [LV_MID], left: [TVC] , vis: [LIV_A, RV_MID, RA_C, LV_MID, LA_C] }, anchor: TVC,
      req: ['LIVER', 'RV', 'RA', 'LV', 'LA'], excl: ['SVC'],
      how: 'Flat under the xiphoid, aiming up under the costal margin, using the liver as the window.',
      teach: 'The one window that does not need an intercostal space, so it survives lung disease and CPR. The RV free wall is nearest the probe.' },

    { id: 'ivc-lax', name: 'IVC long axis', short: 'IVC LAX', window: 'subcostal', scoreDepth: 170,
      target: { pts: [IVC_J, IVC_25, IVC_45], centre: IVC_25, right: [RA_C] , vis: [IVC_J, IVC_25, RA_C, LIV_B] }, anchor: IVC_25,
      req: ['IVC', 'RA', 'LIVER'], excl: ['DAO'], want: { RA: 2.0, IVC: 8 },
      seed: { u: -5.1, v: -87.1, rot: 94.8, fan: -8.6, rock: 23.9 },
      how: 'From subcostal four-chamber, rotate so the indicator points to the patient\u2019s head.',
      teach: 'Follow the vessel into the right atrium and find the hepatic veins joining it. A vessel that does not enter the RA and pulsates is the aorta.' },

    { id: 'ivc-sax', name: 'IVC short axis', short: 'IVC SAX', window: 'subcostal', scoreDepth: 170,
      target: { normal: IVC_AX, centre: IVC_25 , vis: [IVC_25, LIV_B, DAO_AB] }, anchor: IVC_25,
      req: ['IVC', 'LIVER', 'DAO'], excl: ['RA'], want: { IVC: 2.5, DAO: 1.2 },
      how: 'From IVC long axis, rotate 90° back toward the transverse plane.',
      teach: 'Both great vessels in cross-section together: the thin-walled compressible IVC on the patient\u2019s right, the thick round aorta to its left and deeper.' }
  ];


  /* ---- advanced views (tier 'advanced') ----------------------------------------------
     A learner fanning around the six basic views passes through these. They are named and
     labelled when the plane matches, but they are not Acquire targets and carry no hints.
     Because of that their targets are lighter: a plane, an anchor and visibility points. */
  var ADV = [
    { id: 'ps-rvin', name: 'Parasternal RV inflow', short: 'PS RV inflow', window: 'parasternal', scoreDepth: 160,
      target: { pts: [TVC, RA_C, IVC_J], vis: [TVC, RA_C, RV_PLAX, IVC_J, CS_OST], away: [[A0, 22], [PVC, 22], [M, 16]], left: [RA_C] }, anchor: TVC,
      req: ['RA', 'RV', 'TV', 'IVC'], excl: ['LV', 'LA', 'LVOT', 'RVOT', 'AOROOT', 'MV'], want: { IVC: 1.5, RV: 4 },
      teach: 'Tilt the PLAX plane toward the patient\u2019s right hip. Right atrium, tricuspid valve and RV only \u2014 no outflow tract and no left heart. The IVC and coronary sinus enter the atrium inferiorly, the SVC superiorly.' },

    { id: 'ps-rvout', name: 'Parasternal RV outflow', short: 'PS RV outflow', window: 'parasternal', scoreDepth: 150,
      target: { pts: [PVC, RVOT_B, PA_BIF], vis: [PVC, RVOT_B, PA_BIF], left: [RVOT_B] }, anchor: PVC,
      req: ['RVOT', 'PV', 'MPA'], excl: ['LA'],
      teach: 'Tilt the PLAX plane toward the left shoulder. RVOT, pulmonic valve and main pulmonary artery.' },

    { id: 'psax-ao', name: 'Parasternal short axis, aortic valve level', short: 'PSAX-AoV', window: 'parasternal', scoreDepth: 150,
      target: { normal: AR, centre: A0, vis: [A0, TVC, RVOT_B, PVC], left: [TVC] }, anchor: A0,
      req: ['AV', 'RVOT', 'RA'], excl: ['PAPAL', 'PAPPM', 'SVC', 'LAA'],
      teach: 'The Mercedes sign, wrapped by the RV inflow on the left and outflow on the right.' },

    { id: 'psax-basal', name: 'Parasternal short axis, basal', short: 'PSAX-basal', window: 'parasternal', scoreDepth: 160,
      target: { normal: A.U, centre: LV_BAS, pts: [LV_BAS, A.H(20, 15, 0), A.H(20, -15, 0)], vis: [LV_BAS, M], left: [A.H(20, -26, 5)]  }, anchor: LV_BAS, normBand: 20,
      req: ['LV', 'MV'], excl: ['PAPAL', 'PAPPM'],
      teach: 'Fanned toward the base from mid-papillary: the fish-mouth mitral valve replaces the papillary muscles.' },

    { id: 'psax-apical', name: 'Parasternal short axis, apical', short: 'PSAX-apical', window: 'parasternal', scoreDepth: 150,
      target: { normal: A.U, centre: LV_APX, pts: [LV_APX, A.H(68, 10, 0), A.H(68, -10, 0)], vis: [LV_APX] }, anchor: LV_APX,
      req: ['LV'], excl: ['MV', 'PAPAL', 'PAPPM'],
      teach: 'Fanned past the papillary muscles toward the apex. A small thick-walled ring, no valve and no papillary muscles.' },

    { id: 'a5c', name: 'Apical five-chamber', short: 'A5C', window: 'apical', scoreDepth: 180,
      target: { pts: [M, APEX, LVOT_M], vis: [LV_MID, RV_MID, LA_C, RA_C, LVOT_M, A0], right: [LV_MID], left: [TVC] }, anchor: LVOT_M,
      req: ['LV', 'RV', 'LA', 'LVOT', 'AOROOT'], excl: [],
      teach: 'Four-chamber tilted anteriorly until the LVOT and aortic valve open up in the centre.' },

    { id: 'a2c', name: 'Apical two-chamber', short: 'A2C', window: 'apical', scoreDepth: 180,
      target: { pts: [M, APEX, LAA_P], vis: [LV_MID, LA_C, M, LAA_P], away: [[TVC, 14]], right: [LAA_P] }, anchor: LAA_P,
      req: ['LV', 'LA', 'MV'], excl: ['RV', 'RA'],
      teach: 'Rotated about 60\u00b0 from four-chamber. Left heart only, anterior wall on one side and inferior on the other.' },

    { id: 'a3c', name: 'Apical three-chamber', short: 'A3C', window: 'apical', scoreDepth: 180,
      target: { pts: [M, APEX, A0, V.add(A0, V.mul(AR, 18))], vis: [LV_MID, LA_C, A0, AO_14], away: [[TVC, 12]], right: [A0, AO_14], left: [LA_C] }, anchor: A0,
      req: ['LV', 'LA', 'MV', 'AV', 'AOROOT'], excl: ['RA'],
      teach: 'The same anatomic plane as PLAX, seen from the apex instead of the sternal border.' },

    { id: 'sc-rvio', name: 'Subcostal short axis, great vessel level', short: 'SC RV in\u2013out', window: 'subcostal', scoreDepth: 200,
      target: { normal: AR, centre: A0, vis: [L.IVC_J, RA_C, TVC, RVOT_B, PVC, LIV_A], right: [RVOT_B, PVC], left: [TVC, RA_C, L.IVC_J] }, anchor: A0, normBand: 8,
      req: ['IVC', 'RA', 'RV', 'RVOT', 'LIVER'], excl: ['PAPAL', 'PAPPM'], want: { IVC: 1.5, RA: 4, RV: 6, RVOT: 3, LIVER: 8 },
      teach: 'The aortic valve short axis reached from below the xiphoid rather than the sternal border.' },

    { id: 'sc-basal', name: 'Subcostal short axis, basal', short: 'SC SAX basal', window: 'subcostal', scoreDepth: 210,
      target: { normal: A.U, centre: LV_BAS, pts: [LV_BAS, A.H(20, 15, 0), A.H(20, -15, 0)], vis: [LV_BAS, LIV_A]  , right: [RVOT_B, PVC], left: [TVC, RA_C] }, anchor: LV_BAS, normBand: 10,
      req: ['LV', 'MV', 'LIVER'], excl: ['PAPAL'],
      teach: 'Short axis at the mitral level through the liver.' },

    { id: 'sc-mid', name: 'Subcostal short axis, mid-papillary', short: 'SC SAX mid', window: 'subcostal', scoreDepth: 210,
      target: { normal: A.U, centre: PAP, pts: [PAP, A.H(48, 16, 0), A.H(48, -16, 0)], vis: [PAPAL, PAPPM, LIV_A]  , right: [RVOT_B, PVC] }, anchor: PAP, normBand: 10,
      req: ['LV', 'PAPAL', 'PAPPM', 'LIVER'], excl: ['MV'],
      teach: 'The subcostal equivalent of PSAX-mid, useful when the chest windows are lost.' },

    { id: 'sc-apical', name: 'Subcostal short axis, apical', short: 'SC SAX apical', window: 'subcostal', scoreDepth: 200,
      target: { normal: A.U, centre: LV_APX, pts: [LV_APX, A.H(68, 10, 0), A.H(68, -10, 0)], vis: [LV_APX, LIV_A]  , right: [RVOT_B, PVC] }, anchor: LV_APX, normBand: 10,
      req: ['LV', 'LIVER'], excl: ['MV', 'PAPAL'],
      teach: 'Fanned to the apex from below. The smallest and hardest of the subcostal short-axis cuts.' }
  ];
  ADV.forEach(function (v) { v.tier = 'advanced'; LIST.push(v); });

  var BY = {}; LIST.forEach(function (v) { BY[v.id] = v; });
  var BASIC = LIST.filter(function (v) { return v.tier !== 'advanced'; });
  /* ids = the basic (Acquire) views of each window; adv = the advanced views seen on the way */
  var GROUPS = [
    { id: 'parasternal', name: 'Parasternal', ids: ['plax', 'psax-mid'], adv: ['ps-rvin', 'ps-rvout', 'psax-ao', 'psax-basal', 'psax-apical'] },
    { id: 'apical', name: 'Apical', ids: ['a4c'], adv: ['a5c', 'a2c', 'a3c'] },
    { id: 'subcostal', name: 'Subcostal', ids: ['sc4c', 'ivc-lax', 'ivc-sax'], adv: ['sc-rvio', 'sc-basal', 'sc-mid', 'sc-apical'] }
  ];

  var TOL = { pass: { plane: 25, beam: 40, anchor: 14 }, two: { plane: 12, anchor: 6 }, three: { plane: 6, anchor: 3 } };

  /* Wanted visible area (cm²) per required structure. Shared by tools/calibrate.js (the
     objective) and health() below, so "calibrated" and "recognisable" mean the same thing.
     Valves are thin surfaces, so a small area already means "seen". */
  var WANT = { MV: 0.5, TV: 0.5, AV: 0.5, PV: 0.5, PAPAL: 1.0, PAPPM: 1.0, IVS: 1.0, HEPV: 0.6 }, WANT_DEFAULT = 5.0;
  var VALVE = { MV: 1, TV: 1, AV: 1, PV: 1 };
  function want(v, s) { return (v.want && v.want[s] != null) ? v.want[s] : (WANT[s] != null ? WANT[s] : WANT_DEFAULT); }

  function canon(id) { return (TEE.CANON || {})[id]; }

  /* health(id): is the stored canonical image of this view actually recognisable?
     Every required structure must be visible — at least 30 % of its wanted area, or 0.08 cm²
     for a valve (the same floor echo.js uses before it will label one) — and no excluded
     structure may exceed 1.5 cm². Measured on the rendered, shadowed raster, never assumed.
     Advanced views that fail are HIDDEN from Explore until the anatomy phase fixes them, so a
     learner is never told they have reached a view whose reference image is itself wrong. */
  var healthCache = {};
  function health(id) {
    if (healthCache[id]) return healthCache[id];
    var v = BY[id], c = canon(id);
    if (!c) return (healthCache[id] = { ok: false, missing: ['no canonical state'], unwanted: [] });
    var pose = TEE.TTE.pose(v.window, c.state);
    var r = TEE.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4 }), ar = TEE.Echo.areas(r), miss = [], extra = [];
    v.req.forEach(function (s) {
      var a = ar[s] || 0, need = VALVE[s] ? 0.08 : 0.3 * want(v, s);
      if (a < need) miss.push({ sid: s, area: a, want: want(v, s) });
    });
    v.excl.forEach(function (s) { var a = ar[s] || 0; if (a > 1.5) extra.push({ sid: s, area: a }); });
    // and the reference state must pass its own Acquire test, or Explore could never name it
    var self = score(id, c.state, false), selfOK = !!(self.pass && self.stars === 3);
    return (healthCache[id] = { ok: !miss.length && !extra.length && selfOK, selfOK: selfOK, self: self, missing: miss, unwanted: extra, areas: ar });
  }
  /* shown to the learner? Basic views always (they are the Acquire targets); advanced only when healthy */
  function shown(v) { return v.tier !== 'advanced' || health(v.id).ok; }

  /* geometric match of a pose against a view's canonical plane.
     Uses the PHYSICAL plane normal (pose.Nc, cardiology convention) so the score is the same
     whichever way the screen is flipped: EM orientation mirrors the picture, not the plane. */
  function planeMatch(v, pose) {
    var c = canon(v.id); if (!c) return null;
    var plane = V.angle(pose.Nc || pose.N, c.N) / V.DEG, beam = V.angle(pose.n, c.n) / V.DEG;
    var rel = V.sub(c.anchor, pose.tip), dist = Math.abs(V.dot(rel, pose.N));
    var ax = V.dot(rel, pose.L), ay = V.dot(rel, pose.n);
    var inSector = ay > 5 && Math.abs(ax) < ay * 0.95 && Math.sqrt(ax * ax + ay * ay) < v.scoreDepth;
    return { plane: plane, beam: beam, anchor: dist, inSector: inSector };
  }

  /* fraction of the sector lost behind rib or lung — drives the "right plane, blocked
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
    var geomOK = m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector;
    var pass = geomOK && s.ok, stars = 0;
    if (pass) {
      stars = 1;
      if (m.plane <= TOL.two.plane && m.anchor <= TOL.two.anchor) stars = 2;
      if (m.plane <= TOL.three.plane && m.anchor <= TOL.three.anchor) stars = 3;
      if (hintsUsed && stars > 2) stars = 2;
    }
    /* "Right plane, blocked window": the plane is right and every missing structure WOULD be
       visible if the shadow were lifted — so the learner should re-position, not re-aim.
       Tested by re-rendering the same plane with blocking switched off. */
    var blockedWindow = false;
    if (geomOK && !s.ok && s.missing.length) {
      var c = canon(id), r2 = TEE.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4, noBlock: true }), ar2 = TEE.Echo.areas(r2);
      blockedWindow = s.missing.every(function (sid) { return (ar2[sid] || 0) >= c.req[sid]; });
    }
    /* footprint on bone or over lung: the centre of the beam stops within 3 cm of the skin */
    var cb = TEE.TTE.centreBlock(pose, 80);
    return {
      pass: pass, stars: stars, match: m, structures: s, pose: pose, state: pose.state,
      mirrored: m.plane > 150,
      blockedWindow: blockedWindow,
      centreBlocked: cb != null && cb < 30 ? cb : null
    };
  }

  function nearest(win, state) { var p = TEE.TTE.pose(win, state); return p ? nearestPose(p) : { view: null }; }
  function nearestPose(pose) {
    var best = [];
    LIST.forEach(function (v) {
      if (pose.win && v.window !== pose.win) return;
      if (!shown(v)) return;                       // a broken reference image must never name a view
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

  TEE.Views = { LIST: LIST, BASIC: BASIC, ADVANCED: LIST.filter(function (v) { return v.tier === 'advanced'; }), BY: BY, GROUPS: GROUPS, TOL: TOL,
    WANT: WANT, WANT_DEFAULT: WANT_DEFAULT, want: want, health: health, shown: shown,
    planeMatch: planeMatch, structureCheck: structureCheck, score: score, nearest: nearest, nearestPose: nearestPose, canon: canon };
})(typeof window !== 'undefined' ? window : globalThis);
