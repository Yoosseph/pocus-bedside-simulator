/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
/* coach.js — the words and the arithmetic of Acquire and Measure. No page, no DOM: everything
   here is a pure function of the model (views.js scoring, renal.js case), so tools/test-coach.js
   can run it headlessly against the source and against the published bundle.

   ACQUIRE (SPEC §6): the score itself is Views.score — route-independent, the learner's
   physical plane against the canonical plane. This file only turns that result into sentences:
   "wrong plane", "mirror image", "right plane, blocked window" and "footprint on bone or gas"
   are kept apart, as the spec requires, because each needs a different fix by hand.

   MEASURE (SPEC §1 decisions 9, 11; §6): kidney length by two calipers against the designed
   length (pass within ±10 %), bladder volume from three diameters and the learner's own shape
   factor against the counted volume (pass within ±20 %), a left–right length difference over
   15 mm flagged. Measurements are taken from the frozen image's own geometry (millimetres in
   the image plane), never from its resolution.                                 Exposes TEE.Coach. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, Views = TEE.Views, R = TEE.Renal, Echo = TEE.Echo, TTE = TEE.TTE;

  var TOL = { kidney: 0.10, bladder: 0.20, lr: 15 };          // SPEC decisions 9, 11  ⟨tune⟩

  /* ---------- names ---------- */
  var NAME = {
    RKID: 'right kidney', LKID: 'left kidney', RK_UP: 'upper pole', RK_LO: 'lower pole', LK_UP: 'upper pole', LK_LO: 'lower pole',
    RK_HIL: 'renal hilum', LK_HIL: 'renal hilum', RK_PYR: 'medullary pyramids', LK_PYR: 'medullary pyramids', RK_VEIN: 'renal vein', LK_VEIN: 'renal vein',
    LIVER: 'liver', LTIP: 'liver tip', SPLEEN: 'spleen', DIAPHRAGM: 'diaphragm',
    BLADDER: 'bladder', FOLEY: 'Foley balloon', BL_NECK: 'bladder neck', CATH: 'catheter',
    POUCH: 'pouch behind the bladder', FF_PEL: 'pouch behind the bladder', UTERUS: 'uterus', PROST: 'prostate', SEMV: 'seminal vesicles', RECTUM: 'rectum',
    LV: 'a heart chamber', RV: 'a heart chamber'
  };
  function nameOf(key) {
    var seen = {}, out = [];
    String(key).split('|').forEach(function (s) { var n = NAME[s] || s.toLowerCase(); if (!seen[n]) { seen[n] = 1; out.push(n); } });
    return out.join(' or ');
  }
  function listOf(keys) { var a = keys.map(nameOf); return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : (a[0] || ''); }
  function rnd(x, d) { var m = Math.pow(10, d || 0); return Math.round(x * m) / m; }
  function wrap180(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
  function stars(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }

  /* what the view must show, in words — SPEC decision 14, the adequacy rule the score uses */
  function requirements(v) { return listOf(v.req.map(Views.reqKey)); }

  /* ---------- ACQUIRE: the score in words ----------
     sc = Views.score(id, state, hintsUsed). Returns { pass, stars, headline, lines: [{k, t}] }
     where k is 'ok' | 'warn' | 'bad'. The FIRST bad line is the one to fix first. */
  function acquire(v, sc, hintsUsed) {
    var L = [], out = { pass: !!sc.pass, stars: sc.stars || 0, headline: '', lines: L };
    function add(k, t) { L.push({ k: k, t: t }); }
    if (sc.offTorso) { out.headline = 'The probe is off the body'; add('bad', 'Slide the probe back onto the ' + TTE.WINDOWS[v.window].name.toLowerCase() + ' window.'); return out; }
    var m = sc.match, s = sc.structures, ar = s.areas;

    if (sc.pass) {
      var seen = v.req.map(Views.reqKey), extra = (v.bonus || []).filter(function (b) { return Views.reqSatisfied(v, null, ar, b); }).map(Views.reqKey);
      out.headline = stars(sc.stars) + (sc.stars === 3 ? ' Textbook view' : sc.stars === 2 ? ' Good view' : ' Acceptable view');
      add('ok', 'In the picture: ' + listOf(seen) + '.');
      if (extra.length) add('ok', 'Bonus: ' + listOf(extra) + '.');
      if (sc.stars < 3) {
        var would3 = hintsUsed && m.plane <= 6 && m.anchor <= 3;
        if (would3) add('warn', 'Your plane is ★★★ quality, but a hint was used, so the score is capped at ★★.');
        else add('warn', 'To improve: the plane is ' + rnd(m.plane) + '° from the standard one and the target is ' + rnd(m.anchor) + ' mm off it (★★ needs ≤ 12° and ≤ 6 mm; ★★★ ≤ 6° and ≤ 3 mm).');
      }
      add('ok', v.teach);
      return out;
    }

    var geomOK = m.plane <= Views.TOL.pass.plane && m.beam <= Views.TOL.pass.beam && m.anchor <= Views.TOL.pass.anchor && m.inSector;
    var near = Views.nearestPose(sc.pose);

    if (sc.centreBlocked != null) {
      out.headline = 'Footprint on a rib or gas';
      add('bad', 'The middle of the beam is blocked ' + rnd(sc.centreBlocked / 10, 1) + ' cm below the skin: the probe is sitting on a rib (or over gas). An image whose middle is shadow is not the view — slide the probe into the space between two ribs.');
    }
    if (sc.mirrored) {
      out.headline = out.headline || 'Mirror image';
      add('bad', 'This is the standard plane seen from the opposite side — the probe is turned half a turn (180°) from where it should be. Rotate it half a turn and the picture flips to the right way round.');
    } else if (sc.blockedWindow) {
      out.headline = out.headline || 'Right plane, blocked window';
      add('bad', 'The angle is right, but ribs or gas hide the ' + listOf(s.missing) + '. Keep the angle and slide the probe up or down to the next rib space; every missing structure would show without the shadow.');
    } else if (!geomOK) {
      out.headline = out.headline || 'Wrong plane';
      if (m.plane > Views.TOL.pass.plane) {
        if (near.view && near.view.id !== v.id) add('bad', 'This is the ' + near.view.name.toLowerCase() + ', not the ' + v.name.toLowerCase() + '. ' + (near.view.window === v.window && near.view.id.slice(0, 2) === v.id.slice(0, 2) ? 'Rotate the probe a quarter turn about its axis to change between the long and the short axis.' : 'Go to the ' + TTE.WINDOWS[v.window].name.toLowerCase() + ' window.'));
        else add('bad', 'The picture plane is ' + rnd(m.plane) + '° away from the standard plane (it must be within ' + Views.TOL.pass.plane + '°). ' + v.how);
      }
      if (m.beam > Views.TOL.pass.beam) add('bad', 'The beam is aimed ' + rnd(m.beam) + '° off the standard direction — the probe is too tilted; put it more squarely on the skin.');
      if (!m.inSector || m.anchor > Views.TOL.pass.anchor) add('bad', m.inSector
        ? 'The target is ' + rnd(m.anchor) + ' mm out of the picture plane (it must be within ' + Views.TOL.pass.anchor + ' mm) — slide the probe, or fan it, until the organ sits in the middle of the beam.'
        : 'The organ you are looking for is outside the picture — slide the probe toward it.');
    } else if (s.missing.length) {
      out.headline = out.headline || 'Not all of it is in view';
      add('bad', 'The plane is about right but these are not clearly in the picture yet: ' + listOf(s.missing) + '. Slide or fan a little until they come into view.');
    }
    if (s.unwanted.length) {
      out.headline = out.headline || 'Something is in the way';
      add('bad', 'The picture shows ' + listOf(s.unwanted) + ' — the probe is too high or pointing at the chest. Slide down toward the flank.');
    }
    if (!L.length) { out.headline = 'Not quite'; add('bad', v.how); }
    // what is already right is worth saying: a learner hunting a view needs to know what to keep
    var have = v.req.filter(function (r) { return Views.reqSatisfied(v, null, ar, r); }).map(Views.reqKey);
    if (have.length && have.length < v.req.length) add('ok', 'Already in view: ' + listOf(have) + '.');
    if (!hintsUsed) add('hint', 'Stuck? The Hint button describes the view (it caps the score at ★★).');
    return out;
  }

  /* hint 1 is the protocol's own description of the view; hint 2 is how to get there from
     where the probe is now, measured against the view's calibrated state — one valid route, so it
     is worded "the standard position is about …" and not as the only way */
  function hintHow(v) { return v.how; }
  function hintMove(v, state) {
    var c = Views.canon(v.id); if (!c) return '';
    var cs = c.state, W = TTE.WINDOWS[v.window], P = [], flank = W.side && W.side !== 'front';
    var dr = wrap180(cs.rot - state.rot), dv = cs.v - state.v, du = cs.u - state.u;
    if (Math.abs(dr) >= 4) P.push('rotate the probe ' + (dr > 0 ? '↺ counter-clockwise' : '↻ clockwise') + ' about ' + rnd(Math.abs(dr)) + '°');
    if (Math.abs(dv) >= 6) P.push('slide ' + (Math.abs(dv) >= 20 ? rnd(Math.abs(dv) / 10, 1) + ' cm' : rnd(Math.abs(dv)) + ' mm') + ' toward the ' + (dv > 0 ? 'head' : 'feet'));
    if (Math.abs(du) >= 6) P.push('slide ' + (Math.abs(du) >= 20 ? rnd(Math.abs(du) / 10, 1) + ' cm' : rnd(Math.abs(du)) + ' mm') + ' toward the patient\'s ' + (flank ? (du > 0 ? 'front' : 'back') : (du > 0 ? 'left' : 'right')));
    if (Math.abs(cs.fan - state.fan) >= 4) P.push('set the fan to about ' + (cs.fan > 0 ? '+' : cs.fan < 0 ? '−' : '') + rnd(Math.abs(cs.fan)) + '° (you have ' + (state.fan > 0 ? '+' : state.fan < 0 ? '−' : '') + rnd(Math.abs(state.fan)) + '°)');
    if (Math.abs(cs.rock - state.rock) >= 4) P.push('rock ' + rnd(Math.abs(cs.rock - state.rock)) + '° more toward the ' + (cs.rock > state.rock ? 'head' : 'feet'));
    if (W.press && Math.abs((cs.press || 0) - (state.press || 0)) >= 3) P.push((cs.press || 0) > (state.press || 0) ? 'press in a little more' : 'ease the pressure');
    if (!P.length) return 'You are already very close to the standard position. Press Check.';
    return 'The standard position is about here — ' + P.join('; ') + '.';
  }

  /* ---------- MEASURE: kidney length ---------- */
  function kidneyBand(mm) { return mm < 90 ? 'small (below the normal 9–13 cm)' : mm > 130 ? 'large (above the normal 9–13 cm)' : 'in the normal 9–13 cm range'; }

  /* what the frozen picture can show of the kidney: the longest chord on it, the same with the
     shadow lifted, whether both poles are in, and how far it is from the long-axis plane */
  function kidneyImage(frozen, side) {
    var id = side === 'right' ? 'rk-long' : 'lk-long', v = Views.BY[id], pre = side === 'right' ? 'RK' : 'LK';
    var out = { limit: Views.kidneyLength(frozen.raster, side), plane: null, poles: false, view: null };
    var m = Views.planeMatch(v, frozen.pose); if (m) out.plane = m.plane;
    var ar = Echo.areas(frozen.raster);
    out.poles = (ar[pre + '_UP'] || 0) >= 0.3 * Views.want(v, pre + '_UP') && (ar[pre + '_LO'] || 0) >= 0.3 * Views.want(v, pre + '_LO');
    var clear = Echo.raster(frozen.pose, frozen.depth, frozen.raster.px, { bins: 161, step: 1, noBlock: true });
    out.clearLimit = Views.kidneyLength(clear, side);
    var nv = Views.nearestPose(frozen.pose); out.view = nv.view ? nv.view.id : null;
    return out;
  }

  function scoreKidney(side, design, measured, img) {
    var err = (measured - design) / design, pass = Math.abs(err) <= TOL.kidney, L = [], who = side === 'right' ? 'right' : 'left';
    function add(k, t) { L.push({ k: k, t: t }); }
    add(pass ? 'ok' : 'bad', 'You measured ' + rnd(measured) + ' mm. The ' + who + ' kidney in this case is ' + design + ' mm long — ' + (err >= 0 ? '+' : '−') + rnd(Math.abs(err) * 100, 1) + ' % (pass within ±' + TOL.kidney * 100 + ' %).');
    add('ok', 'That is ' + kidneyBand(design) + '.');
    if (img) {
      if (!pass) {
        if (img.limit < 0.92 * design) {
          if (img.clearLimit >= 0.95 * design) add('warn', 'A pole is lost in rib shadow on this picture: the longest the kidney shows here is ' + rnd(img.limit) + ' mm. Slide the probe to a clear rib space so both poles show before you measure.');
          else add('warn', 'This plane does not run along the kidney\'s long axis — the longest the kidney shows here is ' + rnd(img.limit) + ' mm. Rotate and fan until both poles are in the picture (the Acquire mode practises this view).');
        } else if (err < 0) add('warn', 'The kidney on this picture is ' + rnd(img.limit) + ' mm pole to pole — you have stopped short of the poles. Put the calipers on the outer edge of each pole (the capsule).');
        else add('warn', 'The kidney on this picture is ' + rnd(img.limit) + ' mm pole to pole — your calipers reach past its poles. Put them on the outer edge of each pole.');
      } else if (!img.poles) add('warn', 'Right answer, but one pole was not clearly in this picture — check the long axis shows both poles before you trust a length.');
    }
    return { pass: pass, err: err, lines: L, design: design, measured: measured };
  }

  /* left–right comparison (SPEC decision 11: a difference over 15 mm is flagged) */
  function lrCompare(r, l) {
    var d = Math.abs(r - l);
    return { diff: d, flag: d > TOL.lr, text: 'Right ' + rnd(r) + ' mm, left ' + rnd(l) + ' mm: a difference of ' + rnd(d) + ' mm' + (d > TOL.lr ? ' — more than ' + TOL.lr + ' mm, which is flagged (a small kidney is a sign of chronic disease or renal artery disease; compare with the cortex and echogenicity).' : ' — within ' + TOL.lr + ' mm.') };
  }

  /* ---------- MEASURE: bladder volume ---------- */
  function shapeList() { var S = R.K.BLADDER.shapes; return ['cuboid', 'ellipsoid', 'prism', 'undefined'].filter(function (k) { return S[k]; }).map(function (k) { return { key: k, name: S[k].name, f: S[k].f }; }); }
  function volumeBand(mL) {
    return mL < 50 ? 'a small bladder' : mL < 150 ? 'below the first urge to void (about 150 mL)' : mL < 300 ? 'around the first urge (about 150 mL) up to fullness (about 300 mL)'
      : mL < 400 ? 'full — past the usual 300 mL fullness' : mL <= 600 ? 'within the 400–600 mL capacity range' : 'above the usual 400–600 mL capacity — distended';
  }
  /* D = { lat, ap, cc } in mm; shapeKey = the learner's choice */
  function scoreBladder(D, shapeKey, truth) {
    var S = R.K.BLADDER.shapes, mine = S[shapeKey] || S.ellipsoid, real = S[truth.shape], L = [];
    function add(k, t) { L.push({ k: k, t: t }); }
    var est = D.lat * D.ap * D.cc * mine.f / 1000, err = (est - truth.mL) / truth.mL, pass = Math.abs(err) <= TOL.bladder;
    add(pass ? 'ok' : 'bad', 'Your estimate: ' + rnd(D.lat) + ' × ' + rnd(D.ap) + ' × ' + rnd(D.cc) + ' mm × ' + mine.f + ' (' + mine.name + ') = ' + rnd(est) + ' mL. The counted volume in this case is ' + rnd(truth.mL) + ' mL — ' + (err >= 0 ? '+' : '−') + rnd(Math.abs(err) * 100, 1) + ' % (pass within ±' + TOL.bladder * 100 + ' %).');
    var shapeOK = shapeKey === truth.shape, best = D.lat * D.ap * D.cc * real.f / 1000;
    if (shapeOK) add('ok', 'You named the shape correctly: ' + real.name + ', factor ' + real.f + '.');
    else add('warn', 'The bladder here is a ' + real.name + ' (factor ' + real.f + '), not a ' + mine.name + ' (' + mine.f + '). With the right factor your own diameters give ' + rnd(best) + ' mL (' + (best >= truth.mL ? '+' : '−') + rnd(Math.abs(best - truth.mL) / truth.mL * 100, 1) + ' %).');
    // the diameters: inner wall to inner wall at the widest point; the model's own are 2 × its semi-axes
    var T = { lat: 2 * truth.ax[0], ap: 2 * truth.ax[1], cc: 2 * truth.ax[2] }, N = { lat: 'Width (transverse)', ap: 'Depth, front to back (transverse)', cc: 'Length, head to foot (sagittal)' };
    ['lat', 'ap', 'cc'].forEach(function (k) {
      var e = (D[k] - T[k]) / T[k];
      if (Math.abs(e) > 0.15) add('warn', N[k] + ': you measured ' + rnd(D[k]) + ' mm, the bladder\'s true extent is ' + rnd(T[k]) + ' mm (' + (e > 0 ? '+' : '−') + rnd(Math.abs(e) * 100) + ' %). Measure inner wall to inner wall at the widest point' + (k === 'ap' ? '; the transverse plane is tilted down behind the pubis, so the depth reads a little off' : '') + '.' + (k === 'cc' && e < 0 ? ' A bladder hides partly behind the pubic bone: press the probe in and rock the beam down until both the dome and the neck are in the picture, then measure.' : ''));
    });
    if (truth.foley) add('ok', 'A Foley balloon sits in this bladder: about ' + R.K.FOLEY.mL + ' mL of the counted volume is the balloon\'s.');
    add('ok', 'The counted volume is ' + volumeBand(truth.mL) + '. (Capacity 400–600 mL, first urge about 150 mL, fullness about 300 mL; the wall is 3–6 mm.)');
    return { pass: pass, est: est, err: err, lines: L, shapeOK: shapeOK, best: best, truth: truth.mL };
  }

  /* ---------- MEASURE: a random hidden case ----------
     A case the learner has not built, so the truth is not already on the screen. Lengths stay inside
     the range the model is verified over (80–130 mm); one case in three has a left–right
     difference over 15 mm so the flag has something to catch. */
  function randomCase(rand) {
    rand = rand || Math.random;
    function pick(a) { return a[Math.floor(rand() * a.length)]; }
    function between(a, b) { return Math.round(a + rand() * (b - a)); }
    var rl = between(82, 128), ll;
    if (rand() < 0.34) { ll = rl + (rand() < 0.5 ? -1 : 1) * between(17, 30); if (ll < 80 || ll > 130) ll = rl + (rl > 105 ? -1 : 1) * between(17, 28); }
    else ll = rl + between(-9, 9);
    ll = Math.max(80, Math.min(130, ll));
    var hyd = function () { var r = rand(); return r < 0.7 ? 'none' : r < 0.85 ? 'mild' : 'moderate'; };
    return {
      right: { hydro: hyd(), length: rl, cortex: R.K.CORTEX.normal, echo: 'normal', extra: 'none' },
      left: { hydro: hyd(), length: ll, cortex: R.K.CORTEX.normal, echo: 'normal', extra: 'none' },
      bladder: { volume: between(80, 520), shape: pick(['cuboid', 'ellipsoid', 'prism', 'undefined']), foley: rand() < 0.25 ? 'balloon' : 'none', contents: 'clear', wall: 'normal' },
      sex: rand() < 0.5 ? 'f' : 'm', fluid: 0
    };
  }

  /* the distance between two points of the image plane, in millimetres. The points are in the
     raster's own apex-based millimetres (x across, y down the beam) — true scale in the plane. */
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  TEE.Coach = { TOL: TOL, NAME: NAME, nameOf: nameOf, listOf: listOf, requirements: requirements, acquire: acquire, hintHow: hintHow, hintMove: hintMove,
    kidneyImage: kidneyImage, scoreKidney: scoreKidney, lrCompare: lrCompare, shapeList: shapeList, scoreBladder: scoreBladder, volumeBand: volumeBand,
    randomCase: randomCase, dist: dist, stars: stars };
})(typeof window !== 'undefined' ? window : globalThis);
