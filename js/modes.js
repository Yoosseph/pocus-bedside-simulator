/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* modes.js — the Acquire and Measure panels (the interface half of SPEC §5–§6; the words and
   the arithmetic are js/coach.js, the score is views.js).

   EXPLORE is the free probe on any case (app.js). ACQUIRE gives the learner one of the six
   standard views to find, on the view's own normal case, and scores it when asked: the learner's
   physical plane against the calibrated plane, shadowed pixels never counting. MEASURE hides the
   case, asks for a kidney length or a bladder volume, and compares two calipers (or three
   diameters and a shape factor) with the truth the model holds.

   NOTHING HERE TOUCHES THE MODEL EXCEPT THROUGH THE CASE API AND THE SCORE. The probe is driven
   by RenalApp (the same path the keyboard and the phone use); the case through app.hooks.applyCase
   (Renal.setCase). Calipers live in the frozen picture's own millimetres — the image plane at
   true scale — so a measurement never depends on the picture's resolution, the window size or
   the detail setting (app.frozen carries the pose and depth it was made at).

   Leaving Acquire or Measure puts the learner's own Explore case back.                        */
(function (G) {
  'use strict';
  if (!G.document) return;                     // browser page only — skipped headless
  var TEE = G.TEE, app = G.RenalApp, Views = TEE.Views, TTE = TEE.TTE, R = TEE.Renal, C = TEE.Coach, Profile = TEE.Profile, H = app.hooks;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function starStr(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
  function rnd(x, d) { var m = Math.pow(10, d || 0); return Math.round(x * m) / m; }
  var echoCv = $('echo');

  var saved = null;                            // the learner's Explore case, put back on the way out
  var MODES = ['explore', 'acquire', 'measure'];

  /* ================= mode switching ================= */
  function setMode(m) {
    if (MODES.indexOf(m) < 0 || m === app.mode) return;
    if (app.frozen) app.unfreeze();
    if (app.anim) H.cancelAnim();
    var from = app.mode;
    if (from === 'explore') saved = R.getCase();
    if (from === 'measure') { app.hideCase = false; cal.active = null; echoCv.style.cursor = ''; echoCv.style.touchAction = ''; }
    app.mode = m;
    if (m === 'explore') { if (saved) { H.applyCase(saved); saved = null; } H.setFeedbackView(null); H.setResult(''); }
    MODES.forEach(function (k) {
      var b = $(k + 'Body'); if (b) b.hidden = k !== m;
      document.body.classList.toggle('mode-' + k, k === m);
    });
    document.querySelectorAll('#modeTabs button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-mode') === m); });
    if (m === 'acquire') startTarget(acq.id || nextTargetId());
    if (m === 'measure') newMeasureCase();
    if (m === 'explore') { H.updateNearest(); H.redraw(); }
  }
  app.setMode = setMode;
  document.querySelectorAll('#modeTabs button').forEach(function (b) { b.onclick = function () { setMode(b.getAttribute('data-mode')); }; });

  /* ================= ACQUIRE ================= */
  var acq = { id: null, hints: 0, shown: false, last: null };
  function acqRecord(id) { var d = Profile.data(); return d.acquire[id] || { best: 0, tries: 0, passes: 0 }; }
  function nextTargetId(after) {
    var ids = Views.PLANES, i = after ? ids.indexOf(after) : -1, k;
    for (k = 1; k <= ids.length; k++) {                       // the next one not yet passed, else the next in order
      var id = ids[(i + k) % ids.length]; if (!after || true) { if (!acqRecord(id).best) return id; }
    }
    return ids[(i + 1) % ids.length];
  }
  function renderList() {
    var box = $('acqList'); box.innerHTML = '';
    Views.PLANES.forEach(function (id) {
      var v = Views.BY[id], a = acqRecord(id), b = document.createElement('button');
      b.type = 'button'; b.className = 'tgt' + (id === acq.id ? ' on' : ''); b.setAttribute('data-target', id); b.setAttribute('aria-pressed', id === acq.id);
      b.innerHTML = '<span class="tn">' + esc(v.short) + '</span><span class="ts" title="' + (a.tries ? a.tries + ' tries, best ' + a.best + ' stars' : 'not tried') + '">' + (a.best ? starStr(a.best) : a.tries ? '☆☆☆' : '') + '</span>';
      b.onclick = function () { startTarget(id); };
      box.appendChild(b);
    });
  }
  function startTarget(id) {
    var v = Views.BY[id]; if (!v) return;
    acq.id = id; acq.hints = 0; acq.shown = false; acq.last = null;
    if (app.frozen) app.unfreeze();
    if (app.anim) H.cancelAnim();
    H.applyCase(v.ref);                                       // each view is practised on its own normal case (SPEC §6)
    app.setWindow(v.window, TTE.WINDOWS[v.window].home);
    $('acqName').textContent = v.name;
    $('acqReq').innerHTML = '<b>What counts:</b> ' + esc(C.requirements(v)) + ', all clear of rib and gas shadow.';
    $('acqHint').hidden = true; $('acqHint').textContent = '';
    $('acqResult').hidden = true; $('acqResult').innerHTML = '';
    $('btnAcqHint').textContent = 'Hint';
    H.setFeedbackView(v); H.setResult('');
    renderList();
  }
  function showLines(box, headline, lines, cls) {
    box.hidden = false; box.className = 'result-box ' + (cls || '');
    box.innerHTML = '<div class="rh">' + esc(headline) + '</div>' + lines.map(function (l) { return '<p class="rl ' + l.k + '">' + esc(l.t) + '</p>'; }).join('');
  }
  function acqCheck() {
    if (app.mode !== 'acquire' || !acq.id) return;
    var v = Views.BY[acq.id], st = Object.assign({}, app.state), hinted = acq.hints > 0;
    if (acq.shown) {
      showLines($('acqResult'), 'You were shown this view', [{ k: 'warn', t: 'A view you were shown does not count. Press the view\'s name above to start it again from the window\'s home position and find it yourself.' }], 'warn');
      return;
    }
    var sc = Views.score(acq.id, st, hinted), res = C.acquire(v, sc, hinted);
    acq.last = { pass: res.pass, stars: res.stars };
    Profile.update(function (d) {
      var a = d.acquire[acq.id] || (d.acquire[acq.id] = { best: 0, tries: 0, passes: 0 });
      a.tries++; a.last = res.stars; if (res.pass) { a.passes++; a.best = Math.max(a.best || 0, res.stars); }
    });
    showLines($('acqResult'), res.headline, res.lines.filter(function (l) { return l.k !== 'hint' || !hinted; }).map(function (l) { return l.k === 'hint' ? { k: 'ok', t: l.t } : l; }), res.pass ? 'pass' : 'fail');
    H.setResult((res.pass ? 'pass ' + res.stars + ' stars' : 'not yet') + ' — ' + res.headline + (hinted ? ' (hint used)' : ''));
    renderList();
    if (res.pass) $('btnAcqNext').classList.add('primary'); else $('btnAcqNext').classList.remove('primary');
  }
  function acqHint() {
    if (app.mode !== 'acquire') return;
    var v = Views.BY[acq.id]; acq.hints++;
    var t = C.hintHow(v);
    if (acq.hints > 1) t += ' ' + C.hintMove(v, app.state);
    $('acqHint').hidden = false; $('acqHint').textContent = t;
    $('btnAcqHint').textContent = acq.hints > 1 ? 'Update the hint' : 'More specific hint';
    $('acqResult').hidden = true;
  }
  function acqShow() {
    if (app.mode !== 'acquire') return;
    acq.shown = true; var v = Views.BY[acq.id];
    $('acqHint').hidden = false; $('acqHint').textContent = 'This is the standard view. A view you are shown does not count toward your score — press its name above to try it yourself.';
    $('acqResult').hidden = true;
    H.goToView(acq.id, 1600);
  }
  $('btnAcqCheck').onclick = acqCheck;
  $('btnAcqHint').onclick = acqHint;
  $('btnAcqShow').onclick = acqShow;
  $('btnAcqNext').onclick = function () { $('btnAcqNext').classList.remove('primary'); startTarget(nextTargetId(acq.id)); };
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || app.mode !== 'acquire') return;
    var tag = e.target && e.target.tagName;
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'A') return;
    e.preventDefault(); acqCheck();
  });

  /* ================= MEASURE ================= */
  var msr = { kind: 'kidney', side: 'right', shape: null, sub: {}, lr: {}, own: false };
  var cal = { active: null, slots: {}, hover: null, drag: null };
  var SLOTS = {
    kR: { label: 'Right kidney, pole to pole', view: 'rk-long', where: 'long-axis view of the right kidney', verb: 'poles' },
    kL: { label: 'Left kidney, pole to pole', view: 'lk-long', where: 'long-axis view of the left kidney', verb: 'poles' },
    lat: { label: 'Width, side to side', view: 'bl-trans', where: 'transverse bladder view', verb: 'walls' },
    ap: { label: 'Depth, front to back', view: 'bl-trans', where: 'transverse bladder view', verb: 'walls' },
    cc: { label: 'Length, head to foot', view: 'bl-sag', where: 'sagittal bladder view', verb: 'ends' }
  };
  var SLOT_ORDER = ['kR', 'kL', 'lat', 'ap', 'cc'];

  function resetMeasure() {
    cal.slots = {}; cal.active = null; cal.hover = null; msr.sub = {}; msr.lr = {};
    msr.shape = null; renderShape();
    $('msrResult').hidden = true; $('msrLR').hidden = true;
    H.setFeedbackView(null); H.setResult('');
    renderMeasure();
    H.updateNearest();
  }
  function newMeasureCase() { H.applyCase(C.randomCase()); app.hideCase = true; msr.own = false; resetMeasure(); caseNote(); }
  /* the case the learner built in Explore: the truth is then on the screen (they chose it), which is
     the point — measure a case you know, and see how far a measurement is from what you built */
  function ownCase() { if (!saved) return; H.applyCase(saved); app.hideCase = false; msr.own = true; resetMeasure(); caseNote(); H.redraw(); }
  function caseNote() {
    $('msrCaseNote').textContent = msr.own ? 'You are measuring the case you built in Explore, so its summary is on the screen.' : 'The case is hidden.';
    $('btnMsrOwn').setAttribute('aria-pressed', !!msr.own);
  }
  function setKind(k) {
    msr.kind = k; cal.active = null;
    $('msrKidney').hidden = k !== 'kidney'; $('msrBladder').hidden = k !== 'bladder';
    document.querySelectorAll('#msrKind button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mk') === k); });
    $('msrResult').hidden = true;
    if (!app.frozen) app.setWindow(k === 'bladder' ? 'pelvis' : (msr.side === 'right' ? 'ruq' : 'luq'));
    renderMeasure();
  }
  function setSide(s) {
    msr.side = s; cal.active = null; $('msrResult').hidden = true;
    document.querySelectorAll('#msrSide button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-ms') === s); });
    if (!app.frozen) app.setWindow(s === 'right' ? 'ruq' : 'luq');
    app.setKidneySide(s);
    renderMeasure();
  }
  document.querySelectorAll('#msrKind button').forEach(function (b) { b.onclick = function () { setKind(b.getAttribute('data-mk')); }; });
  document.querySelectorAll('#msrSide button').forEach(function (b) { b.onclick = function () { setSide(b.getAttribute('data-ms')); }; });
  $('btnMsrNew').onclick = newMeasureCase;
  $('btnMsrOwn').onclick = ownCase;
  document.querySelectorAll('[data-mgo]').forEach(function (b) { b.onclick = function () { if (app.frozen) app.unfreeze(); H.goToView(b.getAttribute('data-mgo'), 1500); }; });

  /* the shape factor buttons: the paper's four, in its order */
  (function () {
    var box = $('msrShape'); box.innerHTML = '';
    C.shapeList().forEach(function (s) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-shape', s.key); b.setAttribute('aria-pressed', 'false');
      b.innerHTML = esc(s.name.charAt(0).toUpperCase() + s.name.slice(1)) + '<br><small>' + s.f + '</small>';
      b.onclick = function () { msr.shape = s.key; renderShape(); renderMeasure(); };
      box.appendChild(b);
    });
  })();
  function renderShape() { document.querySelectorAll('#msrShape button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-shape') === msr.shape); }); }

  /* one row per caliper: its label, its value, Measure (freezes the picture and arms the
     calipers) and Clear. The rows are built once; renderMeasure() keeps them current. */
  function buildSlots() {
    [['msrSlotsK', ['kR', 'kL']], ['msrSlotsB', ['lat', 'ap', 'cc']]].forEach(function (g) {
      var box = $(g[0]); box.innerHTML = '';
      g[1].forEach(function (name) {
        var row = document.createElement('div'); row.className = 'slot'; row.id = 'slot-' + name; row.setAttribute('data-slot', name);
        row.innerHTML = '<span class="sl">' + esc(SLOTS[name].label) + '</span><span class="sv" id="msrVal-' + name + '">—</span>' +
          '<button type="button" class="btn" id="msrBtn-' + name + '">Measure</button><button type="button" class="btn ghost" id="msrClr-' + name + '" aria-label="Clear this measurement" title="Clear">✕</button>' +
          '<span class="sw" id="msrWarn-' + name + '" hidden></span>';
        box.appendChild(row);
        $('msrBtn-' + name).onclick = function () { arm(name); };
        $('msrClr-' + name).onclick = function () { delete cal.slots[name]; if (cal.active === name) cal.hover = null; renderMeasure(); H.redraw(); };
      });
    });
  }
  buildSlots();

  function arm(name) {
    cal.active = name; cal.hover = null; cal.drag = null;
    if (!app.frozen) app.freeze();
    renderMeasure(); H.redraw();
  }
  function status() {
    var s = cal.slots[cal.active], sl = cal.active && SLOTS[cal.active];
    if (!cal.active) return 'Press Measure beside a measurement, then click on the frozen picture.';
    if (!app.frozen) return 'Freeze the picture (F) to place the calipers.';
    if (!s || s.img !== app.frozen.id || (!s.a && !s.b)) return 'Click one end of the ' + (sl.verb === 'poles' ? 'kidney (a pole)' : sl.verb === 'ends' ? 'bladder (the dome or the neck)' : 'bladder (a wall)') + '.';
    if (s.a && !s.b) return 'Now click the other end.';
    return 'Drag either end to adjust, or click away from the ends to start again.';
  }
  function mmOf(s) { return s && s.a && s.b ? C.dist(s.a, s.b) : null; }
  function renderMeasure() {
    SLOT_ORDER.forEach(function (name) {
      var s = cal.slots[name], mm = mmOf(s), row = $('slot-' + name); if (!row) return;
      $('msrVal-' + name).textContent = mm != null ? rnd(mm) + ' mm' : '—';
      row.classList.toggle('on', cal.active === name);
      var w = $('msrWarn-' + name);
      if (s && mm != null && s.view !== SLOTS[name].view) { w.hidden = false; w.textContent = 'This picture is ' + (s.view ? 'closer to the ' + Views.BY[s.view].name.toLowerCase() : 'not a standard view') + ' — measure on the ' + SLOTS[name].where + '.'; }
      else { w.hidden = true; w.textContent = ''; }
    });
    $('msrStatus').textContent = status();
    // the bladder estimate follows the diameters and the chosen shape, without the truth
    var lat = mmOf(cal.slots.lat), ap = mmOf(cal.slots.ap), cc = mmOf(cal.slots.cc), est = $('msrEst');
    if (lat != null && ap != null && cc != null && msr.shape) {
      var f = R.K.BLADDER.shapes[msr.shape].f; est.textContent = 'Estimate: ' + rnd(lat) + ' × ' + rnd(ap) + ' × ' + rnd(cc) + ' mm × ' + f + ' = ' + rnd(lat * ap * cc * f / 1000) + ' mL';
    } else est.textContent = 'Estimate: measure all three diameters and choose the shape.';
    $('btnMsrSubmitB').disabled = !(lat != null && ap != null && cc != null && msr.shape);
    $('btnMsrSubmitK').disabled = mmOf(cal.slots[msr.side === 'right' ? 'kR' : 'kL']) == null;
    echoCv.style.cursor = cal.active && app.frozen && app.mode === 'measure' ? 'crosshair' : '';
    echoCv.style.touchAction = cal.active && app.frozen && app.mode === 'measure' ? 'none' : '';
  }
  app.measureState = function () { return { kind: msr.kind, side: msr.side, shape: msr.shape, active: cal.active, slots: JSON.parse(JSON.stringify(cal.slots, function (k, v) { return k === 'fr' ? undefined : v; })) }; };

  /* ---- the calipers on the picture ---- */
  function toMM(e) {
    var g = H.geo(), rc = echoCv.getBoundingClientRect(); if (!g) return null;
    return [(e.clientX - rc.left - g.ax) / g.s, (e.clientY - rc.top - g.ay) / g.s];
  }
  function toPX(p, g) { return [g.ax + p[0] * g.s, g.ay + p[1] * g.s]; }
  function near(p, q, g) { var a = toPX(p, g), b = toPX(q, g); return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function finish(name) {
    var s = cal.slots[name]; if (!s || !s.a || !s.b) return;
    var nv = Views.nearestPose(app.frozen.pose); s.view = nv.view ? nv.view.id : null;
    s.fr = app.frozen; s.mm = C.dist(s.a, s.b);
  }
  echoCv.addEventListener('pointerdown', function (e) {
    if (app.mode !== 'measure' || !app.frozen || !cal.active) return;
    var p = toMM(e), g = H.geo(); if (!p || !g) return;
    var s = cal.slots[cal.active];
    if (s && s.img === app.frozen.id && s.a && s.b) {                 // a finished pair: grab an end, or start again
      var da = near(p, s.a, g), db = near(p, s.b, g);
      if (Math.min(da, db) <= 16) { cal.drag = da <= db ? 'a' : 'b'; echoCv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      cal.slots[cal.active] = s = { img: app.frozen.id, a: p, b: null }; cal.hover = p;
    } else if (s && s.img === app.frozen.id && s.a && !s.b) { s.b = p; finish(cal.active); cal.hover = null; }
    else { cal.slots[cal.active] = { img: app.frozen.id, a: p, b: null }; cal.hover = p; }
    e.preventDefault(); renderMeasure(); H.redraw();
  });
  echoCv.addEventListener('pointermove', function (e) {
    if (app.mode !== 'measure' || !app.frozen || !cal.active) return;
    var s = cal.slots[cal.active], p = toMM(e); if (!p) return;
    if (cal.drag && s) { s[cal.drag] = p; finish(cal.active); renderMeasure(); H.redraw(); }
    else if (s && s.img === app.frozen.id && s.a && !s.b) { cal.hover = p; H.redraw(); }
  });
  function endDrag(e) { if (cal.drag) { cal.drag = null; try { echoCv.releasePointerCapture(e.pointerId); } catch (x) { /* already released */ } renderMeasure(); } }
  echoCv.addEventListener('pointerup', endDrag); echoCv.addEventListener('pointercancel', endDrag);

  app.overlay = function (ctx, g) {
    if (app.mode !== 'measure' || !app.frozen || !g) return;
    SLOT_ORDER.forEach(function (name) {
      var s = cal.slots[name]; if (!s || s.img !== app.frozen.id || !s.a) return;
      var on = name === cal.active, col = on ? '#f2ae2e' : '#7fe0ff', a = toPX(s.a, g), b = s.b ? toPX(s.b, g) : (on && cal.hover ? toPX(cal.hover, g) : null);
      ctx.save(); ctx.lineWidth = 1.6; ctx.strokeStyle = col; ctx.fillStyle = col;
      if (b) {
        ctx.setLineDash(s.b ? [] : [5, 4]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
        var mm = s.b ? C.dist(s.a, s.b) : C.dist(s.a, cal.hover), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        var tx = mx + Math.sin(ang) * 12, ty = my - Math.cos(ang) * 12;
        ctx.font = '600 12px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(rnd(mm) + ' mm', tx, ty); ctx.fillStyle = col; ctx.fillText(rnd(mm) + ' mm', tx, ty);
      }
      [a, s.b ? b : null].forEach(function (q) {
        if (!q) return;
        ctx.lineWidth = 1.6; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], 5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(q[0] - 9, q[1]); ctx.lineTo(q[0] + 9, q[1]); ctx.moveTo(q[0], q[1] - 9); ctx.lineTo(q[0], q[1] + 9); ctx.stroke();
      });
      ctx.restore();
    });
  };
  // the picture changes (unfreeze, new case): the status line and the cursor follow
  var _unfreeze = app.unfreeze;
  app.unfreeze = function () { _unfreeze(); if (app.mode === 'measure') renderMeasure(); };
  var _freeze = app.freeze;
  app.freeze = function () { _freeze(); if (app.mode === 'measure') renderMeasure(); };

  /* ---- submit ---- */
  function bump(key, passed, errPct) {
    Profile.update(function (d) {
      var m = d.measure || (d.measure = { n: 0, passed: 0, best: null, last: null }), o = m[key] || (m[key] = { n: 0, passed: 0, last: null });
      o.n++; if (passed) o.passed++; o.last = errPct; m.n = (m.n || 0) + 1; if (passed) m.passed = (m.passed || 0) + 1;
    });
  }
  $('btnMsrSubmitK').onclick = function () {
    var side = msr.side, name = side === 'right' ? 'kR' : 'kL', s = cal.slots[name], mm = mmOf(s); if (mm == null) return;
    var design = R.getCase()[side].length, img = C.kidneyImage(s.fr, side), res = C.scoreKidney(side, design, mm, img);
    if (s.view !== SLOTS[name].view) res.lines.push({ k: 'warn', t: 'You measured on a picture that is not the standard long-axis view of this kidney (' + (s.view ? 'it is closer to the ' + Views.BY[s.view].name.toLowerCase() : 'it is not a standard view') + '), which is why the length can be wrong.' });
    msr.sub[side] = { mm: mm, design: design };
    bump('kidney', res.pass, res.err * 100);
    showLines($('msrResult'), (res.pass ? 'Within ±10 %' : 'Outside ±10 %') + ' — ' + (side === 'right' ? 'right' : 'left') + ' kidney', res.lines, res.pass ? 'pass' : 'fail');
    H.setResult('kidney length ' + side + ': measured ' + rnd(mm) + ' mm, truth ' + design + ' mm, ' + (res.pass ? 'pass' : 'outside tolerance'));
    var both = msr.sub.right && msr.sub.left;
    if (both) {
      var lr = C.lrCompare(msr.sub.right.mm, msr.sub.left.mm), td = Math.abs(msr.sub.right.design - msr.sub.left.design);
      $('msrLR').hidden = false; $('msrLR').className = 'result-box ' + (lr.flag ? 'warn' : '');
      $('msrLR').innerHTML = '<div class="rh">Right against left</div><p class="rl ' + (lr.flag ? 'warn' : 'ok') + '">' + esc(lr.text) + '</p><p class="rl ok">In this case the true difference is ' + td + ' mm' + (td > C.TOL.lr ? ' — the flag was warranted.' : ' — no flag was warranted.') + '</p>';
    } else { $('msrLR').hidden = false; $('msrLR').className = 'result-box'; $('msrLR').innerHTML = '<p class="rl ok">Measure the ' + (side === 'right' ? 'left' : 'right') + ' kidney too: a difference over ' + C.TOL.lr + ' mm between the two is flagged.</p>'; }
  };
  $('btnMsrSubmitB').onclick = function () {
    var D = { lat: mmOf(cal.slots.lat), ap: mmOf(cal.slots.ap), cc: mmOf(cal.slots.cc) }; if (D.lat == null || D.ap == null || D.cc == null || !msr.shape) return;
    var res = C.scoreBladder(D, msr.shape, R.bladder());
    ['lat', 'ap', 'cc'].forEach(function (k) { var s = cal.slots[k]; if (s && s.view !== SLOTS[k].view) res.lines.push({ k: 'warn', t: SLOTS[k].label + ' was measured on a picture that is not the ' + SLOTS[k].where + ' (' + (s.view ? 'it is closer to the ' + Views.BY[s.view].name.toLowerCase() : 'it is not a standard view') + ').' }); });
    bump('bladder', res.pass, res.err * 100);
    showLines($('msrResult'), (res.pass ? 'Within ±20 %' : 'Outside ±20 %') + ' — bladder volume', res.lines, res.pass ? 'pass' : 'fail');
    H.setResult('bladder volume: estimate ' + rnd(res.est) + ' mL, counted ' + rnd(res.truth) + ' mL, shape ' + msr.shape + ', ' + (res.pass ? 'pass' : 'outside tolerance'));
    $('msrLR').hidden = true;
  };

  /* ================= boot ================= */
  renderList();
  renderMeasure();
})(typeof window !== 'undefined' ? window : globalThis);
