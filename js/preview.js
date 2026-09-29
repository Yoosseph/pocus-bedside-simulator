/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* preview.js — v0.1 engine preview: the six renal-GU planes at their calibrated states, on any
   case, with a small sweep. The full Explore / Acquire / Measure interface is v0.2 (after the FAST
   interface exists, SPEC §1 decision 13); this page exists so the engine can be looked at in a
   browser from the zip, with no tools. */
(function () {
  'use strict';
  var TEE = window.TEE, Views = TEE.Views, TTE = TEE.TTE, Echo = TEE.Echo, R = TEE.Renal;
  var $ = function (id) { return document.getElementById(id); };
  var state = { plane: 'rk-long', dv: 0, drock: 0, dfan: 0, press: null };
  var kidney = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
  var bladder = { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' };
  var sex = 'f';
  var SIDE = { 'rk-long': 'right', 'rk-short': 'right', 'lk-long': 'left', 'lk-short': 'left' };

  // theme
  var THEME_KEY = 'renalsim.theme';
  $('btnTheme').addEventListener('click', function () {
    var cur = document.documentElement.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { }
  });

  function seg(id, key, onChange) {
    var el = $(id); if (!el) return;
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      onChange(b.getAttribute('data-' + key));
    });
  }
  seg('planeSeg', 'plane', function (v) { state.plane = v; state.dv = 0; state.drock = 0; state.dfan = 0; state.press = null; render(); });
  seg('hydroSeg', 'hydro', function (v) { kidney.hydro = v; render(); });
  seg('sizeSeg', 'size', function (v) { kidney.length = v; render(); });
  seg('cortexSeg', 'cortex', function (v) { kidney.cortex = v; render(); });
  seg('echoSeg', 'echo', function (v) { kidney.echo = v; render(); });
  seg('extraSeg', 'extra', function (v) { kidney.extra = v; render(); });
  seg('volSeg', 'vol', function (v) { bladder.volume = v; render(); });
  seg('shapeSeg', 'shape', function (v) { bladder.shape = v; render(); });
  seg('foleySeg', 'foley', function (v) { bladder.foley = v; render(); });
  seg('contentsSeg', 'contents', function (v) { bladder.contents = v; render(); });
  seg('wallSeg', 'wall', function (v) { bladder.wall = v; render(); });
  seg('sexSeg', 'sex', function (v) { sex = v; render(); });
  $('btnUp').addEventListener('click', function () { state.dv = Math.min(40, state.dv + 10); render(); });
  $('btnDown').addEventListener('click', function () { state.dv = Math.max(-40, state.dv - 10); render(); });
  $('btnRockUp').addEventListener('click', function () { state.drock = Math.min(40, state.drock + 10); render(); });
  $('btnRockDown').addEventListener('click', function () { state.drock = Math.max(-40, state.drock - 10); render(); });
  $('btnFanUp').addEventListener('click', function () { state.dfan = Math.min(40, state.dfan + 10); render(); });
  $('btnFanDown').addEventListener('click', function () { state.dfan = Math.max(-40, state.dfan - 10); render(); });
  $('btnCanon').addEventListener('click', function () { state.dv = 0; state.drock = 0; state.dfan = 0; state.press = null; render(); });
  $('btnFind').addEventListener('click', function () {   // Read's sweep: the plane that shows the bladder (and the balloon) from the calibrated state
    var v = Views.forCase(state.plane); if (v.window !== 'pelvis') return;
    applyCase();
    var sw = Views.sweepFor(v.id, TEE.CANON[v.id].state, bladder.foley === 'balloon' ? ['FOLEY'] : []);
    if (sw) { var c = TEE.CANON[v.id].state; state.dv = sw.state.v - c.v; state.drock = sw.state.rock - c.rock; state.dfan = sw.state.fan - c.fan; state.press = sw.state.press; }
    render();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.target && /input|textarea|select/i.test(ev.target.tagName)) return;
    var k = ev.key;
    if (k >= '1' && k <= '6') { press('planeSeg', 'plane', Views.PLANES[+k - 1]); }
    else if (k === 'ArrowUp') { ev.preventDefault(); $('btnUp').click(); }
    else if (k === 'ArrowDown') { ev.preventDefault(); $('btnDown').click(); }
    else if (k === 'ArrowLeft') { ev.preventDefault(); $('btnRockUp').click(); }
    else if (k === 'ArrowRight') { ev.preventDefault(); $('btnRockDown').click(); }
    else if (k === '[') $('btnFanDown').click();
    else if (k === ']') $('btnFanUp').click();
    else if (k === 'r' || k === 'R') $('btnCanon').click();
    else if (k === 'f' || k === 'F') $('btnFind').click();
  });
  function press(id, key, val) { var b = $(id).querySelector('button[data-' + key + '="' + val + '"]'); if (b) b.click(); }

  function applyCase() {
    var side = SIDE[state.plane] || 'right', c = { bladder: bladder, sex: sex };
    c[side] = { hydro: kidney.hydro, length: kidney.length, cortex: kidney.cortex, echo: kidney.echo, extra: kidney.extra };
    var other = side === 'right' ? 'left' : 'right'; c[other] = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
    R.kidneyPreset(side, c[side]); R.kidneyPreset(other, c[other]);
    R.setCase({ bladder: bladder, sex: sex });
    TTE.setPosition('supine');
    $('kidneyLabel').textContent = side === 'right' ? 'Right kidney' : 'Left kidney';
  }

  var screen = $('screen'), ctx = screen.getContext('2d'), off = document.createElement('canvas');
  var busy = false, again = false;
  function render() {
    if (busy) { again = true; return; }
    busy = true; $('status').textContent = 'rendering…';
    setTimeout(function () {
      try { draw(); } catch (e) { $('status').textContent = 'error: ' + e.message; console.error(e); }
      busy = false; if (again) { again = false; render(); }
    }, 10);
  }
  function draw() {
    applyCase();
    var v = Views.forCase(state.plane), c = TEE.CANON[v.id];
    if (!c) { $('status').textContent = 'no calibrated state for ' + v.id; return; }
    var st = Object.assign({}, c.state); st.v += state.dv; st.rock += state.drock; st.fan += state.dfan; if (state.press != null) st.press = state.press;
    var W = TTE.WINDOWS[v.window];
    st.v = Math.max(W.v[0], Math.min(W.v[1], st.v));
    var depth = v.scoreDepth, pose = TTE.pose(v.window, st);
    var px = Math.max(0.5, depth / 300);
    var r = Echo.raster(pose, depth, px, { bins: 161, step: 1 });
    var img = Echo.shade(r), labels = Echo.labels(r);
    off.width = r.W; off.height = r.H;
    off.getContext('2d').putImageData(new ImageData(img, r.W, r.H), 0, 0);
    // fit
    var cw = screen.clientWidth || 640, ch = screen.clientHeight || 470;
    screen.width = cw * (window.devicePixelRatio || 1); screen.height = ch * (window.devicePixelRatio || 1);
    ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    ctx.fillStyle = '#0b0d10'; ctx.fillRect(0, 0, cw, ch);
    var sc = Math.min((cw - 40) / r.W, (ch - 30) / r.H), ox = (cw - r.W * sc) / 2 + 12, oy = 14;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, ox, oy, r.W * sc, r.H * sc);
    // depth ticks (cm) down the left edge; indicator marker top-left (abdominal convention)
    ctx.strokeStyle = '#8a929c'; ctx.lineWidth = 1; ctx.fillStyle = '#c9d0d8'; ctx.font = '11px ui-monospace, Menlo, monospace';
    for (var cm = 0; cm <= depth / 10; cm++) { var yy = oy + ((r.R + cm * 10 - r.yTop) / px) * sc; if (yy < oy || yy > oy + r.H * sc) continue; ctx.beginPath(); ctx.moveTo(6, yy); ctx.lineTo(cm % 5 ? 10 : 16, yy); ctx.stroke(); if (cm % 5 === 0) ctx.fillText(cm + '', 18, yy + 4); }
    ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(ox + 8, oy + 8, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9fe3ff'; ctx.font = '600 12px system-ui, sans-serif';
    labels.forEach(function (l) { var lx = ox + ((l.x + r.W * px / 2) / px) * sc, ly = oy + ((l.y - r.yTop) / px) * sc; ctx.fillText(l.name, lx - 10, ly - 4); });
    // readouts
    var s = Views.score(v.id, st), lines = [];
    lines.push('<b>' + v.name + '</b> · ' + (s.pass ? 'adequate' + ' ★'.repeat(s.stars) : 'inadequate — missing ' + (s.structures.missing.join(', ') || (s.centreBlocked ? 'centre ray blocked at ' + s.centreBlocked + ' mm' : 'plane/anchor'))) + ' · shadow ' + Math.round(s.structures.blocked * 100) + ' %');
    var side = SIDE[v.id];
    if (side) {
      var Kd = R.kidney(side), g = R.gradeOnRaster(side, r, pose), len = Views.kidneyLength(r, side);
      lines.push('Case: ' + (side === 'right' ? 'right' : 'left') + ' kidney, hydronephrosis <b>' + Kd.grade + '</b>, length ' + R.CASE[side].length + ' mm, cortex ' + R.CASE[side].cortex + ' mm' + (R.CASE[side].echo === 'increased' ? ', bright cortex' : '') + (Kd.extra !== 'none' ? ', extra: ' + Kd.extra : ''));
      lines.push('Grading rule on this image: <b>' + g.grade + '</b> (collecting system ' + g.seen.cavArea.toFixed(1) + ' cm², sinus fat left ' + Math.round(g.seen.fatFrac * 100) + ' %, ' + g.seen.papilla + ' of ' + g.seen.papillaTotal + ' papillae in plane cupped)');
      if (v.id.indexOf('long') > 0) lines.push('Kidney length on screen (longest chord between visible kidney pixels): ' + len.toFixed(0) + ' mm — designed ' + R.CASE[side].length + ' mm' + (Math.abs(len - R.CASE[side].length) / R.CASE[side].length > 0.05 ? ' (a pole lies in rib shadow: slide or rock)' : ''));
    } else {
      var b = R.bladder(), ar = s.structures.areas, D = [2 * b.ax[0], 2 * b.ax[1], 2 * b.ax[2]];
      lines.push('Case: bladder <b>' + b.mL + ' mL</b>, shape ' + TEE.Renal.K.BLADDER.shapes[b.shape].name + ' (factor ' + b.f + '), diameters ' + D.map(function (x) { return x.toFixed(0); }).join(' × ') + ' mm (lateral × anteroposterior × cranio-caudal) → ' + Math.round(b.f * D[0] * D[1] * D[2] / 1000) + ' mL by the formula; wall ' + b.wall + ' mm; ' + (b.foley ? 'Foley balloon in place (10 mL)' : 'no Foley') + (b.contents === 'clot' ? '; echodensity in the lumen' : '') + '; ' + (sex === 'f' ? 'female' : 'male'));
      lines.push('In this image: bladder ' + (ar.BLADDER || 0).toFixed(1) + ' cm²' + (ar.FOLEY ? ', balloon ' + ar.FOLEY.toFixed(1) + ' cm²' : b.foley ? ', balloon not in this plane — press F to sweep to it' : '') + (ar.CLOT ? ', echodensity ' + ar.CLOT.toFixed(1) + ' cm²' : ''));
    }
    lines.push('<span class="muted">Probe: ' + v.window + ' u ' + st.u.toFixed(0) + ' v ' + st.v.toFixed(0) + ' rot ' + st.rot.toFixed(0) + ' fan ' + st.fan.toFixed(0) + ' rock ' + st.rock.toFixed(0) + (st.press ? ' press ' + st.press.toFixed(0) : '') + ' · depth ' + depth + ' mm · ' + v.how + '</span>');
    $('readout').innerHTML = lines.map(function (x) { return '<p>' + x + '</p>'; }).join('');
    $('status').textContent = '';
  }
  window.addEventListener('resize', function () { render(); });
  render();
})();
