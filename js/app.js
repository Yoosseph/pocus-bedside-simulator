/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* app.js — the Renal-GU POCUS Simulator's Explore interface: free probe, rendering loop, the
   high-detail pass, freeze and save, and the case controls.

   Ported from the FAST Exam Simulator v0.8 (app.js), which built this interface and corrected
   it against Yuriy's own field use. v0.3 is Explore only: the learner drives a curvilinear
   probe over the three windows (right flank, left flank, suprapubic) on a case they choose,
   and the app names the nearest standard view and teaches it. Acquire scoring, Measure and the
   Read rounds are later versions — views.js already carries score(), sweepFor() and
   kidneyLength(), and renal.js the grading rule, that they will use.

   NOTHING HERE TOUCHES THE MODEL except through its public case API (Renal.kidneyPreset,
   Renal.setCase), exactly as the v0.2 preview page did. Every probe change goes through
   TTE.clampState + app.set, the same path the keyboard uses. The high-detail pass is
   display-only: the scoring rasters keep their own fixed resolution and are never taken from
   the picture.

   v0.4 adds FAST's phone-as-probe link (Yuriy, 23 Sep 2026), ported with its flat-phone start
   unchanged — this app has FAST's three windows. Not ported from FAST: the Trendelenburg
   control (supine only until the decubitus positions of v1.1) and the free-fluid readout (this
   app's cases carry no free fluid). */
(function (G) {
  'use strict';
  if (!G.document) return;                     // browser page only — skipped headless
  var TEE = G.TEE, Views = TEE.Views, TTE = TEE.TTE, Echo = TEE.Echo, R = TEE.Renal,
    Profile = TEE.Profile, Feedback = TEE.Feedback, V = TEE.V;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function starStr(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
  var POS_LABEL = TEE.TorsoUI.POS_LABEL, WIN_LABEL = TEE.TorsoUI.WIN_LABEL;
  var SIDE_OF = { ruq: 'right', luq: 'left' };

  /* ================= state ================= */
  var app = {
    win: 'ruq', states: {}, mode: 'explore', imgDepth: TTE.WINDOWS.ruq.depth, labels: true,
    interacting: 0, locked: false, anim: null, frozen: null, kside: 'right'
  };
  TTE.ORDER.forEach(function (w) { app.states[w] = TTE.clampState(w, TTE.WINDOWS[w].home); });
  Object.defineProperty(app, 'state', { get: function () { return app.states[app.win]; }, set: function (s) { app.states[app.win] = s; } });
  G.RenalApp = app;

  /* ================= rendering ================= */
  var echoCv = $('echo'), echoCtx = echoCv.getContext('2d');
  var off = document.createElement('canvas'), offCtx = off.getContext('2d');
  var last = { raster: null, pose: null }, rafId = 0, wantFine = false, settleTimer = 0;
  var geo = null;                                   // screen placement of the current raster

  function settledPx(D) { return Math.max(0.5, D / 300); }
  function requestRender(fine) {
    wantFine = wantFine || !!fine;
    if (rafId) return;
    rafId = requestAnimationFrame(function () { rafId = 0; var f = wantFine; wantFine = false; render(f); });
  }
  function paint(cv, cx, r) {
    cv.width = r.W; cv.height = r.H;
    cx.putImageData(new ImageData(Echo.shade(r), r.W, r.H), 0, 0);
  }
  function render(fine) {
    cancelHD();
    if (app.frozen) { drawScreen(); return; }
    var pose = TTE.pose(app.win, app.state), D = app.imgDepth;
    if (!pose) { $('offTorso').hidden = false; return; }
    $('offTorso').hidden = true;
    // coarse while the hand is moving, fine once it settles; the block scan is the other
    // half of the cost, so it is coarsened too
    var r = fine ? Echo.raster(pose, D, settledPx(D), { bins: 161, step: 1 })
      : Echo.raster(pose, D, D / 130, { bins: 91, step: 1.6 });
    paint(off, offCtx, r);
    last.raster = r; last.pose = pose;
    drawScreen();
    readouts(pose);
    /* the image line is measured on the SETTLED raster, so it is refreshed here, when one
       exists — not in updateNearest(), whose timer can fire before the next frame is drawn
       and would then describe the previous case */
    if (fine) { last.settled = r; imageReadout(); startHD(pose, D); }
  }

  /* ---------- progressive high-detail pass (FAST v0.6, ported unchanged) ----------
     Once the probe settles, the settled image is re-rendered at 2× and, when the machine is
     fast enough (or the Detail setting says always), 4× the pixel density, in ~12 ms slices
     so the page never freezes. Purely cosmetic: the scoring rasters (views.js) and the frozen
     image keep their own fixed resolution and never come through here. Any probe movement,
     freeze, window switch or case change cancels the pass. Posterior enhancement is on in this
     app (windows.js) and its table is built from the FINISHED raster, so every row band is
     rastered before any is shaded — the same order FAST uses, for the same reason. */
  var hd = { gen: 0, ms2: null };
  app.detail = (function () { try { var d = localStorage.getItem('renalsim.detail'); if (d === 'auto' || d === '2' || d === '4' || d === 'off') return d; } catch (e) { } return 'auto'; })();
  function cancelHD() { hd.gen++; }
  function startHD(pose, D) {
    if (app.detail === 'off' || app.frozen) return;
    var gen = ++hd.gen;
    var ladder = app.detail === '2' ? [2] : [2, 4];
    var r2 = null;                                 // the finished 2× raster feeds the 4× refinement
    runPass(0);
    function runPass(idx) {
      var F = ladder[idx];
      if (!F || gen !== hd.gen) return;
      // in auto mode only climb to 4× when the 2× pass proved the machine fast (< 500 ms)
      if (F === 4 && app.detail === 'auto' && !(hd.ms2 != null && hd.ms2 < 500)) return;
      var r = Echo.rasterBegin(pose, D, settledPx(D) / F, { bins: 161 * F, step: 1, keepBins: true });
      var img = new Uint8ClampedArray(r.W * r.H * 4);
      var j = 0, phase = 0, band = Math.max(4, Math.round(r.H / 48)), t0 = performance.now();
      (function slice() {
        if (gen !== hd.gen) return;
        var tS = performance.now();
        while (phase < 2 && performance.now() - tS < 12) {
          var j1 = Math.min(r.H, j + band);
          if (phase === 0) { if (F === 4 && r2) Echo.rasterRefineRows(r, r2, j, j1); else Echo.rasterRows(r, j, j1); }
          else Echo.shadeRows(r, img, j, j1, 1, { noiseGrid: F });
          j = j1;
          if (j >= r.H) { phase++; j = 0; }
        }
        if (phase < 2) { setTimeout(slice, 0); return; }
        if (gen !== hd.gen || app.frozen) return;
        if (F === 2) { hd.ms2 = performance.now() - t0; r2 = r; }
        app.hdLast = { W: r.W, H: r.H, F: F, ms: Math.round(performance.now() - t0) };
        off.width = r.W; off.height = r.H;
        offCtx.putImageData(new ImageData(img, r.W, r.H), 0, 0);
        last.raster = r;
        drawScreen();
        runPass(idx + 1);
      })();
    }
  }
  app.setDetail = function (d) {
    if (d !== 'auto' && d !== '2' && d !== '4' && d !== 'off') return;
    app.detail = d;
    try { localStorage.setItem('renalsim.detail', d); } catch (e) { /* ignore */ }
    var lbl = { auto: 'Auto', 2: 'High', 4: 'Max', off: 'Off' };
    var b = $('btnDetail'); if (b) { b.textContent = 'Detail: ' + lbl[d]; b.setAttribute('aria-pressed', d !== 'off'); }
    if (!app.frozen) requestRender(true);
  };

  function fitCanvas(cv) {
    var dpr = G.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    return { w: w, h: h, dpr: dpr };
  }
  /* the wedge on the screen: apex-based raster mm → screen px is (ax + x·s, ay + y·s) */
  function placement(r, W, Hh) {
    var top = 22, bot = 28, Rr = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0;
    var wmm = 2 * (Rr + r.D) * Math.sin(half), hmm = Rr + r.D - yTop;
    var s = Math.min((W - 66) / wmm, (Hh - top - bot) / hmm);
    return { ax: W / 2, ay: top - yTop * s, s: s, R: Rr, half: half, yTop: yTop, D: r.D, top: top };
  }
  function drawSector(ctx, img, r, W, Hh) {
    var g = placement(r, W, Hh), ax = g.ax, ay = g.ay, s = g.s, halfW = r.W * r.px / 2;
    geo = g;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, ax - halfW * s, ay + g.yTop * s, r.W * r.px * s, r.H * r.px * s);
    var ol = Echo.outline(r, 40);
    ctx.strokeStyle = 'rgba(160,170,180,.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ol.forEach(function (q, k) { if (k) ctx.lineTo(ax + q[0] * s, ay + q[1] * s); else ctx.moveTo(ax + q[0] * s, ay + q[1] * s); }); ctx.closePath(); ctx.stroke();
    var sx = Math.min(W - 28, ax + (g.R + g.D) * Math.sin(g.half) * s + 10);
    ctx.fillStyle = '#8a929c'; ctx.font = '10px ui-monospace, Menlo, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (var cm = 0; cm * 10 <= g.D; cm++) {
      var y = ay + (g.R + cm * 10) * s, major = cm % 5 === 0;
      ctx.fillRect(sx, y - 0.5, major ? 8 : 4, major ? 1.5 : 1);
      if (major && cm) ctx.fillText(cm, sx + 10, y);
    }
    // indicator marker: the side of the screen the probe's indicator points to
    var side = TTE.convention() === 'cardiac' ? 1 : -1, an = g.half * 0.8, rr = g.R + g.D * 0.06;
    ctx.fillStyle = '#f2ae2e';
    ctx.beginPath(); ctx.arc(ax + side * (Math.sin(an) * rr * s + 8), ay + Math.cos(an) * rr * s + 4, 4.5, 0, Math.PI * 2); ctx.fill();
    if (app.labels) {
      var labs = Echo.labels(r, 0.8);
      ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      labs.forEach(function (l) {
        var x = ax + l.x * s, yy = ay + l.y * s;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(l.name, x, yy);
        ctx.fillStyle = '#9fe3ff'; ctx.fillText(l.name, x, yy);
      });
    }
  }
  function drawScreen() {
    var r = app.frozen ? app.frozen.raster : last.raster; if (!r) return;
    var img = app.frozen ? app.frozen.canvas : off;
    var c = fitCanvas(echoCv), ctx = echoCtx;
    if (c.w < 80 || c.h < 90) return;                       // not laid out yet
    ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
    ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, c.w, c.h);
    drawSector(ctx, img, r, c.w, c.h);
    if (app.overlay) app.overlay(ctx, geo, r);              // Measure's calipers (js/modes.js)
  }

  function fmtRot(f) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? '↺ ' : '↻ ') + Math.abs(f).toFixed(0) + '°'; }
  /* One wording for the whole app: torsoui.js owns it, both body drawings print it, and this
     readout prints its short form. Three copies of "which way does the indicator point" is
     exactly how FAST v0.7's front view came to contradict the model. */
  function indicatorWords(i) { return TEE.TorsoUI.indicatorSay(i, true); }
  function fmtTilt(f, pos, neg) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? pos : neg) + ' ' + Math.abs(f).toFixed(0) + '°'; }
  function readouts(pose) {
    var s = app.state, W = TTE.WINDOWS[app.win];
    var flank = W.side && W.side !== 'front';
    $('roPos').textContent = flank
      ? (s.u >= 0 ? '+' : '') + Math.round(s.u) + ' fwd · ' + Math.round(-s.v - 62) + ' ↓xiph'
      : Math.round(s.u - TEE.Body.P.X0) + ' · ' + Math.round(-s.v - 62) + ' ↓xiph';
    $('roPos').title = flank
      ? Math.round(Math.abs(s.u)) + ' mm ' + (s.u >= 0 ? 'in front of' : 'behind') + ' the window centre line, ' + Math.round(-s.v - 62) + ' mm below the xiphoid'
      : Math.round(s.u - TEE.Body.P.X0) + ' mm from the midline, ' + Math.round(-s.v - 62) + ' mm below the xiphoid';
    $('roInd').textContent = pose ? indicatorWords(pose.i) : '—';
    $('roRot').textContent = fmtRot(s.rot);
    $('roFan').textContent = fmtTilt(s.fan, '+', '−');
    $('roRock').textContent = fmtTilt(s.rock, '▲ head', '▼ feet');
    $('roPress').textContent = Math.round(s.press || 0) + ' mm';
    $('roPressWrap').hidden = !W.press;
    $('scrPos').textContent = POS_LABEL[TTE.position()] + ' · ' + WIN_LABEL[app.win];
    $('scrImgDepth').textContent = (app.imgDepth / 10).toFixed(0) + ' cm';
    $('scrConv').textContent = TTE.convention() === 'cardiac' ? 'indicator right ▶' : '◀ indicator left';
    $('scrCase').textContent = app.hideCase ? '' : caseShort();   // Measure hides the case: the truth is what the learner is measuring
    torso.update(pose);
  }

  /* ================= the case, in words ================= */
  var LEN_KEY = function (mm) { var L = R.K.LENGTH; for (var k in L) if (L[k] === mm) return k; return null; };
  var CTX_KEY = function (mm) { var C = R.K.CORTEX; for (var k in C) if (C[k] === mm) return k; return null; };
  var EXTRA_NAME = { none: '', cyst: 'simple cyst', complex: 'complex cyst', parapelvic: 'parapelvic cyst', mass: 'mass', erp: 'extra-renal pelvis',
    stone: 'stone', vessels: 'dilated hilar vessels', prominent: 'prominent pyramids' };
  function kidneyWords(k) {
    var bits = [];
    bits.push(k.hydro === 'none' ? 'no hydronephrosis' : k.hydro + ' hydronephrosis');
    bits.push(k.length + ' mm');
    bits.push('cortex ' + k.cortex + ' mm');
    if (k.echo === 'increased') bits.push('bright cortex');
    if (k.extra && k.extra !== 'none') bits.push(EXTRA_NAME[k.extra] || k.extra);
    return bits.join(', ');
  }
  function kidneyShort(k) {
    var n = k.hydro === 'none' ? '' : k.hydro + ' hydro';
    var chronic = (k.length < R.K.LENGTH.normal || k.cortex < R.K.CORTEX.normal || k.echo === 'increased') ? 'chronic' : '';
    var x = k.extra && k.extra !== 'none' ? (EXTRA_NAME[k.extra] || k.extra) : '';
    return [n, chronic, x].filter(Boolean).join(', ') || 'normal';
  }
  function bladderWords() {
    var c = R.getCase(), b = R.bladder(), sh = R.K.BLADDER.shapes[b.shape];
    return 'bladder ' + b.mL + ' mL (' + c.bladder.volume + '), ' + sh.name + ' shape, ' + (b.foley ? 'Foley balloon in place' : 'no Foley') +
      (b.contents === 'clot' ? ', echodensity in the lumen' : '') + ', wall ' + b.wall + ' mm';
  }
  function caseLong() {
    var c = R.getCase();
    return 'Right kidney: ' + kidneyWords(c.right) + '. Left kidney: ' + kidneyWords(c.left) + '. ' +
      bladderWords().replace(/^b/, 'B') + '. ' + (c.sex === 'm' ? 'Male.' : 'Female.');
  }
  function caseShort() {
    var c = R.getCase(), b = R.bladder();
    return 'R ' + kidneyShort(c.right) + ' · L ' + kidneyShort(c.left) + ' · bladder ' + b.mL + ' mL' + (b.foley ? ' + Foley' : '') + ' · ' + (c.sex === 'm' ? 'male' : 'female');
  }
  app.caseLine = caseLong;

  /* ================= state changes ================= */
  var torso = new TEE.TorsoUI.TorsoUI($('torsoHost'), app);
  torso.ringUI = new TEE.TorsoUI.RingUI($('ringHost'), app);
  torso.pad = new TEE.TorsoUI.TiltPad($('padHost'), app);
  torso.gauge = new TEE.TorsoUI.PressGauge($('gaugeHost'), app);

  function wrap180(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
  app.nudge = function (k, dv) {
    if (app.locked) return;
    var o = {}; o[k] = (app.state[k] || 0) + dv; app.set(o);
  };
  app.set = function (partial, settle) {
    if (app.locked) return;
    cancelAnim();
    var s = Object.assign({}, app.state, partial);
    if (partial.rot != null) s.rot = wrap180(s.rot);
    app.state = TTE.clampState(app.win, s);
    changed();
    if (settle) app.settleSoon();
  };
  /* Switching window moves the probe to another PLACE ON THE BODY, so the phone re-zeroes.
     Changing the case does not — the probe has not moved. */
  app.setWindow = function (w, partial) {
    if (app.locked || !TTE.WINDOWS[w]) return;
    var changedWin = w !== app.win;
    app.win = w;
    if (partial) app.states[w] = TTE.clampState(w, Object.assign({}, app.states[w], partial));
    app.imgDepth = TTE.WINDOWS[w].depth;
    windowButtons();
    followSide();
    if (changedWin && phone.session) phoneSendWin();
    changed(); app.settleSoon();
  };
  function windowButtons() {
    document.querySelectorAll('#winSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-win') === app.win); });
    $('winHint').textContent = TTE.WINDOWS[app.win].hint;
  }
  app.setConvention = function (c) {
    TTE.setConvention(c);
    try { localStorage.setItem('renalsim.convention', TTE.convention()); } catch (e) { /* ignore */ }
    document.querySelectorAll('#convSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-conv') === TTE.convention()); });
    if (app.frozen) unfreeze();
    requestRender(true);
  };
  app.beginInteraction = function () { app.interacting++; };
  app.endInteraction = function () { app.interacting = Math.max(0, app.interacting - 1); app.settleSoon(); };
  app.settleSoon = function () { clearTimeout(settleTimer); settleTimer = setTimeout(settled, 150); };
  app.resetProbe = function () { if (app.locked) return; app.set(Object.assign({}, TTE.WINDOWS[app.win].home), true); };
  app.toggleLabels = function () { setLabels(!app.labels); drawScreen(); };
  function changed() {
    requestRender(false);
    app.settleSoon();
  }
  function settled() {
    if (app.interacting || app.anim) return;
    requestRender(true);
    setTimeout(updateNearest, 0);
  }

  function cancelAnim() { if (app.anim) { cancelAnimationFrame(app.anim.raf); app.anim = null; $('sweepCaption').textContent = ''; } }
  function animateTo(target, ms, done, tick) {
    cancelAnim();
    var from = Object.assign({}, app.state), t0 = performance.now(), a = { raf: 0 }, w = app.win;
    if (target.rot != null) { var d = wrap180(target.rot - from.rot); target = Object.assign({}, target, { rot: from.rot + d }); }
    app.anim = a;
    function step(now) {
      if (app.anim !== a) return;
      var f = Math.min(1, (now - t0) / ms), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, s = {};
      for (var k in from) s[k] = from[k] + ((target[k] == null ? from[k] : target[k]) - from[k]) * e;
      s.rot = wrap180(s.rot);
      app.states[w] = TTE.clampState(w, s);
      render(false);
      if (tick) tick(f);
      if (f < 1) a.raf = requestAnimationFrame(step);
      else { app.anim = null; requestRender(true); updateNearest(); if (done) done(); }
    }
    a.raf = requestAnimationFrame(step);
  }
  /* go to a view's canonical state, moving to its window first if needed */
  function goToView(id, ms, done) {
    var v = Views.BY[id], c = Views.canon(id); if (!c) return;
    if (app.frozen) unfreeze();
    if (v.window !== app.win) { app.win = v.window; windowButtons(); followSide(); if (phone.session) phoneSendWin(); }
    app.imgDepth = v.scoreDepth;
    animateTo(c.state, ms || 1500, done);
  }
  app.goToView = goToView;

  /* ================= window / orientation controls ================= */
  document.querySelectorAll('#winSeg button').forEach(function (b) { b.onclick = function () { app.setWindow(b.getAttribute('data-win')); }; });
  document.querySelectorAll('#convSeg button').forEach(function (b) { b.onclick = function () { app.setConvention(b.getAttribute('data-conv')); }; });

  /* ================= bezel =================
     Image depth: bezel −/+ and the keys [ ] (or − =), 1 cm steps over each window's
     depthRange. Changing depth while frozen unfreezes first, because the frozen picture was
     rendered at its own depth. Depth is display only: every score renders at the view's own
     scoreDepth. */
  app.nudgeDepth = function (dv) {
    if (app.frozen) unfreeze();
    var DR = TTE.WINDOWS[app.win].depthRange || [80, 240];
    var d = Math.max(DR[0], Math.min(DR[1], app.imgDepth + dv));
    if (d === app.imgDepth) return;
    app.imgDepth = d; $('scrImgDepth').textContent = (d / 10).toFixed(0) + ' cm';
    requestRender(true);
  };
  $('btnDepthMinus').onclick = function () { app.nudgeDepth(-10); };
  $('btnDepthPlus').onclick = function () { app.nudgeDepth(10); };
  $('btnFreezeAny').onclick = function () { toggleFreeze(); };
  $('btnSave').onclick = function () { saveImage(); };
  $('btnLabels').onclick = function () { app.toggleLabels(); };
  $('btnDetail').onclick = function () {
    var next = { auto: '2', 2: '4', 4: 'off', off: 'auto' };
    app.setDetail(next[app.detail] || 'auto');
  };
  app.setDetail(app.detail);                       // reflect the saved setting on the button
  $('btnResetProbe').onclick = function () { app.resetProbe(); };
  function setLabels(on) { app.labels = on; $('btnLabels').setAttribute('aria-pressed', on); }

  /* ================= case controls (the right column) =================
     The same controls the v0.2 preview page carried, with the same data-* values and the same
     calls into the model (Renal.kidneyPreset, Renal.setCase). One change of behaviour, stated:
     the preview had ONE set of kidney buttons that applied to whichever side its view showed and
     reset the other side to normal on every render. Here each kidney keeps its own settings, so
     a bilateral case can be built; the "This kidney" group edits the side named in its heading,
     which follows the window (right flank → right kidney, left flank → left kidney) and can be
     switched by hand — from the suprapubic window, say. */
  function followSide() { var s = SIDE_OF[app.win]; if (s && s !== app.kside) { app.kside = s; renderCase(); } }
  app.setKidneySide = function (s) { if (s !== 'right' && s !== 'left') return; app.kside = s; renderCase(); };
  function press(sel, attr, val) {
    document.querySelectorAll(sel + ' button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute(attr) === String(val)); });
  }
  function renderCase() {
    var c = R.getCase(), k = c[app.kside];
    press('#kSideSeg', 'data-kside', app.kside);
    $('kidneyHead').textContent = app.kside === 'right' ? 'Right kidney' : 'Left kidney';
    press('#hydroSeg', 'data-hydro', k.hydro);
    press('#sizeSeg', 'data-size', LEN_KEY(k.length));
    press('#cortexSeg', 'data-cortex', CTX_KEY(k.cortex));
    press('#echoSeg', 'data-echo', k.echo);
    press('#extraSeg', 'data-extra', k.extra);
    press('#volSeg', 'data-vol', c.bladder.volume);
    press('#shapeSeg', 'data-shape', c.bladder.shape);
    press('#foleySeg', 'data-foley', c.bladder.foley);
    press('#contentsSeg', 'data-contents', c.bladder.contents);
    press('#wallSeg', 'data-wall', c.bladder.wall);
    press('#sexSeg', 'data-sex', c.sex);
    $('caseLine').textContent = caseLong();
  }
  function afterCase() {
    renderCase();
    if (app.frozen) unfreeze();
    changed();
  }
  function setKidney(o) { R.kidneyPreset(app.kside, o); afterCase(); }
  function setBladder(o) { R.setCase({ bladder: o }); afterCase(); }
  app.setKidney = setKidney; app.setBladder = setBladder;
  app.setSex = function (s) { R.setCase({ sex: s }); afterCase(); };
  function bind(sel, attr, fn) { document.querySelectorAll(sel + ' button').forEach(function (b) { b.onclick = function () { fn(b.getAttribute(attr)); }; }); }
  bind('#kSideSeg', 'data-kside', app.setKidneySide);
  bind('#hydroSeg', 'data-hydro', function (v) { setKidney({ hydro: v }); });
  bind('#sizeSeg', 'data-size', function (v) { setKidney({ length: v }); });
  bind('#cortexSeg', 'data-cortex', function (v) { setKidney({ cortex: v }); });
  bind('#echoSeg', 'data-echo', function (v) { setKidney({ echo: v }); });
  bind('#extraSeg', 'data-extra', function (v) { setKidney({ extra: v }); });
  bind('#volSeg', 'data-vol', function (v) { setBladder({ volume: v }); });
  bind('#shapeSeg', 'data-shape', function (v) { setBladder({ shape: v }); });
  bind('#foleySeg', 'data-foley', function (v) { setBladder({ foley: v }); });
  bind('#contentsSeg', 'data-contents', function (v) { setBladder({ contents: v }); });
  bind('#wallSeg', 'data-wall', function (v) { setBladder({ wall: v }); });
  bind('#sexSeg', 'data-sex', app.setSex);
  $('btnCaseReset').onclick = function () {
    var N = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
    R.kidneyPreset('right', N); R.kidneyPreset('left', N);
    R.setCase({ bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' } });
    afterCase();
  };

  /* ================= nearest standard view ================= */
  function updateNearest() {
    var res = Views.nearest(app.win, app.state), v = res.view, name, teach, stars = '';
    if (v) { name = v.name; teach = v.teach; stars = starStr(res.quality); }
    else { name = 'No standard view'; teach = res.closest ? 'Closest: ' + res.closest.name + ' — ' + res.closest.how : ''; }
    $('nearName').textContent = name;
    $('nearStars').textContent = stars;
    $('nearTeach').textContent = teach;
    $('scrNearest').innerHTML = v ? '<span class="nv">≈ ' + esc(v.short) + ' ' + stars + '</span>' : '<span class="nv none">no standard view</span>';
    if (v && app.mode === 'explore') Profile.update(function (d) { d.explored[v.id] = true; });
    setFb(v);
  }
  /* what is actually in THIS image — measured on the settled raster, never assumed from the
     case, which is the rule Read will grade by. Deliberately descriptive: areas, not a grade. */
  function imageReadout() {
    var r = last.settled || last.raster; if (!r) return;
    var ar = Echo.areas(r), W = TTE.WINDOWS[app.win], tot = 0, k;
    for (k in ar) tot += ar[k];
    var sh = tot ? Math.round(100 * (ar.SHADOW || 0) / tot) : 0, parts = [];
    if (W.side === 'right' || W.side === 'left') {
      var pre = W.side === 'right' ? 'RK' : 'LK', kid = 0;
      for (k in ar) if ((k === pre + 'ID' || k.indexOf(pre + '_') === 0) && k !== pre + '_VEIN') kid += ar[k];
      parts.push((W.side === 'right' ? 'right' : 'left') + ' kidney ' + kid.toFixed(1) + ' cm²');
      if (ar[pre + '_CAV']) parts.push('collecting system ' + ar[pre + '_CAV'].toFixed(1) + ' cm²');
    } else {
      var bl = (ar.BLADDER || 0) + (ar.BL_NECK || 0);
      parts.push(bl ? 'bladder ' + bl.toFixed(1) + ' cm²' : 'no bladder in this image');
      if (R.bladder().foley) parts.push(ar.FOLEY ? 'Foley balloon ' + ar.FOLEY.toFixed(1) + ' cm²' : 'the balloon is not in this plane — sweep to find it');
    }
    parts.push(sh + ' % of the frame in shadow');
    $('imgLine').innerHTML = '<b>In this image:</b> ' + esc(parts.join(' · '));
  }

  (function () {
    var sel = $('gotoSelect');
    Views.PLANES.forEach(function (p) {
      var v = Views.forCase(p); if (!v) return;
      var o = document.createElement('option'); o.value = p; o.textContent = v.name; sel.appendChild(o);
    });
  })();
  $('btnGoto').onclick = function () {
    var v = Views.forCase($('gotoSelect').value);
    if (v) goToView(v.id, 1500);
  };

  /* guided moves — driven through the normal path, so the drawings, the readouts and the
     nearest-view card follow them exactly as they follow a hand */
  function caption(t) { $('sweepCaption').textContent = t; }
  function chain(ids, intro, outro, gap) {
    caption(intro);
    (function next(i) {
      if (i >= ids.length) { caption(outro); return; }
      goToView(ids[i], i ? (gap || 2200) : 900, function () { setTimeout(function () { next(i + 1); }, 550); });
    })(0);
  }
  function lowestSweep(id, st) {
    var v = Views.BY[id], key = v.caudal || 'rock', best = null, d;
    for (d = -4; d >= -44; d -= 4) {                      // aim further and further toward the feet, as sweepFor does
      var s2 = Object.assign({}, st); s2[key] += d;
      if (Views.score(id, s2).pass) best = { state: s2, moved: d };
    }
    return best;
  }
  var SWEEPS = {
    exam: function () { chain(Views.PLANES.slice(), 'The six views, in order: each kidney in long and short axis, then the bladder in two planes…', 'That is the exam: right kidney, left kidney, then the bladder in two planes.'); },
    turn: function () { chain(['rk-long', 'rk-short'], 'Right kidney, long axis — now rotating a quarter turn to the short axis…', 'From the long axis a quarter turn gives the short axis through the hilum.', 2600); },
    balloon: function () {
      var foley = R.bladder().foley, st = Views.canon('bl-trans').state;
      caption(foley ? 'Bladder, transverse — now sweeping down through the bladder to its floor, where the balloon sits…' : 'Bladder, transverse — now sweeping down through the bladder to its floor. This case has no Foley, so there is no balloon to find.');
      goToView('bl-trans', 900, function () {
        /* with a balloon the sweep stops where the plane catches it. Without one there is nothing to stop
           for, and sweepFor would stop at once, so the sweep goes on to the lowest plane that is still a
           bladder view: down through the bladder to its floor and neck */
        var sw = foley ? Views.sweepFor('bl-trans', st, ['FOLEY']) : lowestSweep('bl-trans', st);
        if (!sw) { caption(foley ? 'No sweep from the transverse view reaches the balloon in this case.' : 'No sweep from the transverse view reaches the bladder floor in this case.'); return; }
        animateTo(Object.assign({}, app.state, sw.state), 2600, function () {
          caption(foley ? 'The balloon: the plane now catches it, at the bladder floor.' : 'The bladder floor and neck: the sweep ends here. With a Foley in place, the balloon would sit at this spot.');
        });
      });
    }
  };
  document.querySelectorAll('[data-sweep]').forEach(function (b) { b.onclick = function () { var f = SWEEPS[b.getAttribute('data-sweep')]; if (f) f(); }; });

  /* ================= freeze anywhere =================
     The frozen picture is the sharpest one already on screen when a high-detail pass has landed
     for this pose; otherwise the settled 1× image is rendered now. Any measurement a later
     version takes off a frozen image will use the pose and depth, never the picture's
     resolution. */
  app.keyFreeze = function () { toggleFreeze(); };
  function toggleFreeze() { if (app.frozen) unfreeze(); else freeze(); }
  function samePose(a, b) {
    return Math.abs(a.tip[0] - b.tip[0]) + Math.abs(a.tip[1] - b.tip[1]) + Math.abs(a.tip[2] - b.tip[2]) < 1e-6 &&
      Math.abs(a.n[0] - b.n[0]) + Math.abs(a.n[1] - b.n[1]) + Math.abs(a.n[2] - b.n[2]) +
      Math.abs(a.L[0] - b.L[0]) + Math.abs(a.L[1] - b.L[1]) + Math.abs(a.L[2] - b.L[2]) < 1e-9;
  }
  var frozenId = 0;                                  // which frozen picture a caliper belongs to (js/modes.js)
  function freeze() {
    if (!last.raster) return;
    cancelAnim(); cancelHD();
    var pose = TTE.pose(app.win, app.state), D = app.imgDepth, px1 = settledPx(D), r, cv;
    if (!pose) return;
    if (last.raster.px <= px1 + 1e-9 && last.raster.D === D && last.pose && samePose(last.pose, pose)) {
      r = last.raster; cv = document.createElement('canvas'); cv.width = off.width; cv.height = off.height; cv.getContext('2d').drawImage(off, 0, 0);
    } else {
      r = Echo.raster(pose, D, px1, { bins: 161, step: 1 });
      cv = document.createElement('canvas'); paint(cv, cv.getContext('2d'), r);
    }
    app.frozen = { id: ++frozenId, raster: r, canvas: cv, pose: pose, position: TTE.position(), state: Object.assign({}, app.state), depth: D, win: app.win, mode: app.mode };
    app.locked = true;
    $('freezeTag').hidden = false;
    $('btnFreezeAny').textContent = 'Unfreeze'; $('btnFreezeAny').setAttribute('aria-pressed', 'true');
    drawScreen();
  }
  function unfreeze() {
    app.frozen = null; app.locked = false;
    $('freezeTag').hidden = true;
    $('btnFreezeAny').textContent = 'Freeze'; $('btnFreezeAny').setAttribute('aria-pressed', 'false');
    requestRender(true);
  }
  app.freeze = freeze; app.unfreeze = unfreeze;

  /* ================= save image =================
     Exports the picture on the screen — frozen or live — as a PNG with the screen captions
     burned in and a credit line. PNG because it is lossless: no compression artefacts in the
     speckle or in a thin rim of hydronephrosis, which is the whole point of the picture. */
  function saveImage() {
    var r = app.frozen ? app.frozen.raster : last.raster; if (!r) return;
    var W = 1200, Hh = 900, top = 34, bot = 30, S = 2;
    var cv = document.createElement('canvas'); cv.width = W * S; cv.height = (Hh + top + bot) * S;
    var ctx = cv.getContext('2d'); ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, Hh + top + bot);
    ctx.save(); ctx.translate(0, top);
    var keep = geo;
    drawSector(ctx, app.frozen ? app.frozen.canvas : off, r, W, Hh);
    geo = keep;                                                    // keep the screen's placement
    ctx.restore();
    var mono = '600 15px ui-monospace, Menlo, monospace';
    ctx.font = mono; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2ae2e'; ctx.textAlign = 'left'; ctx.fillText($('scrPos').textContent, 14, 12);
    ctx.fillStyle = '#9aa3ad'; ctx.font = '13px ui-monospace, Menlo, monospace'; ctx.fillText($('scrCase').textContent, 14, 26);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e6e8eb'; ctx.font = mono; ctx.fillText($('scrConv').textContent, W - 14, 12);
    ctx.font = '13px ui-monospace, Menlo, monospace'; ctx.fillStyle = '#9aa3ad';
    ctx.fillText('depth ' + $('scrImgDepth').textContent + (app.frozen ? ' · frozen' : ''), W - 14, 26);
    var y = Hh + top + bot / 2, near = $('scrNearest').textContent.trim();
    ctx.textAlign = 'left'; ctx.fillStyle = '#9fe3ff'; ctx.fillText(near, 14, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#6f7780'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Renal-GU POCUS Simulator · teaching model, not a diagnostic image · © 2026 POCUS Bedside Simulator contributors', W - 14, y);
    var stamp = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var name = 'renal-sim-' + app.mode + '-' + app.win + '-' + stamp.getFullYear() + pad(stamp.getMonth() + 1) + pad(stamp.getDate()) +
      '-' + pad(stamp.getHours()) + pad(stamp.getMinutes()) + pad(stamp.getSeconds()) + '.png';
    app.lastSaved = name;                                          // for the browser test
    cv.toBlob(function (blob) {
      if (!blob) return;
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    }, 'image/png');
  }
  app.saveImage = saveImage;

  /* ================= feedback ================= */
  var fbTarget = null, lastResult = '';
  function setFb(v) { fbTarget = v; $('fbView').textContent = v ? v.short : 'this image'; }
  function describe(st) {
    var W = TTE.WINDOWS[app.win], bits = [];
    bits.push(W.side && W.side !== 'front'
      ? 'footprint ' + Math.round(st.u) + ' mm ' + (st.u >= 0 ? 'in front of' : 'behind') + ' the ' + WIN_LABEL[app.win].toLowerCase() + ' centre line, ' + Math.round(-st.v - 62) + ' mm below the xiphoid'
      : 'footprint ' + Math.round(st.u - TEE.Body.P.X0) + ' mm from the midline, ' + Math.round(-st.v - 62) + ' mm below the xiphoid');
    bits.push('rotated ' + Math.round(st.rot) + '°');
    bits.push(Math.abs(st.fan) < 3 ? 'no fan' : 'fanned ' + Math.round(st.fan) + '°');
    bits.push(Math.abs(st.rock) < 3 ? 'no rock' : 'rocked ' + Math.round(st.rock) + '° toward the ' + (st.rock > 0 ? 'head' : 'feet'));
    if (W.press) bits.push('pressed ' + Math.round(st.press || 0) + ' mm');
    return bits.join(', ');
  }
  $('btnFb').onclick = function () {
    var f = $('fbForm'), open = f.hidden; f.hidden = !open; this.setAttribute('aria-expanded', open);
    if (open) { $('fbStatus').hidden = true; $('btnFbCopy').hidden = true; $('fbText').focus(); }
  };
  function fbPayload() {
    return { viewId: fbTarget ? fbTarget.id : 'free-explore', viewName: fbTarget ? fbTarget.name : 'Free explore', mode: app.mode,
      probeState: TTE.position() + ', ' + WIN_LABEL[app.win] + ', ' + describe(app.state) + ', image depth ' + app.imgDepth + ' mm, ' +
        TTE.convention() + ' orientation, case: ' + caseLong(),
      result: lastResult, profile: Profile.isGuest() ? 'guest' : 'signed-in', comment: $('fbText').value.trim() };
  }
  $('fbForm').onsubmit = function (e) {
    e.preventDefault();
    var p = fbPayload(), st = $('fbStatus');
    if (!p.comment) { st.textContent = 'Write something first.'; st.hidden = false; return; }
    $('btnFbSend').disabled = true; st.textContent = 'Sending…'; st.hidden = false;
    Feedback.submit(p).then(function () {
      st.textContent = 'Thank you — sent to the author.'; $('fbText').value = '';
      setTimeout(function () { $('fbForm').hidden = true; $('btnFb').setAttribute('aria-expanded', false); }, 1800);
    }, function (err) {
      st.textContent = err.message + ' You can copy the comment instead.'; $('btnFbCopy').hidden = false;
    }).then(function () { $('btnFbSend').disabled = false; });
  };
  $('btnFbCopy').onclick = function () {
    Feedback.copy(Feedback.asText(fbPayload())).then(
      function () { $('fbStatus').textContent = 'Copied to the clipboard with the view reference.'; },
      function () { $('fbStatus').textContent = 'Copy failed — select the text and copy it manually.'; });
  };

  /* ================= user / progress ================= */
  function userChip() {
    var b = $('btnUser'), d = Profile.data();
    $('userLabel').textContent = Profile.isGuest() ? 'Guest · sign in' : Profile.id();
    b.classList.toggle('signed', !Profile.isGuest());
    var seen = Views.LIST.filter(function (v) { return d.explored[v.id]; }).length;
    b.title = 'Seen ' + seen + ' of ' + Views.LIST.length + ' standard views';
  }
  function openModal(id) { var m = $(id); m.hidden = false; var f = m.querySelector('input, button'); if (f) f.focus(); }
  function closeModals() { document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; }); }
  document.querySelectorAll('.modal').forEach(function (m) {
    m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) closeModals(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModals(); });
  $('btnHelp').onclick = function () { openModal('helpModal'); };
  $('btnUser').onclick = function () { renderUser(); openModal('userModal'); };
  function renderUser() {
    $('eraseConfirm').hidden = true;
    $('signinMsg').textContent = Profile.isGuest() ? 'You are working as a guest.' : 'Signed in as ' + Profile.id() + '.';
    var list = Profile.list(), h = '';
    if (list.length) h = '<span class="small muted">Profiles on this device:</span> ' + list.map(function (p) { return '<button data-p="' + esc(p) + '" class="' + (p === Profile.id() ? 'on' : '') + '">' + esc(p) + '</button>'; }).join('');
    $('profileList').innerHTML = h;
    $('profileList').querySelectorAll('button').forEach(function (b) { b.onclick = function () { Profile.signIn(b.getAttribute('data-p')); renderUser(); userChip(); }; });
    var d = Profile.data(), rows = Views.LIST.map(function (v) {
      var a = d.acquire[v.id], acq = a && a.tries ? (a.best ? starStr(a.best) + ' · ' : 'not yet · ') + a.tries + (a.tries === 1 ? ' try' : ' tries') : '—';
      return '<tr><td>' + esc(v.name) + '</td><td>' + (d.explored[v.id] ? '✓ seen' : '—') + '</td><td>' + esc(acq) + '</td></tr>';
    }).join(''), m = d.measure || {}, mk = m.kidney || {}, mb = m.bladder || {};
    function mrow(label, o) { return '<tr><td>' + label + '</td><td colspan="2">' + (o && o.n ? o.passed + ' of ' + o.n + ' within tolerance' + (o.last != null ? ' · last error ' + (o.last >= 0 ? '+' : '−') + Math.abs(o.last).toFixed(0) + ' %' : '') : '—') + '</td></tr>'; }
    $('progressTable').innerHTML = '<table><thead><tr><th>Standard view</th><th>Explored</th><th>Acquire</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<thead><tr><th colspan="3">Measure</th></tr></thead><tbody>' + mrow('Kidney length (±10 %)', mk) + mrow('Bladder volume (±20 %)', mb) + '</tbody></table>';
    $('btnErase').disabled = false;
  }
  $('signinForm').onsubmit = function (e) {
    e.preventDefault();
    var v = $('emailInput').value;
    if (!Profile.valid(v)) { $('signinMsg').textContent = 'That does not look like an email address.'; return; }
    Profile.signIn(v); $('emailInput').value = ''; renderUser(); userChip();
  };
  $('btnSignOut').onclick = function () { Profile.signOut(); renderUser(); userChip(); };
  $('btnExport').onclick = function () {
    var blob = new Blob([Profile.exportJSON()], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'renal-simulator-progress-' + Profile.id().replace(/[^a-z0-9]+/gi, '_') + '.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  $('btnErase').onclick = function () { $('eraseWho').textContent = Profile.isGuest() ? 'the guest profile' : Profile.id(); $('eraseConfirm').hidden = false; };
  $('btnEraseNo').onclick = function () { $('eraseConfirm').hidden = true; };
  $('btnEraseYes').onclick = function () { Profile.erase(); renderUser(); userChip(); };

  /* ================= phone as probe (renal v0.4, ported unchanged from FAST v0.8) ========
     The phone streams {t:'p', rot, fan, rock, du, dv, press, m} (js/probepage.js). Angles are
     RELATIVE to the phone's zeroed grip and land on top of a flat-aligned base, so "phone
     lying flat" = the probe lying flat on the skin at that window. Slide arrives as mm
     increments. Scoring is untouched: frames go through the same TTE.clampState + app.set
     path as the keyboard, and are dropped while the image is frozen (app.locked). */
  var phone = { session: null, base: null, unseen: true };
  /* Flat-aligned start (locked by Yuriy's POCUS field tests, v0.19–v0.20): when the phone
     links or zeroes, the PROBE starts in the same flat stance as the phone lying flat — no
     fan, no rock, and the indicator turned to match the phone's amber right edge, which is
     the direction that reads "right" on the drawing of the surface the probe is on.

     THE REFERENCE DIRECTION IS PER SURFACE, AND THIS APP NEEDED TWO MORE. On a window that
     faces forward it is patient-left ([1,0,0]) projected onto the skin, exactly as in POCUS
     and gastric. On a FLANK window that projection is useless: the skin there faces almost
     exactly sideways, so patient-left IS the surface normal, its tangential part falls to
     zero at the widest point of the flank, and the indicator flips 180° as the learner
     slides across the mid-axillary line — which is precisely where the right flank window's
     home sits. A flank needs a direction that lies along its skin, and the two flanks need
     MIRRORED ones:

       right flank → patient-ANTERIOR  [0, 1, 0]
       left  flank → patient-POSTERIOR [0,-1, 0]

     Yuriy's rule, 22 Sep 2026, and it is an ergonomic one. `rot` is measured about the beam,
     and the two flanks' beams point in opposite directions, so the same turn of the hand
     runs opposite ways round the body on the two sides. Starting the indicator anteriorly on
     the right and posteriorly on the left cancels that: from the flat start, the SAME
     quarter turn — counter-clockwise for a right-handed operator — carries the indicator to
     the head, and the transverse cut to the coronal one, in EVERY window. With anterior on
     both flanks (as this first shipped) the left flank needed the opposite turn.
     tools/test-motion.js test 4 asserts that the required turn has the same sign everywhere;
     if a window is added later, it is covered. If a reference degenerates, the base is rot 0.

     (The renal app uses FAST's three windows, so all of the above carries over as written;
     tools/test-motion.js test 4 re-asserts it against THIS app's windows.)

     WHAT THE FLAT PHONE SHOWS IN FAST (measured there; renal's words: tools/shot-body.js):
       · right flank  — a TRANSVERSE (axial) cut, indicator toward the patient's FRONT
       · left flank   — a TRANSVERSE (axial) cut, indicator toward the patient's BACK
       · suprapubic   — a TRANSVERSE cut, indicator to the patient's LEFT
     All three at rotFlat ≈ −90°, and all three a +90° turn from indicator-cranial. The views
     themselves sit at rot −5° (RUQ), −12° (LUQ) and 0° (pelvic sagittal), so that one turn
     lands on them; the pelvic TRANSVERSE view is a further half turn. Never snap to the
     window's rot 0 or to a clinical home: a flat phone must never show a view it is not
     physically holding (POCUS rejected that in the field), and on the flanks rot 0 is within
     a few degrees of the target. */
  function phoneRebase(snap) {
    var st = app.state, W = TTE.WINDOWS[app.win];
    var p0 = TTE.pose(app.win, { u: st.u, v: st.v, rot: 0, fan: 0, rock: 0, press: st.press || 0 });
    var rotFlat = 0;
    if (p0) {
      var flank = !!(W.side && W.side !== 'front');
      var X = flank ? [0, W.side === 'left' ? -1 : 1, 0] : [1, 0, 0], n = p0.n;
      var raw = V.sub(X, V.mul(n, V.dot(X, n)));          // the reference, projected onto the skin
      if (Math.hypot(raw[0], raw[1], raw[2]) > 0.15) {
        var T = V.norm(raw);
        rotFlat = Math.atan2(V.dot(V.cross(p0.i, T), n), V.dot(p0.i, T)) / V.DEG;
      }
    }
    phone.base = { rot: rotFlat, fan: 0, rock: 0 };
    if (snap !== false) app.set({ rot: rotFlat, fan: 0, rock: 0 }, true);
  }
  app.phoneRebase = phoneRebase;                            // exposed for the browser tests
  function phoneLinked() { return !!(phone.session && (phone.session.state === 'direct' || phone.session.state === 'relay')); }
  /* WHILE THE PHONE IS LINKED, THE MOUSE DOES NOT DRIVE THE PROBE (Yuriy, 28 Sep 2026: "they
     seem to compete with each other"). Every phone frame sets rot, fan and rock absolutely, so a
     drag on the tilt pad or the footprint was overwritten a few milliseconds later and the two
     inputs fought. The drawings ask this before starting a drag; window clicks still work,
     because switching window is not moving the probe (it re-zeroes the phone). The keyboard is
     left alone: a hand holding a phone is not on the arrow keys, and locking it would hide a
     shortcut a learner might reach for on purpose. */
  app.pointerLocked = function () { return !!app.locked || phoneLinked(); };
  function phoneDriveUI(linked) {
    document.body.classList.toggle('phone-drives', linked);
    var n = $('phoneDriveNote'); if (n) n.hidden = !linked;
    var n2 = $('phoneDriveNote2'); if (n2) n2.hidden = !linked;
  }
  function phoneSendWin() {
    if (!phone.session) return;
    phoneRebase();
    phone.session.send({ t: 'win', name: WIN_LABEL[app.win] || 'Right flank', press: !!TTE.WINDOWS[app.win].press });
  }
  function phoneStatusText(s, d) {
    var map = {
      connecting: 'Reaching a pairing server…', waiting: 'Waiting for the phone… enter the code there.',
      relay: 'Linked (via relay).', direct: 'Linked (direct).',
      failed: d || 'No pairing server reachable — check the internet connection.', closed: 'Stopped.'
    };
    $('phoneStatus').textContent = map[s] || s;
    var linked = s === 'direct' || s === 'relay';
    $('phonePairing').hidden = linked;
    $('phoneLinked').hidden = !linked;
    $('phoneKind').textContent = s === 'direct' ? ' · direct' : s === 'relay' ? ' · via relay' : '';
    $('btnPhone').classList.toggle('phone-on', linked);
    phoneDriveUI(linked);
  }
  function phoneStart() {
    if (phone.session && phone.session.state !== 'failed' && phone.session.state !== 'closed') return;
    var brokers;
    try { var m = location.search.match(/[?&]relay=([^&]+)/); if (m) brokers = [decodeURIComponent(m[1])]; } catch (e) { }
    phone.unseen = true;                                   // a fresh session snaps flat once, on first link
    var s = phone.session = TEE.Link.host({ brokers: brokers });
    $('phoneCode').textContent = s.code;
    var isHttp = /^https?:$/.test(location.protocol);
    $('phoneWhere').innerHTML = isHttp
      ? 'On the phone, scan the code or open <b>' + esc(location.host) + '/probe.html</b> and enter:'
      : 'This offline copy can still pair: on the phone, open the <b>online simulator</b>, add <b>/probe.html</b>, and enter:';
    var qc = $('phoneQR');
    if (isHttp && TEE.QR) {
      var url = new URL('probe.html#' + s.code, location.href).toString();
      TEE.QR.draw(qc, url, 4); qc.hidden = false;
    } else qc.hidden = true;
    s.onstatus = function (st, d) {
      phoneStatusText(st, d);
      // the flat snap goes out on the FIRST link only: the relay→direct upgrade a few
      // seconds later fires this status again, and re-sending 'win' then made the phone
      // silently re-zero at whatever attitude it had drifted to (POCUS v0.20 fix).
      if (st === 'relay' || st === 'direct') { if (phone.unseen) { phone.unseen = false; phoneSendWin(); } }
    };
    s.onmessage = function (m) {
      if (m.t === 'z') { phoneRebase(); return; }
      if (m.t !== 'p' || app.locked) return;
      if (!phone.base) phoneRebase();
      var st = app.state, o = {};
      if (m.m) {                                            // motion sensor present
        o.rot = wrap180(phone.base.rot + m.rot);
        o.fan = phone.base.fan + m.fan;
        o.rock = phone.base.rock + m.rock;
      }
      if (m.du) o.u = st.u + m.du;
      if (m.dv) o.v = st.v + m.dv;
      if (m.press != null && TTE.WINDOWS[app.win].press) o.press = m.press * TTE.WINDOWS[app.win].press[1];
      app.set(o, true);
    };
    phoneStatusText(s.state);
  }
  $('btnPhone').onclick = function () {
    openModal('phoneModal');
    if (!TEE.Link) return;
    if (phoneLinked()) phoneStatusText(phone.session.state);
    else phoneStart();
  };
  $('btnPhoneUnlink').onclick = function () {
    if (phone.session) { phone.session.close(); phone.session = null; }
    phoneStatusText('closed');
    $('phonePairing').hidden = false; $('phoneLinked').hidden = true;
    closeModals();
  };

  /* ================= hooks for the Acquire and Measure modes (js/modes.js) =================
     modes.js owns those two panels; everything it needs from this file comes through here, so it
     drives the probe, the case and the picture by the same paths a hand does. */
  app.hooks = {
    redraw: function () { drawScreen(); }, render: requestRender, animateTo: animateTo, goToView: goToView,
    geo: function () { return geo; }, last: function () { return last; },
    applyCase: function (c) { R.setCase(c); afterCase(); },
    afterCase: afterCase, updateNearest: updateNearest, settleSoon: function () { app.settleSoon(); },
    setFeedbackView: function (v) { setFb(v); }, setResult: function (t) { lastResult = t || ''; },
    caseLong: caseLong, windowButtons: windowButtons, cancelAnim: cancelAnim
  };

  /* ================= theme ================= */
  $('btnTheme').onclick = function () {
    var cur = document.documentElement.getAttribute('data-theme');
    var dark = cur ? cur === 'dark' : G.matchMedia('(prefers-color-scheme: dark)').matches;
    var next = dark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('renalsim.theme', next); } catch (e) { /* ignore */ }
  };

  /* ================= boot ================= */
  TEE.TorsoUI.keys(app);
  if (G.ResizeObserver) new ResizeObserver(function () { drawScreen(); }).observe($('screen'));
  else G.addEventListener('resize', function () { drawScreen(); });
  try { var conv = localStorage.getItem('renalsim.convention'); if (conv) TTE.setConvention(conv); } catch (e) { /* ignore */ }
  document.querySelectorAll('#convSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-conv') === TTE.convention()); });
  userChip();
  TTE.setPosition('supine');
  setLabels(true);
  renderCase();
  windowButtons();
  // start on the calibrated right kidney long-axis plane: the first view of the exam
  app.states.ruq = TTE.clampState('ruq', Views.canon('rk-long').state);
  app.imgDepth = Views.BY['rk-long'].scoreDepth;
  // warm the per-view health check in the background so the first "nearest view" is instant
  (function warm(i) {
    if (i >= Views.LIST.length) return;
    Views.health(Views.LIST[i].id);
    setTimeout(function () { warm(i + 1); }, 30);
  })(0);
  requestRender(true);
  app.settleSoon();                                // names the nearest view on the first frame
})(typeof window !== 'undefined' ? window : globalThis);
