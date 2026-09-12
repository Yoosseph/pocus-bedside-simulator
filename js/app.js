/* app.js — modes, rendering loop and UI wiring for the Gastric Ultrasound Simulator.
   © 2026 POCUS Bedside Simulator contributors
   Modes: Explore (free probe, case controls, nearest view), Acquire (obtain the two antral
   views and store them for scoring), Measure (acquire in RLD, freeze, caliper the antrum,
   grade the stomach, get the volume and the truth). */
(function (G) {
  'use strict';
  var TEE = G.TEE, Views = TEE.Views, TTE = TEE.TTE, Echo = TEE.Echo, Gs = TEE.Gastric, Profile = TEE.Profile, Feedback = TEE.Feedback, V = TEE.V;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function starStr(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
  var NAMES = TEE.Anatomy.NAMES;
  function sname(s) { return NAMES[s] || s; }
  var POS_LABEL = TEE.TorsoUI.POS_LABEL;
  var ACQ_ORDER = ['ant-sag-sup', 'ant-sag-rld'];
  var HEART = ['LV', 'RV', 'LA', 'RA', 'LVOT', 'AOROOT', 'RVOT'];

  /* ================= state ================= */
  var app = {
    win: 'epigastric', states: {}, mode: 'explore', imgDepth: 150, labels: true,
    interacting: 0, locked: false, anim: null, frozen: null
  };
  TTE.ORDER.forEach(function (w) { app.states[w] = TTE.clampState(w, TTE.WINDOWS[w].home); });
  Object.defineProperty(app, 'state', { get: function () { return app.states[app.win]; }, set: function (s) { app.states[app.win] = s; } });
  G.GastricApp = app;

  /* ================= rendering ================= */
  var echoCv = $('echo'), echoCtx = echoCv.getContext('2d');
  var off = document.createElement('canvas'), offCtx = off.getContext('2d');
  var last = { raster: null, pose: null }, rafId = 0, wantFine = false, settleTimer = 0;
  var scene = new TEE.Scene3D.Scene($('view3d'));
  var geo = null;                                   // screen placement of the current raster (for calipers and labels)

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
    if (app.frozen) { drawScreen(); return; }
    var pose = TTE.pose(app.win, app.state), D = app.imgDepth;
    if (!pose) { $('offTorso').hidden = false; return; }
    $('offTorso').hidden = true;
    // coarse while the hand is moving, fine once it settles; the block scan is the other
    // half of the cost, so it is coarsened too
    var r = fine ? Echo.raster(pose, D, Math.max(0.5, D / 280), { bins: 161, step: 1 })
      : Echo.raster(pose, D, D / 130, { bins: 91, step: 1.6 });
    paint(off, offCtx, r);
    last.raster = r; last.pose = pose;
    drawScreen();
    scene.set(pose, off, r);
    readouts(pose);
  }
  function fitCanvas(cv) {
    var dpr = G.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    return { w: w, h: h, dpr: dpr };
  }
  /* the wedge on the screen: apex-based raster mm → screen px is (ax + x·s, ay + y·s) */
  function placement(r, W, Hh) {
    var top = 22, bot = 28, R = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0;
    var wmm = 2 * (R + r.D) * Math.sin(half), hmm = R + r.D - yTop;
    var s = Math.min((W - 66) / wmm, (Hh - top - bot) / hmm);
    return { ax: W / 2, ay: top - yTop * s, s: s, R: R, half: half, yTop: yTop, D: r.D, top: top };
  }
  function drawSector(ctx, img, r, W, Hh) {
    var g = placement(r, W, Hh), ax = g.ax, ay = g.ay, s = g.s, halfW = r.W * r.px / 2;
    geo = g;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, ax - halfW * s, ay + g.yTop * s, r.W * r.px * s, r.H * r.px * s);
    // wedge outline + depth scale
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
    // indicator marker: the side of the screen the probe's indicator points to (abdominal
    // convention = left; cardiac flips it). Same amber as the dot in the 3D view.
    var side = TTE.convention() === 'cardiac' ? 1 : -1, an = g.half * 0.8, rr = g.R + g.D * 0.06;
    ctx.fillStyle = '#f2ae2e';
    ctx.beginPath(); ctx.arc(ax + side * (Math.sin(an) * rr * s + 8), ay + Math.cos(an) * rr * s + 4, 4.5, 0, Math.PI * 2); ctx.fill();
    if (app.labels) {
      var labs = Echo.labels(r, 0.8);
      ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      labs.forEach(function (l) {
        var x = ax + l.x * s, yy = ay + l.y * s;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(l.name, x, yy);
        ctx.fillStyle = l.sid === 'ANTRUM' ? '#ffd27a' : '#9fe3ff'; ctx.fillText(l.name, x, yy);
      });
    }
    if (app.frozen) drawCalipers(ctx, g);
  }
  function drawScreen() {
    var r = app.frozen ? app.frozen.raster : last.raster; if (!r) return;
    var img = app.frozen ? app.frozen.canvas : off;
    var c = fitCanvas(echoCv), ctx = echoCtx;
    if (c.w < 80 || c.h < 90) return;                       // not laid out yet
    ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
    ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, c.w, c.h);
    drawSector(ctx, img, r, c.w, c.h);
  }

  function deg(x) { return Math.round(x) + '°'; }
  function fmtRot(f) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? '↺ ' : '↻ ') + Math.abs(f).toFixed(0) + '°'; }
  function fmtTilt(f, pos, neg) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? pos : neg) + ' ' + Math.abs(f).toFixed(0) + '°'; }
  function readouts(pose) {
    var s = app.state, W = TTE.WINDOWS[app.win];
    $('roPos').textContent = Math.round(s.u - TEE.Body.P.X0) + ', ' + Math.round(s.v);
    $('roRot').textContent = fmtRot(s.rot);
    $('roFan').textContent = fmtTilt(s.fan, '+', '−');
    $('roRock').textContent = fmtTilt(s.rock, '▲ head', '▼ feet');
    $('roPress').textContent = Math.round(s.press || 0) + ' mm';
    $('scrPos').textContent = POS_LABEL[TTE.position()];
    $('scrImgDepth').textContent = (app.imgDepth / 10).toFixed(0) + ' cm';
    $('scrConv').textContent = TTE.convention() === 'cardiac' ? 'indicator right ▶' : '◀ indicator left';
    $('scrCase').textContent = caseLine();
    torso.update(pose);
  }
  function caseLine() {
    var c = Gs.getCase(), t = Gs.targets();
    if (app.mode === 'measure') return c.age + ' y · ' + c.weight + ' kg';
    var what = c.contents === 'empty' ? 'empty' : c.contents === 'solid' ? 'solid, ' + c.size : 'clear fluid ' + c.volume + ' mL';
    return what + ' · ' + c.age + ' y · ' + c.weight + ' kg';
  }

  /* ================= state changes ================= */
  var torso = new TEE.TorsoUI.TorsoUI($('torsoHost'), app);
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
  app.setPosition = function (p, silent) {
    if (app.locked) return;
    TTE.setPosition(p);
    positionButtons();
    if (!silent) changed();
  };
  app.togglePosition = function () { app.setPosition(TTE.position() === 'rld' ? 'supine' : 'rld'); };
  function positionButtons() {
    var cur = TTE.position();
    document.querySelectorAll('#posSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-pos') === cur); });
    $('posNote').textContent = cur === 'rld' ? 'contents pool in the antrum — the position the volume formula needs' : 'small volumes leave the antrum collapsed in this position';
  }
  app.setConvention = function (c) {
    TTE.setConvention(c);
    try { localStorage.setItem('gastricsim.convention', TTE.convention()); } catch (e) { /* ignore */ }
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
    $('freezeTag').hidden = true;
    requestRender(false);
    app.settleSoon();
  }
  function settled() {
    if (app.interacting || app.anim) return;
    requestRender(true);
    if (app.mode === 'explore') setTimeout(updateNearest, 0);
  }

  function cancelAnim() { if (app.anim) { cancelAnimationFrame(app.anim.raf); app.anim = null; $('sweepCaption').textContent = ''; } }
  /* animate the probe to a target state */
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
      else { app.anim = null; requestRender(true); if (app.mode === 'explore') updateNearest(); if (done) done(); }
    }
    a.raf = requestAnimationFrame(step);
  }
  /* go to a view's canonical state, rolling the patient first if needed */
  function goToView(id, ms, done) {
    var v = Views.BY[id], c = Views.canon(id); if (!c) return;
    if (v.position && TTE.position() !== v.position) app.setPosition(v.position, true);
    app.imgDepth = v.scoreDepth;
    animateTo(c.state, ms || 1500, done);
  }

  /* ================= position / orientation controls ================= */
  document.querySelectorAll('#posSeg button').forEach(function (b) { b.onclick = function () { app.setPosition(b.getAttribute('data-pos')); }; });
  document.querySelectorAll('#convSeg button').forEach(function (b) { b.onclick = function () { app.setConvention(b.getAttribute('data-conv')); }; });

  /* ================= bezel ================= */
  var DR = TTE.WINDOWS.epigastric.depthRange;
  $('btnDepthMinus').onclick = function () { if (app.frozen) return; app.imgDepth = Math.max(DR[0], app.imgDepth - 10); requestRender(true); };
  $('btnDepthPlus').onclick = function () { if (app.frozen) return; app.imgDepth = Math.min(DR[1], app.imgDepth + 10); requestRender(true); };
  $('btnLabels').onclick = function () { app.toggleLabels(); };
  $('btnResetProbe').onclick = function () { app.resetProbe(); };
  document.querySelectorAll('#camPresets button').forEach(function (b) { b.onclick = function () { scene.preset(b.getAttribute('data-p')); }; });

  /* ================= case controls (Explore) ================= */
  function renderCase() {
    var c = Gs.getCase(), t = Gs.targets();
    document.querySelectorAll('#contSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-c') === c.contents); });
    $('volRow').hidden = c.contents !== 'fluid';
    $('sizeRow').hidden = c.contents !== 'solid';
    document.querySelectorAll('#volRow button').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-v') === c.volume); });
    document.querySelectorAll('#sizeRow button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-s') === c.size); });
    $('ageVal').textContent = c.age;
    $('wtVal').textContent = c.weight;
    var line;
    if (t.contents === 'solid') line = 'Solid content: the formula does not apply — treat as full. Drawn at the area ' + t.solidML + ' mL of fluid would give.';
    else if (t.floor) line = 'Empty antrum: drawn at the collapsed floor of ' + Gs.K.FLOOR.toFixed(1) + ' cm². Grade 0.';
    else line = 'Design: ' + t.csaRLD.toFixed(1) + ' cm² in RLD' + (t.grade === 2 ? ', ' + t.csaSup.toFixed(1) + ' cm² supine' : ', collapsed supine') + ' · Grade ' + t.grade + ' · ' + (t.volume / c.weight).toFixed(1) + ' mL/kg';
    $('caseLine').textContent = line;
  }
  function setCase(partial) {
    Gs.setCase(partial);
    renderCase();
    if (app.frozen) unfreeze();
    changed();
  }
  document.querySelectorAll('#contSeg button').forEach(function (b) { b.onclick = function () { var c = b.getAttribute('data-c'); setCase({ contents: c, volume: c === 'fluid' ? Math.max(50, Gs.getCase().volume) : c === 'empty' ? 0 : Gs.getCase().volume }); }; });
  document.querySelectorAll('#volRow button').forEach(function (b) { b.onclick = function () { var v = +b.getAttribute('data-v'); setCase({ contents: v ? 'fluid' : 'empty', volume: v }); }; });
  document.querySelectorAll('#sizeRow button').forEach(function (b) { b.onclick = function () { setCase({ contents: 'solid', size: b.getAttribute('data-s') }); }; });
  $('ageMinus').onclick = function () { setCase({ age: Math.max(18, Gs.getCase().age - 5) }); };
  $('agePlus').onclick = function () { setCase({ age: Math.min(90, Gs.getCase().age + 5) }); };
  $('wtMinus').onclick = function () { setCase({ weight: Math.max(40, Gs.getCase().weight - 5) }); };
  $('wtPlus').onclick = function () { setCase({ weight: Math.min(150, Gs.getCase().weight + 5) }); };
  $('btnBubbles').onclick = function () { var on = !Gs.getCase().bubbles; setCase({ bubbles: on }); this.setAttribute('aria-pressed', on); };

  /* ================= modes ================= */
  function setMode(m) {
    cancelAnim();
    if (app.frozen) unfreeze();
    app.mode = m;
    $('stage').setAttribute('data-mode', m);
    document.querySelectorAll('.modes button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-mode') === m); });
    document.querySelectorAll('.mode-body').forEach(function (b) { b.hidden = b.getAttribute('data-for') !== m; });
    $('scrNearest').innerHTML = '';
    $('btnStore').hidden = m !== 'acquire';
    $('btnFreeze').hidden = m !== 'measure';
    if (m === 'explore') { setLabels(true); renderCase(); updateNearest(); }
    if (m === 'acquire') { setLabels(true); if (!acq.id) startAcquire(firstUnfinished()); else startAcquire(acq.id, true); }
    if (m === 'measure') { setLabels(false); if (!meas.case) newCase(); else showCase(); }
    requestRender(true);
  }
  document.querySelectorAll('.modes button').forEach(function (b) { b.onclick = function () { setMode(b.getAttribute('data-mode')); }; });
  function setLabels(on) { app.labels = on; $('btnLabels').setAttribute('aria-pressed', on); }

  /* ---------- explore ---------- */
  function heartArea(r) { if (!r) return 0; var ar = Echo.areas(r), a = 0; HEART.forEach(function (s) { a += ar[s] || 0; }); return a; }
  function updateNearest() {
    if (app.mode !== 'explore') return;
    var res = Views.nearest(app.win, app.state), v = res.view, name, teach, stars = '';
    if (v) { name = v.name; teach = v.teach; stars = starStr(res.quality); }
    else if (heartArea(last.raster) > 4) { name = 'Heart — too cranial'; teach = 'The beam has gone up under the costal margin and is cutting the heart through the liver. Rock it back toward the feet (◀ on the tilt pad) to return to the stomach.'; }
    else { name = 'No standard view'; teach = res.closest ? 'Closest: ' + res.closest.name + ' — keep adjusting.' : ''; }
    $('nearName').textContent = name;
    $('nearStars').textContent = stars;
    $('nearTeach').textContent = teach;
    $('scrNearest').innerHTML = v ? '<span class="nv">≈ ' + esc(v.short) + ' ' + stars + '</span>' : name === 'No standard view' ? '<span class="nv none">no standard view</span>' : '<span class="nv warn">' + esc(name) + '</span>';
    if (v) { Profile.update(function (d) { d.explored[v.id] = true; }); }
    setFb(v);
  }
  (function () {
    var sel = $('gotoSelect');
    Views.GROUPS.forEach(function (g) {
      g.ids.concat(g.adv).forEach(function (id) {
        var v = Views.BY[id]; if (!Views.shown(v)) return;
        var o = document.createElement('option'); o.value = id; o.textContent = v.name + (v.tier === 'advanced' ? ' ·' : ''); sel.appendChild(o);
      });
    });
  })();
  $('btnGoto').onclick = function () { goToView($('gotoSelect').value, 1500); };
  function canonState(id) { return Object.assign({}, Views.canon(id).state); }
  /* guided moves: chains of shown views, or a scripted probe motion */
  var SWEEPS = {
    rotate: { start: 'ant-sag-sup', chain: [['ant-trans', 4500, 'Rotating 90° · ']], intro: 'Starting at the sagittal antrum…' },
    roll: { start: 'ant-sag-sup', roll: 'ant-sag-rld', intro: 'Sagittal antrum, supine… now rolling the patient onto the right side.' },
    ivc: { start: 'ant-sag-sup', chain: [['ant-ivc', 3500, 'Sliding to the patient’s right · ']], intro: 'Starting at the aorta level…' },
    pylorus: { start: 'ant-sag-sup', chain: [['pyl-duod', 4500, 'Following the antrum to the right · ']], intro: 'Starting at the sagittal antrum…' },
    cranial: { start: 'ant-sag-sup', state: { rock: 55, press: 34, v: -84 }, ms: 4000, caption: 'Rocking toward the head · ', intro: 'Starting at the sagittal antrum, then aiming up under the costal margin…' }
  };
  function runSweep(key) {
    var sw = SWEEPS[key];
    caption(sw.intro);
    goToView(sw.start, 900, function () {
      if (sw.roll) {
        if (!Views.shown(Views.BY[sw.roll])) return;
        setTimeout(function () { app.setPosition('rld'); caption('Patient on the right side — the contents have pooled in the antrum.'); animateTo(canonState(sw.roll), 2500, null, liveCaption('Right lateral · ')); }, 700);
        return;
      }
      if (sw.state) { animateTo(Object.assign({}, app.state, sw.state), sw.ms, null, liveCaption(sw.caption)); return; }
      var steps = sw.chain.filter(function (s) { return Views.shown(Views.BY[s[0]]); });
      (function next(i) {
        if (i >= steps.length) return;
        var s = steps[i], v = Views.BY[s[0]];
        if (v.position && TTE.position() !== v.position) app.setPosition(v.position, true);
        animateTo(canonState(s[0]), s[1], function () { next(i + 1); }, liveCaption(s[2]));
      })(0);
    });
  }
  function caption(t) { $('sweepCaption').textContent = t; }
  function liveCaption(prefix) {
    var lastT = 0;
    return function (f) {
      var now = performance.now(); if (now - lastT < 250 && f < 1) return; lastT = now;
      var n = Views.nearest(app.win, app.state), h = !n.view && heartArea(last.raster) > 4;
      var nm = n.view ? n.view.name : h ? 'the heart — too cranial' : 'between standard views';
      caption(prefix + nm);
      $('scrNearest').innerHTML = n.view ? '<span class="nv">≈ ' + esc(n.view.short) + '</span>' : h ? '<span class="nv warn">Heart — too cranial</span>' : '<span class="nv none">…</span>';
      $('nearName').textContent = n.view ? n.view.name : h ? 'Heart — too cranial' : 'Between standard views';
      $('nearStars').textContent = n.view ? starStr(n.quality) : '';
      $('nearTeach').textContent = n.view ? n.view.teach : '';
    };
  }
  document.querySelectorAll('[data-sweep]').forEach(function (b) { b.onclick = function () { runSweep(b.getAttribute('data-sweep')); }; });

  /* ---------- acquire ---------- */
  var acq = { id: null, hints: 0 };
  function firstUnfinished() {
    var d = Profile.data();
    for (var i = 0; i < ACQ_ORDER.length; i++) { var a = d.acquire[ACQ_ORDER[i]]; if (!a || (a.best || 0) < 3) return ACQ_ORDER[i]; }
    return ACQ_ORDER[0];
  }
  function startAcquire(id, keepProbe) {
    var v = Views.BY[id]; acq.id = id; acq.hints = 0;
    Gs.setCase(Views.REF); renderCase();
    $('acqName').textContent = v.name;
    var a = Profile.data().acquire[id];
    $('acqMeta').textContent = (a && a.best ? 'Your best: ' + starStr(a.best) : 'Not yet obtained') + ' · patient ' + POS_LABEL[v.position].toLowerCase() + ' · case: clear fluid ' + Views.REF.volume + ' mL, ' + Views.REF.age + ' y';
    $('hintList').innerHTML = ''; $('btnHint').disabled = false; $('btnHint').textContent = 'Hint';
    $('acqResult').hidden = true;
    if (!keepProbe) app.resetProbe();
    app.imgDepth = v.scoreDepth;
    renderAcqList(); setFb(v); requestRender(true);
  }
  function describe(st) {
    var bits = ['footprint ' + Math.round(st.u - TEE.Body.P.X0) + ' mm from the midline, ' + Math.round(-st.v - 62) + ' mm below the xiphoid', 'rotated ' + Math.round(st.rot) + '°'];
    bits.push(Math.abs(st.fan) < 3 ? 'no fan' : 'fanned ' + Math.round(st.fan) + '°');
    bits.push(Math.abs(st.rock) < 3 ? 'no rock' : 'rocked ' + Math.round(st.rock) + '° toward the ' + (st.rock > 0 ? 'head' : 'feet'));
    bits.push('pressed ' + Math.round(st.press || 0) + ' mm');
    return bits.join(', ');
  }
  $('btnHint').onclick = function () {
    var v = Views.BY[acq.id], c = Views.canon(acq.id).state, li = document.createElement('li');
    acq.hints++;
    if (acq.hints === 1) li.textContent = v.how;
    else li.textContent = 'In this model: patient ' + POS_LABEL[v.position].toLowerCase() + ', ' + describe(c) + '.';
    $('hintList').appendChild(li);
    if (acq.hints >= 2) this.disabled = true; else this.textContent = 'More hint';
  };
  $('btnAcqNext').onclick = function () {
    var i = ACQ_ORDER.indexOf(acq.id), d = Profile.data();
    for (var k = 1; k <= ACQ_ORDER.length; k++) { var id = ACQ_ORDER[(i + k) % ACQ_ORDER.length], a = d.acquire[id]; if (!a || (a.best || 0) < 3) return startAcquire(id); }
    startAcquire(ACQ_ORDER[(i + 1) % ACQ_ORDER.length]);
  };
  $('btnAcqRestart').onclick = function () { app.resetProbe(); };
  $('btnStore').onclick = store;
  app.keyStore = function () { if (app.mode === 'acquire') store(); else if (app.mode === 'measure') toggleFreeze(); };
  function store() {
    if (app.mode !== 'acquire' || !acq.id) return;
    cancelAnim();
    var v = Views.BY[acq.id];
    var res = Views.score(acq.id, app.state, acq.hints > 0), m = res.match, s = res.structures, c = Views.canon(acq.id).state;
    $('freezeTag').hidden = false;
    Profile.update(function (d) {
      var a = d.acquire[acq.id] || (d.acquire[acq.id] = { best: 0, attempts: 0, passes: 0 });
      a.attempts++; if (res.pass) a.passes++; a.best = Math.max(a.best || 0, res.stars); a.last = new Date().toISOString();
    });
    var h = [], box = $('acqResult');
    box.className = 'result ' + (res.pass ? 'pass' : 'fail');
    if (res.pass) h.push('<h3>' + esc(v.name) + ' — obtained</h3><div class="stars">' + starStr(res.stars) + '</div>');
    else h.push('<h3>Not the ' + esc(v.short) + ' yet</h3>');
    var onGas = res.centreBlocked != null;
    h.push('<div class="metrics"><span>Plane off by <b>' + Math.round(m.plane) + '°</b></span><span>Antrum <b>' + (m.inSector ? m.anchor.toFixed(0) + ' mm' : 'off screen') + '</b> out of plane</span><span>Beam <b>' + Math.round(m.beam) + '°</b></span>' + (onGas || res.blockedWindow ? '<span>Shadowed <b>' + Math.round(s.blocked * 100) + '%</b></span>' : '') + '</div>');
    var tips = [];
    if (res.wrongPosition) tips.push('This view is obtained with the patient ' + POS_LABEL[res.needPosition].toLowerCase() + ' — you have the patient ' + POS_LABEL[res.position].toLowerCase() + '. Use the position switch.');
    if (res.mirrored) tips.push('This is the mirror image of the standard view — the probe is turned 180°. Rotate it half a turn so the indicator points to the head.');
    if (onGas) tips.push('The centre of the beam is blocked ' + Math.round(res.centreBlocked) + ' mm under the skin: the footprint is over bowel gas or bone. Slide to a clear spot (usually toward the head, under the liver), or press a little to displace the gas.');
    else if (res.blockedWindow) tips.push('Right plane, blocked window: the structures you are missing are there, behind gas shadow. Keep the angle and slide to a clearer spot.');
    if (s.missing.length && !onGas && !res.blockedWindow) tips.push('Missing: ' + s.missing.map(sname).join(', ') + '.');
    else if (s.missing.length && res.blockedWindow) tips.push('Hidden by shadow: ' + s.missing.map(sname).join(', ') + '.');
    if (s.unwanted.length) tips.push('Should not be in this view: ' + s.unwanted.map(sname).join(', ') + (s.unwanted.indexOf('GB') >= 0 ? ' — you are to the patient’s right, over the gallbladder, which is easily mistaken for the antrum.' : '.'));
    if (!res.pass && !res.mirrored) {
      if (m.plane > Views.TOL.pass.plane) tips.push('The imaging plane is tilted too far from the sagittal cut (limit ' + Views.TOL.pass.plane + '°). Rotate until the aorta runs the full width of the screen, then fan.');
      if (m.beam > Views.TOL.pass.beam) tips.push('The beam comes in from the wrong direction (' + Math.round(m.beam) + '° off). Slide the footprint and re-aim.');
      if (!m.inSector) tips.push('The antrum is not on the screen — rock toward it or move the footprint.');
      else if (m.anchor > Views.TOL.pass.anchor) tips.push('The antrum is ' + m.anchor.toFixed(0) + ' mm out of the plane (limit ' + Views.TOL.pass.anchor + ' mm). Fan slightly.');
    }
    if (res.pass && acq.hints && res.stars === 2) tips.push('Hints used, so the score is capped at ★★.');
    if (tips.length) h.push('<ul>' + tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>');
    var alt = Math.hypot(app.state.u - c.u, app.state.v - c.v) > 8 || Math.abs(wrap180(app.state.rot - c.rot)) > 15 || Math.abs(app.state.fan - c.fan) > 15 || Math.abs(app.state.rock - c.rock) > 15;
    h.push('<div class="small muted">Typical in this model: ' + esc(describe(c)) + '.<br>Yours: ' + esc(describe(app.state)) + (res.pass && alt ? ' — <b>alternative route ✓</b>' : '') + '</div>');
    h.push('<div class="row wrap"><button class="btn" id="btnShowStd">Show me the standard view</button>' + (res.pass ? '<button class="btn primary" id="btnResNext">Next view</button>' : '<button class="btn primary" id="btnResAgain">Keep adjusting</button>') + '</div>');
    box.innerHTML = h.join(''); box.hidden = false;
    lastResult = (res.pass ? 'pass ' + res.stars + '★' : 'fail') + ', plane ' + Math.round(m.plane) + '°, antrum ' + m.anchor.toFixed(0) + ' mm' + (s.blocked > 0.05 ? ', shadow ' + Math.round(s.blocked * 100) + '%' : '');
    $('btnShowStd').onclick = function () { setLabels(true); goToView(acq.id, 1500); };
    if ($('btnResNext')) $('btnResNext').onclick = $('btnAcqNext').onclick;
    if ($('btnResAgain')) $('btnResAgain').onclick = function () { box.hidden = true; };
    $('acqMeta').textContent = 'Your best: ' + starStr(Profile.data().acquire[acq.id].best) + ' · patient ' + POS_LABEL[v.position].toLowerCase();
    renderAcqList(); userChip();
  }
  var lastResult = '';
  function renderAcqList() {
    var d = Profile.data(), host = $('acqList'), h = [];
    ACQ_ORDER.forEach(function (id) {
      var v = Views.BY[id], a = d.acquire[id], b = a ? a.best || 0 : 0;
      h.push('<button data-id="' + id + '" class="' + (id === acq.id ? 'on' : '') + '"><span>' + esc(v.name) + '</span><span class="st' + (b ? '' : ' none') + '">' + starStr(b) + '</span></button>');
    });
    host.innerHTML = h.join('');
    host.querySelectorAll('button').forEach(function (b) { b.onclick = function () { startAcquire(b.getAttribute('data-id')); }; });
  }

  /* ---------- measure ---------- */
  var meas = { case: null, n: 0, grade: null, cal: null, drag: null, thumb: null };
  var seedM = Date.now() % 2147483647;
  function rnd() { seedM = (seedM * 16807) % 2147483647; return seedM / 2147483647; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function randomCase() {
    var r = rnd(), c = { age: 18 + Math.floor(rnd() * 68), weight: 50 + 5 * Math.floor(rnd() * 13), bubbles: rnd() < 0.35 };
    if (r < 0.2) { c.contents = 'empty'; c.volume = 0; }
    else if (r < 0.35) { c.contents = 'solid'; c.size = pick(['small', 'moderate', 'large']); c.volume = 0; }
    else { c.contents = 'fluid'; c.volume = pick([30, 50, 80, 100, 120, 150, 200, 250, 300, 400]); }
    return c;
  }
  function newCase() {
    meas.case = randomCase(); meas.n++;
    Gs.setCase(meas.case);
    showCase();
    app.resetProbe();
  }
  function showCase() {
    var c = meas.case;
    $('measCase').textContent = 'Case ' + meas.n + ': adult, ' + c.age + ' years, ' + c.weight + ' kg. Fasting status unknown.';
    $('measTask').hidden = false; $('measResult').hidden = true; $('measCal').hidden = true;
    $('measStep').textContent = 'Roll the patient onto the right side, obtain the sagittal antral view, then freeze.';
    meas.grade = null;
    if (app.frozen) unfreeze();
    setFb(Views.BY['ant-sag-rld']);
  }
  $('btnFreeze').onclick = toggleFreeze;
  app.keyFreeze = function () { if (app.mode === 'measure') toggleFreeze(); };
  function toggleFreeze() { if (app.frozen) unfreeze(); else freeze(); }
  function freeze() {
    if (app.mode !== 'measure' || !last.raster) return;
    cancelAnim();
    var pose = TTE.pose(app.win, app.state), D = app.imgDepth;
    var r = Echo.raster(pose, D, Math.max(0.5, D / 280), { bins: 161, step: 1 });
    var cv = document.createElement('canvas'); paint(cv, cv.getContext('2d'), r);
    app.frozen = { raster: r, canvas: cv, pose: pose, position: TTE.position(), state: Object.assign({}, app.state), depth: D };
    app.locked = true;
    $('freezeTag').hidden = false; $('freezeTag').textContent = 'FROZEN';
    $('btnFreeze').textContent = 'Unfreeze';
    // calipers start around the antrum if it is on screen, else in the middle of the image
    var labs = Echo.labels(r, 0.5), ant = null;
    labs.forEach(function (l) { if (l.sid === 'ANTRUM') ant = l; });
    var cx = ant ? ant.x : 0, cy = ant ? ant.y : r.R + D * 0.35;
    meas.cal = { a: [[cx, cy - 12], [cx, cy + 12]], b: [[cx - 16, cy + 3], [cx + 16, cy + 3]] };
    $('measCal').hidden = false; $('measStep').textContent = 'Drag the caliper ends to the OUTER edge of the antral wall (serosa to serosa): one across, one front to back. Then grade the stomach and submit.';
    document.querySelectorAll('#gradeSeg button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    meas.grade = null;
    thumbOther();
    updateCalReadout();
    drawScreen();
  }
  function unfreeze() {
    app.frozen = null; app.locked = false; meas.cal = null;
    $('freezeTag').hidden = true; $('freezeTag').textContent = 'STORED';
    $('btnFreeze').textContent = 'Freeze & measure';
    $('measCal').hidden = true;
    if (app.mode === 'measure') $('measStep').textContent = 'Roll the patient onto the right side, obtain the sagittal antral view, then freeze.';
    requestRender(true);
  }
  /* the same plane in the other position, as a thumbnail: the learner needs both to grade */
  function thumbOther() {
    var f = app.frozen, other = f.position === 'rld' ? 'supine' : 'rld', cv = $('thumbOther'), ctx = cv.getContext('2d');
    TTE.setPosition(other);
    var pose = TTE.pose(app.win, f.state), r = Echo.raster(pose, f.depth, f.depth / 150, { bins: 121, step: 1.4 });
    TTE.setPosition(f.position);
    var tmp = document.createElement('canvas'); paint(tmp, tmp.getContext('2d'), r);
    var W = cv.clientWidth || 300, Hh = Math.round(W * 0.72), dpr = G.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, Hh);
    var g = placement(r, W, Hh), halfW = r.W * r.px / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tmp, g.ax - halfW * g.s, g.ay + g.yTop * g.s, r.W * r.px * g.s, r.H * r.px * g.s);
    ctx.fillStyle = '#ffd27a'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('Same plane, patient ' + POS_LABEL[other].toLowerCase(), 8, 6);
    $('thumbCap').textContent = 'Frozen image: patient ' + POS_LABEL[f.position].toLowerCase() + '. Below: the same plane with the patient ' + POS_LABEL[other].toLowerCase() + ', to grade the stomach.';
  }
  function calLengths() {
    var c = meas.cal; if (!c) return null;
    var la = Math.hypot(c.a[0][0] - c.a[1][0], c.a[0][1] - c.a[1][1]), lb = Math.hypot(c.b[0][0] - c.b[1][0], c.b[0][1] - c.b[1][1]);
    return { a: la, b: lb, csa: Math.PI * la * lb / 400 };
  }
  function updateCalReadout() {
    var L = calLengths(); if (!L) return;
    $('calA').textContent = L.a.toFixed(1) + ' mm'; $('calB').textContent = L.b.toFixed(1) + ' mm'; $('calCSA').textContent = L.csa.toFixed(2) + ' cm²';
    var c = meas.case, vol = Gs.volumeFromCSA(L.csa, c.age);
    $('calVol').textContent = (vol < 0 ? '< 0' : Math.round(vol)) + ' mL · ' + (vol / c.weight).toFixed(1) + ' mL/kg';
  }
  function drawCalipers(ctx, g) {
    var c = meas.cal; if (!c) return;
    function S(p) { return [g.ax + p[0] * g.s, g.ay + p[1] * g.s]; }
    [['a', '#ffd27a'], ['b', '#7ee2ff']].forEach(function (k) {
      var p0 = S(c[k[0]][0]), p1 = S(c[k[0]][1]);
      ctx.strokeStyle = k[1]; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); ctx.setLineDash([]);
      [p0, p1].forEach(function (p) { ctx.fillStyle = k[1]; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p[0] - 4, p[1]); ctx.lineTo(p[0] + 4, p[1]); ctx.moveTo(p[0], p[1] - 4); ctx.lineTo(p[0], p[1] + 4); ctx.stroke(); });
      var L = calLengths(), e = p1[1] >= p0[1] ? p1 : p0, txt = (L ? L[k[0]].toFixed(1) : '') + ' mm';
      var tx = k[0] === 'a' ? e[0] + 10 : e[0] + 10, ty = k[0] === 'a' ? e[1] + 12 : e[1] - 12;   // caliper 1 below its lower end, caliper 2 above its end
      ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)';
      ctx.strokeText(txt, tx, ty); ctx.fillStyle = k[1]; ctx.fillText(txt, tx, ty);
    });
  }
  /* caliper handles: pointer events on the screen canvas */
  (function () {
    var cv = echoCv;
    function toMM(e) { var b = cv.getBoundingClientRect(); return [((e.clientX - b.left) - geo.ax) / geo.s, ((e.clientY - b.top) - geo.ay) / geo.s]; }
    cv.addEventListener('pointerdown', function (e) {
      if (!app.frozen || !meas.cal || !geo) return;
      var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = null, bd = 14;
      ['a', 'b'].forEach(function (k) { meas.cal[k].forEach(function (p, i) { var d = Math.hypot(geo.ax + p[0] * geo.s - x, geo.ay + p[1] * geo.s - y); if (d < bd) { bd = d; best = [k, i]; } }); });
      if (!best) return;
      meas.drag = best; cv.setPointerCapture(e.pointerId); e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!meas.drag) return;
      meas.cal[meas.drag[0]][meas.drag[1]] = toMM(e);
      updateCalReadout(); drawScreen();
    });
    function end() { meas.drag = null; }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  })();
  document.querySelectorAll('#gradeSeg button').forEach(function (b) { b.onclick = function () { meas.grade = +b.getAttribute('data-g'); document.querySelectorAll('#gradeSeg button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }; });
  $('btnMeasSubmit').onclick = function () {
    if (!app.frozen || !meas.cal) return;
    if (meas.grade == null) { $('measStep').textContent = 'Choose a grade (0, 1 or 2) first — the thumbnail shows the other position.'; return; }
    var f = app.frozen, c = meas.case, t = Gs.targets(), L = calLengths();
    // the truth for THIS image: the antrum's outer area in the frozen plane, blocking off
    var rTrue = Echo.raster(f.pose, f.depth, 0.5, { noBlock: true }), arTrue = Echo.areas(rTrue), trueCSA = arTrue.ANTRUM || 0;
    var sc = Views.score('ant-sag-rld', f.state, false), m = sc.match;
    var inRLD = f.position === 'rld';
    var err = trueCSA > 0 ? (L.csa - trueCSA) / trueCSA : 1;
    var csaOK = Math.abs(err) <= 0.15, gradeOK = meas.grade === t.grade, pass = inRLD && csaOK && gradeOK;
    var vol = Gs.volumeFromCSA(L.csa, c.age), mlkg = vol / c.weight;
    var h = [], box = $('measResult');
    box.className = 'result ' + (pass ? 'pass' : 'fail');
    h.push('<h3>' + (pass ? 'Measured — correct' : 'Not yet') + '</h3>');
    h.push('<div class="metrics"><span>Your area <b>' + L.csa.toFixed(1) + ' cm²</b></span><span>True area <b>' + trueCSA.toFixed(1) + ' cm²</b></span><span>Error <b>' + (err >= 0 ? '+' : '') + Math.round(err * 100) + '%</b></span><span>Grade <b>' + meas.grade + '</b> / true <b>' + t.grade + '</b></span></div>');
    var tips = [];
    if (!inRLD) tips.push('You measured with the patient supine. The formula is validated only in right lateral decubitus, where the contents pool in the antrum — roll the patient and measure again.');
    else {
      tips.push('Your area gives ' + (vol < 0 ? 'a negative volume' : Math.round(vol) + ' mL') + ' = ' + mlkg.toFixed(1) + ' mL/kg — ' + (mlkg > Gs.K.RISK ? 'above' : 'at or below') + ' the ' + Gs.K.RISK + ' mL/kg line.');
      if (t.contents === 'solid') tips.push('Truth: SOLID content (bright, with an air layer shadowing the posterior wall). The volume formula does not apply — report a full stomach.');
      else if (t.floor) tips.push('Truth: EMPTY — a collapsed antrum with apposed walls (the bull’s eye). The formula is not reliable at this size; report it as empty. Grade 0.');
      else tips.push('Truth: ' + t.volume + ' mL of clear fluid = ' + (t.volume / c.weight).toFixed(1) + ' mL/kg, area ' + t.csaRLD.toFixed(1) + ' cm² in the standard plane; Grade ' + t.grade + '.');
      if (!csaOK) tips.push(Math.abs(err) > 0.15 && err < 0 ? 'Your calipers are inside the wall: measure serosa to serosa, the OUTER bright line.' : 'Your calipers overshoot the wall: measure the outer edge of the serosa, not beyond it.');
      if (!gradeOK) tips.push(t.grade === 0 ? 'Grade 0: no fluid in either position.' : t.grade === 1 ? 'Grade 1: fluid only in the right lateral position — the supine antrum was collapsed.' : 'Grade 2: fluid in both positions (the supine antrum shows more than a trace).');
      if (m && m.plane > 12) tips.push('Your plane was ' + Math.round(m.plane) + '° off the sagittal cut, so the antrum was cut obliquely (larger than its true cross-section). The standard plane gives ' + t.csaRLD.toFixed(1) + ' cm².');
    }
    h.push('<ul>' + tips.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
    h.push('<div class="row wrap"><button class="btn" id="btnMeasStd">Show the standard plane</button><button class="btn primary" id="btnMeasNext">Next case</button></div>');
    box.innerHTML = h.join(''); box.hidden = false;
    Profile.update(function (d) { var mm = d.measure; mm.n++; if (pass) mm.passed++; if (inRLD && (mm.best == null || Math.abs(err) < mm.best)) mm.best = Math.abs(err); mm.last = new Date().toISOString(); });
    lastResult = (pass ? 'pass' : 'fail') + ', area ' + L.csa.toFixed(1) + ' vs ' + trueCSA.toFixed(1) + ' cm², grade ' + meas.grade + '/' + t.grade;
    $('btnMeasStd').onclick = function () { unfreeze(); setLabels(true); goToView('ant-sag-rld', 1500); };
    $('btnMeasNext').onclick = function () { newCase(); requestRender(true); };
    userChip();
  };
  $('btnMeasNew').onclick = function () { newCase(); requestRender(true); };

  /* ================= feedback ================= */
  var fbTarget = null;
  function setFb(v) { fbTarget = v; $('fbView').textContent = v ? v.short : 'this image'; }
  $('btnFb').onclick = function () {
    var f = $('fbForm'), open = f.hidden; f.hidden = !open; this.setAttribute('aria-expanded', open);
    if (open) { $('fbStatus').hidden = true; $('btnFbCopy').hidden = true; $('fbText').focus(); }
  };
  function fbPayload() {
    var s = app.state;
    return { viewId: fbTarget ? fbTarget.id : 'free-explore', viewName: fbTarget ? fbTarget.name : 'Free explore', mode: app.mode,
      probeState: TTE.position() + ', ' + describe(s) + ', image depth ' + app.imgDepth + ' mm, ' + TTE.convention() + ' orientation, case ' + caseLine(),
      result: app.mode === 'explore' ? '' : lastResult, profile: Profile.isGuest() ? 'guest' : 'signed-in', comment: $('fbText').value.trim() };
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
    Feedback.copy(Feedback.asText(fbPayload())).then(function () { $('fbStatus').textContent = 'Copied to the clipboard with the view reference.'; }, function () { $('fbStatus').textContent = 'Copy failed — select the text and copy it manually.'; });
  };

  /* ================= user / progress ================= */
  function userChip() {
    var b = $('btnUser'), s = Profile.summary(Views.BASIC), d = Profile.data();
    $('userLabel').textContent = Profile.isGuest() ? 'Guest · sign in' : Profile.id();
    b.classList.toggle('signed', !Profile.isGuest());
    b.title = 'Acquired ' + s.passed + '/' + Views.BASIC.length + ' views · ' + s.stars + ' stars · measured ' + d.measure.passed + '/' + d.measure.n;
  }
  function openModal(id) { var m = $(id); m.hidden = false; var f = m.querySelector('input, button'); if (f) f.focus(); }
  function closeModals() { document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; }); }
  document.querySelectorAll('.modal').forEach(function (m) {
    m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) closeModals(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModals(); });
  $('btnHelp').onclick = function () { renderHelpViews(); openModal('helpModal'); };
  $('btnUser').onclick = function () { renderUser(); openModal('userModal'); };
  function renderHelpViews() {
    var host = $('helpViews'), h = [];
    Views.GROUPS.forEach(function (g) {
      h.push('<div><b>Acquire:</b> ' + g.ids.map(function (id) { return esc(Views.BY[id].name); }).join('; '));
      var adv = g.adv.filter(function (id) { return Views.shown(Views.BY[id]); }).map(function (id) { return esc(Views.BY[id].name); });
      if (adv.length) h.push(' <span class="muted">· recognised in Explore: ' + adv.join('; ') + '</span>');
      h.push('</div>');
    });
    var hidden = Views.ADVANCED.filter(function (v) { return !Views.shown(v); }).map(function (v) { return esc(v.short); });
    if (hidden.length) h.push('<p class="small muted">Not yet in this version (reference images still being built): ' + hidden.join(', ') + '.</p>');
    host.innerHTML = h.join('');
  }
  function renderUser() {
    $('eraseConfirm').hidden = true; $('signinMsg').textContent = Profile.isGuest() ? 'You are working as a guest.' : 'Signed in as ' + Profile.id() + '.';
    var list = Profile.list(), h = '';
    if (list.length) h = '<span class="small muted">Profiles on this device:</span> ' + list.map(function (p) { return '<button data-p="' + esc(p) + '" class="' + (p === Profile.id() ? 'on' : '') + '">' + esc(p) + '</button>'; }).join('');
    $('profileList').innerHTML = h;
    $('profileList').querySelectorAll('button').forEach(function (b) { b.onclick = function () { Profile.signIn(b.getAttribute('data-p')); afterUserChange(); }; });
    var d = Profile.data(), rows = Views.BASIC.map(function (v) {
      var a = d.acquire[v.id];
      return '<tr><td>' + esc(v.name) + '</td><td class="st">' + starStr(a ? a.best || 0 : 0) + '</td><td>' + (a ? a.passes + '/' + a.attempts : '—') + '</td><td>' + (d.explored[v.id] ? '✓' : '') + '</td></tr>';
    }).join('');
    rows += '<tr><td>Measure cases</td><td class="st">' + (d.measure.best != null ? 'best ±' + Math.round(d.measure.best * 100) + '%' : '') + '</td><td>' + (d.measure.n ? d.measure.passed + '/' + d.measure.n : '—') + '</td><td></td></tr>';
    $('progressTable').innerHTML = '<table><thead><tr><th>Task</th><th>Best</th><th>Passes</th><th>Explored</th></tr></thead><tbody>' + rows + '</tbody></table>';
    $('btnErase').disabled = false;
  }
  function afterUserChange() { renderUser(); userChip(); if (app.mode === 'acquire') startAcquire(acq.id || firstUnfinished(), true); }
  $('signinForm').onsubmit = function (e) {
    e.preventDefault();
    var v = $('emailInput').value;
    if (!Profile.valid(v)) { $('signinMsg').textContent = 'That does not look like an email address.'; return; }
    Profile.signIn(v); $('emailInput').value = ''; afterUserChange();
  };
  $('btnSignOut').onclick = function () { Profile.signOut(); afterUserChange(); };
  $('btnExport').onclick = function () {
    var blob = new Blob([Profile.exportJSON()], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'gastric-simulator-progress-' + Profile.id().replace(/[^a-z0-9]+/gi, '_') + '.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  $('btnErase').onclick = function () { $('eraseWho').textContent = Profile.isGuest() ? 'the guest profile' : Profile.id(); $('eraseConfirm').hidden = false; };
  $('btnEraseNo').onclick = function () { $('eraseConfirm').hidden = true; };
  $('btnEraseYes').onclick = function () { Profile.erase(); acq.id = null; afterUserChange(); };

  /* ================= theme ================= */
  $('btnTheme').onclick = function () {
    var cur = document.documentElement.getAttribute('data-theme');
    var dark = cur ? cur === 'dark' : G.matchMedia('(prefers-color-scheme: dark)').matches;
    var next = dark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('gastricsim.theme', next); } catch (e) { /* ignore */ }
    scene.draw();
  };

  /* ================= boot ================= */
  TEE.TorsoUI.keys(app);
  if (G.ResizeObserver) {
    new ResizeObserver(function () { drawScreen(); scene.draw(); }).observe($('screen'));
    new ResizeObserver(function () { scene.draw(); }).observe($('view3d'));
  } else G.addEventListener('resize', function () { drawScreen(); scene.draw(); });
  try { var conv = localStorage.getItem('gastricsim.convention'); if (conv) TTE.setConvention(conv); } catch (e) { /* ignore */ }
  document.querySelectorAll('#convSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-conv') === TTE.convention()); });
  userChip();
  Gs.setCase({ contents: 'fluid', volume: 100, age: 40, weight: 70, bubbles: false });
  TTE.setPosition('supine'); positionButtons();
  // warm the per-view health check in the background so the first "nearest view" is instant
  (function warm(i) {
    if (i >= Views.LIST.length) return;
    Views.health(Views.LIST[i].id);
    setTimeout(function () { warm(i + 1); }, 30);
  })(0);
  app.states.epigastric = TTE.clampState('epigastric', Views.canon('ant-sag-sup').state);
  setMode('explore');
})(typeof window !== 'undefined' ? window : globalThis);
