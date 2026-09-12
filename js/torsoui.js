/* torsoui.js — the probe control on the abdomen.
   © 2026 POCUS Bedside Simulator contributors

   A schematic anterior abdomen (lower ribcage, xiphoid, costal margin, midline, umbilicus)
   with the epigastric window, a draggable curvilinear footprint (slide), a rotation ring
   (rotate), a tilt pad (fan / rock) and a press gauge. Plus the keyboard map.

   Everything drawn is derived from the numbers the imaging model uses (body.js, tte.js,
   gastric.js): the ribs, costal margin, window box, liver and stomach outlines ARE the
   model, not a picture of it. Torso frame: x = patient's left (drawn to the viewer's right,
   as in every anatomical diagram), z = cranial (drawn up). Exposes TEE.TorsoUI. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, B = TEE.Body, TTE = TEE.TTE, Gs = TEE.Gastric, P = B.P, DEG = V.DEG;
  var NS = 'http://www.w3.org/2000/svg';
  var WIN_LABEL = { epigastric: 'Epigastric' };
  var POS_LABEL = { supine: 'Supine', rld: 'Right lateral' };

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function pts(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + (-p[1]).toFixed(1); }).join(' '); }
  function wrap180(a) { return ((a + 180) % 360 + 360) % 360 - 180; }

  /* ---------- the drawing ---------- */
  function TorsoUI(host, app) {
    this.app = app; this.host = host;
    var svg = this.svg = el('svg', { viewBox: '-150 -34 276 236', class: 'torso-svg', role: 'img', 'aria-label': 'Anterior abdomen with the probe footprint' });
    host.appendChild(svg);
    var defs = el('defs', {}, svg);
    var m = el('marker', { id: 'aimHead', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0 0 L10 5 L0 10 z', class: 'aim-head' }, m);

    this.gBody = el('g', { class: 'body' }, svg);
    this.gOrgans = el('g', { class: 'organs' }, svg);
    this.gWins = el('g', { class: 'windows' }, svg);
    this.gProbe = el('g', { class: 'probe' }, svg);
    this.drawBody();
    this.drawWindows();
    this.drawProbe();
    this.bindPointer();
  }

  TorsoUI.prototype.drawBody = function () {
    var g = this.gBody, X0 = P.X0, k, side, d;
    // silhouette: lower chest, flanks, waist, pelvis
    var L = [[X0 - 122, 40], [X0 - 128, 0], [X0 - 126, -60], [X0 - 117, -120], [X0 - 113, -165], [X0 - 121, -210]];
    var R = L.map(function (p) { return [2 * X0 - p[0], p[1]]; }).reverse();
    el('polygon', { points: pts(L.concat(R)), class: 'skin' }, g);
    // ribs: the model's own formula, clipped at the costal margin exactly as boneAt() clips them
    var ribs = [];
    for (k = 0; k < P.ribN; k++) for (side = -1; side <= 1; side += 2) {
      var run = [];
      for (d = P.sternHalf; d <= 120; d += 4) {
        var z = P.ribZ0 - k * P.ribPitch - P.ribSlope * d;
        if (z < B.costalMargin(d) || z > 34) { if (run.length > 1) ribs.push(run); run = []; continue; }
        run.push([X0 + side * d, z]);
      }
      if (run.length > 1) ribs.push(run);
    }
    ribs.forEach(function (run) { el('polyline', { points: pts(run), class: 'rib-edge' }, g); });
    ribs.forEach(function (run) { el('polyline', { points: pts(run), class: 'bone rib' }, g); });
    // lower sternum and xiphoid
    el('rect', { x: X0 - P.sternHalf, y: -34, width: 2 * P.sternHalf, height: 34 - P.xiphoid, rx: 7, class: 'bone sternum' }, g);
    el('path', { d: 'M' + (X0 - 9) + ' ' + (-P.xiphoid) + ' L' + X0 + ' ' + (-P.xiphoid + 18) + ' L' + (X0 + 9) + ' ' + (-P.xiphoid) + ' z', class: 'bone sternum' }, g);
    // costal margin
    var cm = [];
    for (d = 0; d <= 120; d += 6) cm.push([X0 - d, B.costalMargin(d)]);
    el('polyline', { points: pts(cm.reverse().concat(cm.map(function (p) { return [2 * X0 - p[0], p[1]]; }).slice(1))), class: 'costal' }, g);
    // midline (linea alba) and umbilicus
    el('line', { x1: X0, y1: -P.xiphoid + 18, x2: X0, y2: 196, class: 'midline' }, g);
    el('circle', { cx: X0, cy: 200, r: 3.5, class: 'navel' }, g);
    var t = el('text', { x: X0 + 7, y: 203, class: 'tag' }, g); t.textContent = 'umbilicus';
    var t2 = el('text', { x: X0 + 12, y: -P.xiphoid + 2, class: 'tag' }, g); t2.textContent = 'xiphoid';
    this.posTag = el('text', { x: -138, y: -22, class: 'tag' }, g);
    this.posTag.textContent = '';
  };

  /* organ outlines under the skin: the liver's two lobes (the model's ellipsoids, seen from
     the front) and the stomach (the tube's hull). The stomach moves when the patient is rolled. */
  TorsoUI.prototype.drawOrgans = function (pos) {
    var g = this.gOrgans; while (g.firstChild) g.removeChild(g.firstChild);
    function ellipse(E, cls, clipZ) {
      var poly = [], i;
      for (i = 0; i <= 48; i++) { var a = i / 48 * Math.PI * 2, x = E.c[0] + E.r[0] * Math.cos(a), z = E.c[2] + E.r[2] * Math.sin(a); poly.push([x, Math.min(z, clipZ)]); }
      el('polygon', { points: pts(poly), class: cls }, g);
    }
    ellipse(P.liver, 'liver', B.costalMargin(0) + 4);
    ellipse(P.liverL, 'liver', B.costalMargin(0) + 4);
    if (TEE.Scene3D && TEE.Scene3D.silhouette) {
      var sh = pos === 'rld' ? Gs.K.RLD_SHIFT : [0, 0, 0];
      var hull = TEE.Scene3D.silhouette(['STOMACH'], [sh[0], sh[1]], sh[2]);
      if (hull.length > 2) el('polygon', { points: pts(hull), class: 'stomach' }, g);
    }
    var t = el('text', { x: P.liver.c[0] - 60, y: -P.liver.c[2] + 20, class: 'organ-lbl' }, g); t.textContent = 'liver';
    var t2 = el('text', { x: 50, y: 118, class: 'organ-lbl' }, g); t2.textContent = 'stomach';
    this.organsPos = pos;
  };

  TorsoUI.prototype.drawWindows = function () {
    var self = this, g = this.gWins;
    this.winRects = {};
    TTE.ORDER.forEach(function (w) {
      var W = TTE.WINDOWS[w];
      var r = el('rect', { x: W.u[0] - 7, y: -W.v[1] - 7, width: W.u[1] - W.u[0] + 14, height: W.v[1] - W.v[0] + 14, rx: 9, class: 'win active', 'data-win': w }, g);
      r.setAttribute('tabindex', '0'); r.setAttribute('role', 'button'); r.setAttribute('aria-label', WIN_LABEL[w] + ' window: tap to put the probe there');
      var t = el('text', { x: W.u[1] + 6, y: -W.v[0] + 16, class: 'win-lbl', 'text-anchor': 'end' }, g);
      t.textContent = WIN_LABEL[w] + ' window';
      self.winRects[w] = r;
    });
  };

  TorsoUI.prototype.drawProbe = function () {
    var g = this.gProbe, R = TTE.PROBE.R, half = TTE.PROBE.fov / 2 * DEG, hl = R * Math.sin(half);   // half the footprint chord
    this.aim = el('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'aim', 'marker-end': 'url(#aimHead)' }, g);
    this.gRot = el('g', {}, g);                                 // translated to the footprint
    this.ring = el('circle', { cx: 0, cy: 0, r: hl + 9, class: 'ring' }, this.gRot);
    this.gFoot = el('g', {}, this.gRot);                        // rotated with the indicator
    el('rect', { x: -hl, y: -7.5, width: 2 * hl, height: 15, rx: 5, class: 'foot' }, this.gFoot);
    el('line', { x1: -hl + 6, y1: 0, x2: hl - 12, y2: 0, class: 'foot-line' }, this.gFoot);
    el('circle', { cx: hl - 6, cy: 0, r: 2.8, class: 'indicator' }, this.gFoot);
    this.knob = el('circle', { cx: hl + 9, cy: 0, r: 5.5, class: 'knob' }, this.gFoot);
    this.gFoot.setAttribute('tabindex', '0'); this.gFoot.setAttribute('role', 'img'); this.gFoot.setAttribute('aria-label', 'Probe footprint. Drag to slide; drag the knob to rotate.');
  };

  /* redraw from the current state; pose gives the true indicator and beam directions */
  TorsoUI.prototype.update = function (pose) {
    var app = this.app, st = app.state, w = app.win, self = this;
    if (!pose) pose = TTE.pose(w, st);
    var pos = TTE.position();
    if (this.organsPos !== pos) this.drawOrgans(pos);
    this.gRot.setAttribute('transform', 'translate(' + st.u.toFixed(1) + ',' + (-st.v).toFixed(1) + ')');
    if (pose) {
      var ang = Math.atan2(pose.i[2], pose.i[0]) / DEG;          // indicator on the abdomen, CCW from the patient's left
      this.gFoot.setAttribute('transform', 'rotate(' + (-ang).toFixed(1) + ')');
      var k = 58, nx = pose.n[0], nz = pose.n[2];                 // where the beam is aimed, projected onto the skin
      this.aim.setAttribute('x1', st.u); this.aim.setAttribute('y1', -st.v);
      this.aim.setAttribute('x2', st.u + nx * k); this.aim.setAttribute('y2', -(st.v + nz * k));
      this.aim.style.opacity = Math.hypot(nx, nz) < 0.08 ? 0 : 1;
    }
    this.gProbe.classList.toggle('pressed', (st.press || 0) > 8);
    this.posTag.textContent = pos === 'rld' ? 'patient on the right side' : 'patient supine';
    if (this.pad) this.pad.update();
    if (this.gauge) this.gauge.update();
  };

  /* ---------- pointer interaction on the abdomen ---------- */
  TorsoUI.prototype.mm = function (e) {
    var pt = this.svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    var p = pt.matrixTransform(this.svg.getScreenCTM().inverse());
    return { x: p.x, z: -p.y };
  };
  TorsoUI.prototype.bindPointer = function () {
    var self = this, app = this.app, svg = this.svg, drag = null;
    svg.addEventListener('pointerdown', function (e) {
      if (app.locked) return;
      var t = e.target, m = self.mm(e), st = app.state;
      if (t === self.knob || t === self.ring) {
        drag = { kind: 'rotate', rot0: st.rot, a0: Math.atan2(m.z - st.v, m.x - st.u) / DEG };
      } else if (self.gFoot.contains(t)) {
        drag = { kind: 'slide', du: st.u - m.x, dv: st.v - m.z };
      } else if (t.classList && t.classList.contains('win')) {
        var w = t.getAttribute('data-win');
        drag = { kind: 'place', win: w, moved: false, x0: e.clientX, y0: e.clientY };
      } else return;
      svg.setPointerCapture(e.pointerId); e.preventDefault();
      app.beginInteraction();
    });
    svg.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var m = self.mm(e), st = app.state;
      if (drag.kind === 'slide') app.set({ u: m.x + drag.du, v: m.z + drag.dv });
      else if (drag.kind === 'rotate') {
        var a = Math.atan2(m.z - st.v, m.x - st.u) / DEG, da = wrap180(a - drag.a0);
        drag.rot0 = wrap180(drag.rot0 + da); drag.a0 = a;
        app.set({ rot: drag.rot0 });
      } else if (drag.kind === 'place') {
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) drag.moved = true;
        if (drag.moved) app.set({ u: m.x, v: m.z });
      }
    });
    function end(e) {
      if (!drag) return;
      if (drag.kind === 'place' && !drag.moved) {          // a tap: put the probe there
        var m = self.mm(e);
        app.set({ u: m.x, v: m.z });
      }
      drag = null; app.endInteraction();
    }
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  };

  /* ---------- tilt pad: fan (up/down) and rock (left/right) ---------- */
  function TiltPad(host, app) {
    this.app = app;
    var svg = this.svg = el('svg', { viewBox: '0 0 100 100', class: 'pad-svg', role: 'slider', 'aria-label': 'Tilt pad: left-right rocks the beam toward the feet or the head, up-down fans the plane', tabindex: '0' });
    host.appendChild(svg);
    el('rect', { x: 4, y: 4, width: 92, height: 92, rx: 10, class: 'pad-bg' }, svg);
    el('line', { x1: 50, y1: 8, x2: 50, y2: 92, class: 'pad-axis' }, svg);
    el('line', { x1: 8, y1: 50, x2: 92, y2: 50, class: 'pad-axis' }, svg);
    [20, 35, 65, 80].forEach(function (p) {
      el('line', { x1: p, y1: 47, x2: p, y2: 53, class: 'pad-tick' }, svg);
      el('line', { x1: 47, y1: p, x2: 53, y2: p, class: 'pad-tick' }, svg);
    });
    var tf = el('text', { x: 50, y: 15, class: 'pad-lbl', 'text-anchor': 'middle' }, svg); tf.textContent = 'fan';
    var tr = el('text', { x: 90, y: 46, class: 'pad-lbl', 'text-anchor': 'end' }, svg); tr.textContent = 'rock ▶';
    var tl = el('text', { x: 10, y: 46, class: 'pad-lbl' }, svg); tl.textContent = '◀ rock';
    this.dot = el('circle', { cx: 50, cy: 50, r: 7, class: 'pad-dot' }, svg);
    var self = this, drag = false;
    function from(e) {
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      var lim = TTE.WINDOWS[app.win].lim;
      app.set({ rock: Math.max(-1, Math.min(1, (p.x - 50) / 42)) * lim.rock, fan: Math.max(-1, Math.min(1, (50 - p.y) / 42)) * lim.fan });
    }
    svg.addEventListener('pointerdown', function (e) { if (app.locked) return; drag = true; svg.setPointerCapture(e.pointerId); app.beginInteraction(); from(e); e.preventDefault(); });
    svg.addEventListener('pointermove', function (e) { if (drag) from(e); });
    function end() { if (drag) { drag = false; app.endInteraction(); } }
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('dblclick', function () { if (!app.locked) app.set({ fan: 0, rock: 0 }, true); });
    svg.addEventListener('keydown', function (e) {
      var f = e.shiftKey ? 0.5 : 2, k = e.key;
      if (k === 'ArrowUp') app.nudge('fan', f); else if (k === 'ArrowDown') app.nudge('fan', -f);
      else if (k === 'ArrowRight') app.nudge('rock', f); else if (k === 'ArrowLeft') app.nudge('rock', -f); else return;
      e.preventDefault(); e.stopPropagation();
    });
  }
  TiltPad.prototype.update = function () {
    var st = this.app.state, lim = TTE.WINDOWS[this.app.win].lim;
    this.dot.setAttribute('cx', 50 + 42 * st.rock / lim.rock);
    this.dot.setAttribute('cy', 50 - 42 * st.fan / lim.fan);
    this.svg.setAttribute('aria-valuetext', 'fan ' + Math.round(st.fan) + ' degrees, rock ' + Math.round(st.rock) + ' degrees');
  };

  /* ---------- press gauge: how far the probe sinks into the abdominal wall ---------- */
  function PressGauge(host, app) {
    this.app = app; this.host = host;
    var svg = this.svg = el('svg', { viewBox: '0 0 36 100', class: 'gauge-svg', role: 'slider', 'aria-label': 'Press: how hard the probe is pushed into the abdomen', tabindex: '0' });
    host.appendChild(svg);
    el('rect', { x: 12, y: 6, width: 12, height: 84, rx: 6, class: 'gauge-bg' }, svg);
    this.fill = el('rect', { x: 12, y: 90, width: 12, height: 0, rx: 6, class: 'gauge-fill' }, svg);
    this.handle = el('rect', { x: 6, y: 84, width: 24, height: 10, rx: 4, class: 'gauge-handle' }, svg);
    var self = this, drag = false;
    function from(e) {
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      var W = TTE.WINDOWS[app.win]; if (!W.press) return;
      app.set({ press: W.press[0] + Math.max(0, Math.min(1, (90 - p.y) / 84)) * (W.press[1] - W.press[0]) });
    }
    svg.addEventListener('pointerdown', function (e) { if (app.locked) return; drag = true; svg.setPointerCapture(e.pointerId); app.beginInteraction(); from(e); e.preventDefault(); });
    svg.addEventListener('pointermove', function (e) { if (drag) from(e); });
    function end() { if (drag) { drag = false; app.endInteraction(); } }
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('keydown', function (e) {
      var f = e.shiftKey ? 1 : 4;
      if (e.key === 'ArrowUp') app.nudge('press', f); else if (e.key === 'ArrowDown') app.nudge('press', -f); else return;
      e.preventDefault(); e.stopPropagation();
    });
  }
  PressGauge.prototype.update = function () {
    var W = TTE.WINDOWS[this.app.win], on = !!W.press;
    this.host.hidden = !on; if (!on) return;
    var f = ((this.app.state.press || 0) - W.press[0]) / (W.press[1] - W.press[0]), h = 84 * f;
    this.fill.setAttribute('y', 90 - h); this.fill.setAttribute('height', h);
    this.handle.setAttribute('y', 84 - h);
    this.svg.setAttribute('aria-valuetext', Math.round(this.app.state.press || 0) + ' mm');
  };

  /* ---------- keyboard ----------
     Arrows slide the footprint (up = toward the head, right = toward the patient's left, as
     drawn). Q/E rotate, W/S fan, A/D rock, Z/X press, P roll the patient, R reset, L labels,
     F freeze (Measure), Space store (Acquire). Shift = fine steps. Ignored while typing. */
  function keys(app) {
    document.addEventListener('keydown', function (e) {
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' && e.key === ' ' || (t && t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var f = e.shiftKey ? 0.5 : 2, k = e.key, handled = true;
      switch (k) {
        case 'ArrowUp': app.nudge('v', f); break;
        case 'ArrowDown': app.nudge('v', -f); break;
        case 'ArrowRight': app.nudge('u', f); break;
        case 'ArrowLeft': app.nudge('u', -f); break;
        case 'q': case 'Q': app.nudge('rot', -f); break;
        case 'e': case 'E': app.nudge('rot', f); break;
        case 'w': case 'W': app.nudge('fan', f); break;
        case 's': case 'S': app.nudge('fan', -f); break;
        case 'a': case 'A': app.nudge('rock', -f); break;
        case 'd': case 'D': app.nudge('rock', f); break;
        case 'z': case 'Z': app.nudge('press', -(e.shiftKey ? 1 : 4)); break;
        case 'x': case 'X': app.nudge('press', e.shiftKey ? 1 : 4); break;
        case 'p': case 'P': if (app.togglePosition) app.togglePosition(); break;
        case 'r': case 'R': app.resetProbe(); break;
        case 'l': case 'L': if (app.toggleLabels) app.toggleLabels(); break;
        case 'f': case 'F': if (app.keyFreeze) app.keyFreeze(); break;
        case ' ': if (app.keyStore) app.keyStore(); break;
        default: handled = false;
      }
      if (handled) e.preventDefault();
    });
  }

  TEE.TorsoUI = { TorsoUI: TorsoUI, TiltPad: TiltPad, PressGauge: PressGauge, keys: keys, WIN_LABEL: WIN_LABEL, POS_LABEL: POS_LABEL };
})(typeof window !== 'undefined' ? window : globalThis);
