/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* scene3d.js — 3D orientation inset (Canvas 2D, orthographic, hand-rolled).
   Draws the stomach, pancreas, colon, gallbladder and the great vessels as translucent
   solids (the heart above them), the front of the abdominal wall as a wireframe, the probe
   on the skin, and the imaging wedge textured with the live image, cutting through the
   organs. Also provides silhouette(): an organ's outline projected onto the skin, which the
   abdomen control draws. Exposes TEE.Scene3D. */
(function (G) {
  'use strict';
  var TEE = G.TEE, V = TEE.V, A = TEE.Anatomy, Gs = TEE.Gastric;

  var COLORS = {
    LV: [214, 84, 84], LA: [226, 120, 110], LAA: [226, 120, 110], LAFUN: [226, 120, 110], LVOT: [214, 84, 84],
    LUPV: [232, 140, 120], LLPV: [232, 140, 120], RUPV: [232, 140, 120], RLPV: [232, 140, 120],
    RV: [84, 124, 206], RA: [106, 146, 220], RAFUN: [106, 146, 220], RVOT: [84, 124, 206], SVC: [120, 156, 226], IVC: [120, 156, 226], CS: [120, 156, 226],
    AOROOT: [196, 52, 64], AOASC: [196, 52, 64], ARCH: [196, 52, 64], DAO: [196, 52, 64],
    MPA: [120, 104, 200], RPA: [120, 104, 200], LPA: [120, 104, 200],
    STOMACH: [222, 150, 120], ANTRUM: [232, 120, 90], PANC: [222, 196, 96], COLON: [176, 150, 118], GB: [108, 176, 116]
  };

  /* ---------- mesh building ---------- */
  function ellMesh(E, clip, nu, nv) {
    var tris = [], a = E.ax, r = E.r, grid = [], i, j;
    for (i = 0; i <= nv; i++) {
      var row = [], th = Math.PI * i / nv;
      for (j = 0; j <= nu; j++) {
        var ph = 2 * Math.PI * j / nu, x = Math.cos(th) * r[0], y = Math.sin(th) * Math.cos(ph) * r[1], z = Math.sin(th) * Math.sin(ph) * r[2];
        row.push([E.c[0] + a[0][0] * x + a[1][0] * y + a[2][0] * z, E.c[1] + a[0][1] * x + a[1][1] * y + a[2][1] * z, E.c[2] + a[0][2] * x + a[1][2] * y + a[2][2] * z]);
      }
      grid.push(row);
    }
    for (i = 0; i < nv; i++) for (j = 0; j < nu; j++) {
      quad(tris, grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1], clip);
    }
    return tris;
  }
  function tubeMesh(T, step, nu, clip) {
    var pts = T.pts, rads = T.rads, rings = [], i, j, prevN = null, idx = [];
    for (i = 0; i < pts.length - 1; i += step) idx.push(i);
    idx.push(pts.length - 1);
    idx.forEach(function (k) {
      var p = pts[k];
      var d = V.norm(V.sub(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]));
      var n1 = prevN ? V.perp(prevN, d) : V.perp(Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], d);
      prevN = n1;
      var n2 = V.cross(d, n1), ring = [];
      for (j = 0; j <= nu; j++) { var ph = 2 * Math.PI * j / nu, c = Math.cos(ph) * rads[k], s = Math.sin(ph) * rads[k]; ring.push(V.add(p, V.add(V.mul(n1, c), V.mul(n2, s)))); }
      rings.push(ring);
    });
    var tris = [];
    for (i = 0; i < rings.length - 1; i++) for (j = 0; j < nu; j++) quad(tris, rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1], clip);
    return tris;
  }
  /* elliptical swept tube from gastric.js (outer surface at the given radii) */
  function etubeMesh(T, radii, nu) {
    var rings = [], i, j, segs = T.segs;
    for (i = 0; i < T.smp.length; i++) {
      var g = segs[Math.min(i, segs.length - 1)], r = radii[i], p = T.smp[i].c, ring = [];
      for (j = 0; j <= nu; j++) { var ph = 2 * Math.PI * j / nu, c = Math.cos(ph) * (r.rA + r.w), s = Math.sin(ph) * (r.rC + r.w); ring.push(V.add(p, V.add(V.mul(g.n1, c), V.mul(g.n2, s)))); }
      rings.push(ring);
    }
    var tris = [];
    for (i = 0; i < rings.length - 1; i++) for (j = 0; j < nu; j++) quad(tris, rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]);
    return tris;
  }
  function quad(tris, a, b, c, d, clip) {
    if (clip) {
      var m = V.mul(V.add(V.add(a, b), V.add(c, d)), 0.25);
      if (V.dot(V.sub(m, clip.p), clip.n) < 0) return;
    }
    tris.push([a, b, c]); tris.push([a, c, d]);
  }

  var MESH = null, GMESH = null, gmeshKey = '';
  function push(list, tris, col, sid) {
    tris.forEach(function (t) {
      var nrm = V.norm(V.cross(V.sub(t[1], t[0]), V.sub(t[2], t[0])));
      list.push({ v: t, n: nrm, c: col, m: V.mul(V.add(V.add(t[0], t[1]), t[2]), 1 / 3), sid: sid });
    });
  }
  function build() {
    MESH = [];
    A.parts.forEach(function (p) {
      var col = COLORS[p.sid] || [180, 180, 180], tris;
      if (p.cav.t === 'E') tris = ellMesh(p.sid === 'LV' || p.sid === 'RV' ? p.out : p.cav, p.clip, 18, 10);
      else tris = tubeMesh(p.cav, p.cav.pts.length > 20 ? 3 : 1, 10, p.clip);
      push(MESH, tris, col, p.sid);
    });
    // static abdominal organs
    push(MESH, etubeMesh(Gs.PANC, Gs.PANC.cur, 10), COLORS.PANC, 'PANC');
    push(MESH, etubeMesh(Gs.COLON, Gs.COLON.cur, 10), COLORS.COLON, 'COLON');
    var gb = Gs.GB, E = { c: gb.c, ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], r: gb.r };
    push(MESH, ellMesh(E, null, 12, 8), COLORS.GB, 'GB');
  }
  /* the stomach depends on the case and position: rebuilt when either changes */
  function gastricMesh(pos) {
    var prep = Gs.prepared(pos), key = pos + ':' + prep.map(function (r) { return r.rC.toFixed(1); }).join(',');
    if (GMESH && gmeshKey === key) return GMESH;
    var sh = pos === 'rld' ? Gs.K.RLD_SHIFT : [0, 0, 0];
    var T = { smp: Gs.STOMACH.smp.map(function (s) { return { c: V.add(s.c, sh) }; }), segs: Gs.STOMACH.segs };
    GMESH = [];
    var tris = etubeMesh(T, prep, 12), i;
    // colour the antral segment differently so it can be found at a glance
    tris.forEach(function (t, k) {
      var idx = Math.min(Gs.STOMACH.smp.length - 1, Math.floor(k / 24));
      var seg = Gs.STOMACH.smp[idx].seg, col = seg === 'ANTRUM' ? COLORS.ANTRUM : COLORS.STOMACH;
      var nrm = V.norm(V.cross(V.sub(t[1], t[0]), V.sub(t[2], t[0])));
      GMESH.push({ v: t, n: nrm, c: col, m: V.mul(V.add(V.add(t[0], t[1]), t[2]), 1 / 3), sid: 'STOMACH' });
    });
    gmeshKey = key;
    return GMESH;
  }

  /* convex hull (torso-frame x,z) of the listed structures' surfaces, seen from the front */
  function silhouette(sids, off, dz) {
    if (!MESH) build();
    var want = {}, pts = [], i; sids.forEach(function (s) { want[s] = 1; });
    var src = MESH.concat(want.STOMACH ? gastricMesh(TEE.TTE.position()) : []);
    for (i = 0; i < src.length; i++) {
      var t = src[i]; if (!want[t.sid]) continue;
      for (var k = 0; k < 3; k++) pts.push([t.v[k][0] + (off && t.sid !== 'STOMACH' ? off[0] : 0), t.v[k][2] + (dz && t.sid !== 'STOMACH' ? dz : 0)]);
    }
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lower = [], upper = [];
    for (i = 0; i < pts.length; i++) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) lower.pop(); lower.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) upper.pop(); upper.push(pts[i]); }
    lower.pop(); upper.pop();
    return lower.concat(upper);
  }

  /* ---------- camera ---------- */
  var PRESETS = { anterior: { yaw: 0, pitch: 0 }, left: { yaw: -90, pitch: 0 }, above: { yaw: -30, pitch: 70 }, learner: { yaw: -40, pitch: 35 } };
  function camera(yaw, pitch) {
    var ty = yaw * V.DEG, tp = pitch * V.DEG;
    function rz(v) { return [v[0] * Math.cos(ty) - v[1] * Math.sin(ty), v[0] * Math.sin(ty) + v[1] * Math.cos(ty), v[2]]; }
    var f = rz([0, -1, 0]), r = rz([1, 0, 0]), u = [0, 0, 1];
    f = V.rot(f, r, -tp); u = V.rot(u, r, -tp);
    return { f: f, r: r, u: u };
  }

  function Scene(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.yaw = -40; this.pitch = 35; this.zoom = 1.25;
    this.centre = [-6, 22, -112];
    if (!MESH) build();
    var self = this, drag = null;
    canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grabbing'); });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag) return;
      self.yaw = drag.yaw + (e.clientX - drag.x) * 0.5;
      self.pitch = Math.max(-85, Math.min(85, drag.pitch + (e.clientY - drag.y) * 0.4));
      self.draw();
    });
    function end() { drag = null; canvas.classList.remove('grabbing'); }
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); self.zoom = Math.max(0.5, Math.min(2.5, self.zoom * (e.deltaY < 0 ? 1.1 : 0.91))); self.draw(); }, { passive: false });
  }
  Scene.prototype.preset = function (name) { var p = PRESETS[name]; if (!p) return; this.yaw = p.yaw; this.pitch = p.pitch; this.draw(); };
  Scene.prototype.set = function (pose, echoCanvas, raster) { this.pose = pose; this.echo = echoCanvas; this.raster = raster; this.draw(); };

  /* the front of the abdominal wall as a wireframe */
  function wallLines() {
    var B = TEE.Body, P = B.P, lines = [], z, x;
    for (z = -210; z <= 20; z += 23) {
      var arc = [];
      for (x = P.X0 - 150; x <= P.X0 + 150; x += 10) { var y = B.skinY(x); if (y == null) continue; arc.push([x, y, z]); }
      lines.push(arc);
    }
    for (x = P.X0 - 150; x <= P.X0 + 150; x += 30) { var yy = B.skinY(x); if (yy == null) continue; lines.push([[x, yy, -210], [x, yy, 20]]); }
    // costal margin
    var cm = [];
    for (x = -150; x <= 150; x += 6) { var xx = P.X0 + x, y2 = B.skinY(xx); if (y2 == null) continue; cm.push([xx, y2 + 1, B.costalMargin(x)]); }
    lines.push(cm);
    return lines;
  }

  Scene.prototype.draw = function () {
    var cv = this.cv, ctx = this.ctx, dpr = G.devicePixelRatio || 1;
    var W = cv.clientWidth, Hh = cv.clientHeight;
    if (!W || !Hh) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, Hh);
    var cam = camera(this.yaw, this.pitch), sc = Math.min(W, Hh) / 300 * this.zoom, cx = W / 2, cy = Hh / 2, C = this.centre;
    function pr(p) { var d = V.sub(p, C); return [cx + V.dot(d, cam.r) * sc, cy - V.dot(d, cam.u) * sc, V.dot(d, cam.f)]; }
    function pd(v) { return [V.dot(v, cam.r) * sc, -V.dot(v, cam.u) * sc]; }
    var pose = this.pose;

    // abdominal wall wireframe, behind everything
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(150,140,120,0.35)'; ctx.lineWidth = 1;
    wallLines().forEach(function (ln) {
      ctx.beginPath(); ln.forEach(function (p, i) { var q = pr(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke();
    });

    // split triangles by side of imaging plane
    var mesh = MESH.concat(gastricMesh(TEE.TTE.position()));
    var back = [], front = [];
    var planeO = pose ? pose.tip : null, planeN = pose ? pose.N : null, sideCam = pose ? Math.sign(-V.dot(cam.f, planeN)) || 1 : 1;
    for (var i = 0; i < mesh.length; i++) {
      var t = mesh[i], z = V.dot(V.sub(t.m, C), cam.f);
      var s = pose ? V.dot(V.sub(t.m, planeO), planeN) * sideCam : -1;
      (s > 0 ? front : back).push({ t: t, z: z });
    }
    function paint(list, alpha) {
      list.sort(function (a, b) { return b.z - a.z; });
      for (var k = 0; k < list.length; k++) {
        var t = list[k].t, a = pr(t.v[0]), b = pr(t.v[1]), c = pr(t.v[2]);
        var lum = 0.55 + 0.45 * Math.abs(V.dot(t.n, cam.f));
        ctx.fillStyle = 'rgba(' + Math.round(t.c[0] * lum) + ',' + Math.round(t.c[1] * lum) + ',' + Math.round(t.c[2] * lum) + ',' + alpha + ')';
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill();
      }
    }
    paint(back, pose ? 0.5 : 0.6);

    if (pose) {
      // the imaging wedge, textured with the live image (raster coordinates are apex-based)
      var R = this.raster, img = this.echo, apex = pr(pose.apex || pose.tip), sL = pd(pose.L), sN = pd(pose.n);
      var ol = R ? TEE.Echo.outline(R, 24) : null;
      function outline() {
        if (!ol) return;
        ctx.beginPath();
        ol.forEach(function (q, k2) { var X = apex[0] + sL[0] * q[0] + sN[0] * q[1], Y = apex[1] + sL[1] * q[0] + sN[1] * q[1]; if (k2) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.closePath();
      }
      ctx.save();
      outline(); ctx.fillStyle = "rgba(10,12,16,0.62)"; ctx.fill(); ctx.clip();
      if (img && R) {
        var px = R.px, halfW = R.W * px / 2, yTop = R.yTop || 0;
        ctx.globalAlpha = 0.8;
        ctx.transform(sL[0] * px, sL[1] * px, sN[0] * px, sN[1] * px, apex[0] - sL[0] * halfW + sN[0] * yTop, apex[1] - sL[1] * halfW + sN[1] * yTop);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, R.W, R.H);
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255,196,64,0.95)'; ctx.lineWidth = 1.5; outline(); ctx.stroke();
      // the indicator-side dot, a third of the way down the wedge
      var side = TEE.TTE.convention() === 'cardiac' ? 1 : -1, half = R ? R.half : Math.PI / 4, rr = (R ? R.R : 0) + (R ? R.D : 120) * 0.35;
      var mx = Math.sin(half * 0.75) * rr * side, my = Math.cos(half * 0.75) * rr;
      ctx.fillStyle = 'rgba(255,196,64,1)';
      ctx.beginPath(); ctx.arc(apex[0] + sL[0] * mx + sN[0] * my, apex[1] + sL[1] * mx + sN[1] * my, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      paint(front, 0.28);

      // the probe: a short handle standing on the skin, curved face along the plane
      var base = V.sub(pose.tip, V.mul(pose.n, 2)), top = V.sub(base, V.mul(pose.n, 30));
      var q1 = pr(base), q2 = pr(top);
      ctx.strokeStyle = 'rgba(40,44,52,0.95)'; ctx.lineWidth = Math.max(3, 8 * sc);
      ctx.beginPath(); ctx.moveTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,196,64,0.95)'; ctx.lineWidth = Math.max(2, 3 * sc);
      ctx.beginPath();
      var Rp = pose.R || 0, hf = (pose.fov || 90) / 2 * V.DEG, ap = pose.apex || pose.tip;
      for (var k3 = 0; k3 <= 12; k3++) { var an = -hf + 2 * hf * k3 / 12, fp = Rp ? pr(V.add(ap, V.add(V.mul(pose.L, Math.sin(an) * Rp), V.mul(pose.n, Math.cos(an) * Rp - 2)))) : pr(V.add(base, V.mul(pose.L, (k3 / 12 - 0.5) * 28))); if (k3) ctx.lineTo(fp[0], fp[1]); else ctx.moveTo(fp[0], fp[1]); }
      ctx.stroke();
      var ind = pr(V.add(base, V.mul(pose.i, Rp ? Rp * Math.sin(hf) * 0.85 : 16)));
      ctx.fillStyle = 'rgba(255,196,64,1)'; ctx.beginPath(); ctx.arc(ind[0], ind[1], 3, 0, Math.PI * 2); ctx.fill();
    }

    // body axes gizmo
    var gx = 34, gy = Hh - 30, axes = [[[18, 0, 0], 'L', '#d9534f'], [[0, 18, 0], 'A', '#4a9a5a'], [[0, 0, 18], 'H', '#4a78c8']];
    ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    axes.forEach(function (ax) {
      var d = [V.dot(ax[0], cam.r), -V.dot(ax[0], cam.u)];
      ctx.strokeStyle = ax[2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + d[0], gy + d[1]); ctx.stroke();
      ctx.fillStyle = ax[2]; ctx.fillText(ax[1], gx + d[0] * 1.35, gy + d[1] * 1.35);
    });
  };

  TEE.Scene3D = { Scene: Scene, PRESETS: PRESETS, silhouette: silhouette, gastricMesh: gastricMesh, COLORS: COLORS };
})(typeof window !== 'undefined' ? window : globalThis);
