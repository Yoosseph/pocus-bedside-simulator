/* echo.js — 2D echo sector: rasterise the imaging plane through the anatomy.
   © 2026 POCUS Bedside Simulator contributors

   raster(pose, depthMM, px) samples a 90° sector (apex at the probe face) and returns
   per-pixel material codes plus per-structure pixel counts and centroids. The same
   raster feeds the picture, the labels and the scoring engine.
   draw(ctx, raster, opts) paints it to a canvas.
   Exposes TEE.Echo. */
(function (G) {
  'use strict';
  var TEE = G.TEE, A = TEE.Anatomy, MAT = A.MAT;
  var HALF = Math.PI / 4;

  /* Acoustic blocking pre-pass. March each scan-line angle from the sector apex and record
     the first depth at which lung air or bone is met. Everything deeper is shadow: it is not
     merely dark, it is NOT SEEN, so it is excluded from the structure areas that drive
     scoring. Finding a clear window is therefore part of the skill being scored. */
  function blockScan(pose, D, nb, step) {
    var o = pose.tip, n = pose.n, L = pose.L;
    var d = new Float64Array(nb), k = new Uint8Array(nb), b, t;
    for (b = 0; b < nb; b++) {
      var ang = -HALF + (b / (nb - 1)) * 2 * HALF, sa = Math.sin(ang), ca = Math.cos(ang);
      d[b] = D + 1;
      for (t = 1.5; t < D; t += step) {
        var xx = sa * t, yy = ca * t;
        var m = A.classify(o[0] + n[0] * yy + L[0] * xx, o[1] + n[1] * yy + L[1] * xx,
          o[2] + n[2] * yy + L[2] * xx) >> 8;
        if (m === MAT.AIR || m === MAT.BONE) { d[b] = t; k[b] = m === MAT.AIR ? 1 : 2; break; }
      }
    }
    return { d: d, k: k, nb: nb };
  }

  /* rasterBegin/rasterRows split the raster into row bands so a high-detail pass can run
     asynchronously without freezing the page. raster() below is the same synchronous whole
     as before — begin + all rows — so every headless tool sees identical numbers. */
  function rasterBegin(pose, depthMM, px, opt) {
    opt = opt || {};
    var D = depthMM, W = Math.ceil(2 * D * Math.sin(HALF) / px) + 1, Hh = Math.ceil(D / px) + 1;
    var blk = opt.noBlock ? null : blockScan(pose, D, opt.bins || 161, opt.step || 1);
    var codes = new Uint16Array(W * Hh), inS = new Uint8Array(W * Hh);
    var nS = A.SIDS.length, cnt = new Float64Array(nS), sx = new Float64Array(nS), sy = new Float64Array(nS);
    var act = A.cull(pose.tip, pose.N, px);
    return { W: W, H: Hh, px: px, D: D, codes: codes, inS: inS, cnt: cnt, sx: sx, sy: sy, pose: pose, blk: blk, act: act,
      binIdx: opt.keepBins && blk ? new Uint16Array(W * Hh) : null };
  }
  function rasterRows(r, j0, j1) {
    var SHAD = MAT.SHADOW * 256 + A.SIDX.SHADOW, SURF = 2.5;
    var W = r.W, px = r.px, D = r.D, blk = r.blk, codes = r.codes, inS = r.inS, cnt = r.cnt, sxA = r.sx, syA = r.sy;
    var pose = r.pose, o = pose.tip, n = pose.n, L = pose.L, act = r.act;
    var halfW = W * px / 2, D2 = D * D, i, j;
    if (j1 > r.H) j1 = r.H;
    for (j = j0; j < j1; j++) {
      var y = (j + 0.5) * px;
      var bx = o[0] + n[0] * y, by = o[1] + n[1] * y, bz = o[2] + n[2] * y;
      for (i = 0; i < W; i++) {
        var x = (i + 0.5) * px - halfW;
        if (x > y || -x > y || x * x + y * y > D2) continue;
        var k = j * W + i;
        inS[k] = 1;
        var c;
        if (blk) {
          var bi = Math.round((Math.atan2(x, y) + HALF) / (2 * HALF) * (blk.nb - 1));
          if (bi < 0) bi = 0; else if (bi >= blk.nb) bi = blk.nb - 1;
          if (r.binIdx) r.binIdx[k] = bi;
          var bd = blk.d[bi];
          if (Math.sqrt(x * x + y * y) > bd + SURF) { codes[k] = SHAD; cnt[SHAD & 255]++; continue; }   // counted, so blockedFraction() can see it
        }
        c = A.classify(bx + L[0] * x, by + L[1] * x, bz + L[2] * x, act);
        codes[k] = c;
        if (c) { var s = c & 255; cnt[s]++; sxA[s] += x; syA[s] += y; }
      }
    }
  }
  function raster(pose, depthMM, px, opt) {
    var r = rasterBegin(pose, depthMM, px, opt);
    rasterRows(r, 0, r.H);
    return r;
  }

  /* Refinement pass for the 4× image: r has half the pixel size of r2 (same pose, depth).
     A pixel deep inside a uniform region of the 2× raster keeps that code without another
     classify() — only pixels near a material boundary (where the 3×3 coarse neighbourhood
     disagrees) pay the full classification, which is what makes 4× affordable. Display-only:
     the scoring rasters never come through here. The bin index for each pixel is found with
     an arctan lookup table (max error well under one bin) and kept for the shader. */
  var ATAN = null;
  function atanLUT() {
    ATAN = new Float64Array(4098);
    for (var i = 0; i <= 4097; i++) ATAN[i] = Math.atan((i / 2048) - 1);
    return ATAN;
  }
  function rasterRefineRows(r, r2, j0, j1) {
    var SHAD = MAT.SHADOW * 256 + A.SIDX.SHADOW, SURF = 2.5;
    var W = r.W, px = r.px, D = r.D, blk = r.blk, codes = r.codes, inS = r.inS, cnt = r.cnt, sxA = r.sx, syA = r.sy;
    var pose = r.pose, o = pose.tip, n = pose.n, L = pose.L, act = r.act;
    var halfW = W * px / 2, D2 = D * D;
    var W2 = r2.W, H2 = r2.H, codes2 = r2.codes, inS2 = r2.inS, px2 = r2.px, halfW2 = W2 * px2 / 2;
    var at = ATAN || atanLUT(), nb1 = blk ? blk.nb - 1 : 0, aScale = nb1 / (2 * HALF);
    if (j1 > r.H) j1 = r.H;
    for (var j = j0; j < j1; j++) {
      var y = (j + 0.5) * px;
      var bx = o[0] + n[0] * y, by = o[1] + n[1] * y, bz = o[2] + n[2] * y;
      var j2 = Math.floor(y / px2);
      for (var i = 0; i < W; i++) {
        var x = (i + 0.5) * px - halfW;
        if (x > y || -x > y || x * x + y * y > D2) continue;
        var k = j * W + i;
        inS[k] = 1;
        if (blk) {
          var ti = ((x / y) + 1) * 2048;                       // atan via LUT: |err| ≪ one bin
          var bi = Math.round((at[ti < 0 ? 0 : ti > 4096 ? 4096 : Math.round(ti)] + HALF) * aScale);
          if (bi < 0) bi = 0; else if (bi > nb1) bi = nb1;
          if (r.binIdx) r.binIdx[k] = bi;
          var bd = blk.d[bi] + SURF;
          if (x * x + y * y > bd * bd) { codes[k] = SHAD; cnt[SHAD & 255]++; continue; }
        }
        // coarse 3×3 neighbourhood uniform → keep its code; anything near a boundary is re-classified
        var i2 = Math.floor((x + halfW2) / px2), c2 = -1;
        if (i2 > 0 && i2 < W2 - 1 && j2 > 0 && j2 < H2 - 1) {
          c2 = codes2[j2 * W2 + i2];
          for (var dj = -1; dj <= 1 && c2 >= 0; dj++) for (var di = -1; di <= 1; di++) {
            var k2 = (j2 + dj) * W2 + (i2 + di);
            if (!inS2[k2] || codes2[k2] !== c2) { c2 = -1; break; }
          }
        }
        var c = (c2 >= 0 && c2 !== SHAD) ? c2
          : A.classify(bx + L[0] * x, by + L[1] * x, bz + L[2] * x, act);
        codes[k] = c;
        if (c) { var s = c & 255; cnt[s]++; sxA[s] += x; syA[s] += y; }
      }
    }
  }

  /* area (cm²) of each named structure in the sector; outflow funnels fold into their chambers */
  var FOLD = { LAFUN: 'LA', RAFUN: 'RA' };
  function areas(r) {
    var out = {}, a = r.px * r.px / 100;
    for (var s = 1; s < A.SIDS.length; s++) {
      if (!r.cnt[s]) continue;
      var name = FOLD[A.SIDS[s]] || A.SIDS[s];
      out[name] = (out[name] || 0) + r.cnt[s] * a;
    }
    return out;
  }

  /* label anchors: centroid snapped to the nearest pixel that belongs to the structure */
  var LABELLED = ['LV', 'RV', 'LA', 'RA', 'AOROOT', 'AOASC', 'ARCH', 'DAO', 'MPA', 'RPA', 'LPA', 'IVC', 'HEPV', 'CS', 'SPINE',
    'LUPV', 'LLPV', 'RUPV', 'RLPV', 'LVOT', 'RVOT', 'MV', 'TV', 'AV', 'PV', 'PAPAL', 'PAPPM', 'IVS', 'LIVER'];
  function labels(r, minCm2) {
    var res = [], a = r.px * r.px / 100, halfW = r.W * r.px / 2;
    LABELLED.forEach(function (sid) {
      var s = A.SIDX[sid]; if (s == null) return;
      var c = r.cnt[s], f = FOLD_REV[sid];
      var sxv = r.sx[s], syv = r.sy[s];
      if (f != null) { c += r.cnt[f]; sxv += r.sx[f]; syv += r.sy[f]; }
      var min = (sid === 'MV' || sid === 'TV' || sid === 'AV' || sid === 'PV') ? 0.08 : (minCm2 || 0.5);
      if (c * a < min) return;
      var cx = sxv / c, cy = syv / c;
      // snap
      var gi = Math.round((cx + halfW) / r.px - 0.5), gj = Math.round(cy / r.px - 0.5), best = null, bd = 1e9;
      for (var rad = 0; rad < 60 && !best; rad += 2) {
        for (var dj = -rad; dj <= rad; dj += 1) for (var di = -rad; di <= rad; di += 1) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== rad && rad) continue;
          var ii = gi + di, jj = gj + dj; if (ii < 0 || jj < 0 || ii >= r.W || jj >= r.H) continue;
          var code = r.codes[jj * r.W + ii] & 255;
          if (code === s || code === f) { var d = di * di + dj * dj; if (d < bd) { bd = d; best = [ii, jj]; } }
        }
      }
      if (!best) return;
      res.push({ sid: sid, name: A.NAMES[sid], x: (best[0] + 0.5) * r.px - halfW, y: (best[1] + 0.5) * r.px, area: c * a });
    });
    return res;
  }
  var FOLD_REV = {};
  FOLD_REV.LA = A.SIDX.LAFUN; FOLD_REV.RA = A.SIDX.RAFUN;

  /* ---------- picture ---------- */
  var BASE = []; BASE[MAT.BG] = 0.075; BASE[MAT.BLOOD] = 0.012; BASE[MAT.MYO] = 0.47; BASE[MAT.WALL] = 0.58;
  BASE[MAT.VALVE] = 0.97; BASE[MAT.PERI] = 0.85; BASE[MAT.PAP] = 0.52; BASE[MAT.LIVER] = 0.3;
  BASE[MAT.AIR] = 0.98; BASE[MAT.BONE] = 0.95; BASE[MAT.SOFT] = 0.34; BASE[MAT.DIAPH] = 0.82; BASE[MAT.SHADOW] = 0.02; BASE[MAT.RFAT] = 0.5;
  var TEX = []; TEX[MAT.BG] = 0.5; TEX[MAT.BLOOD] = 0.6; TEX[MAT.MYO] = 0.28; TEX[MAT.WALL] = 0.2; TEX[MAT.VALVE] = 0.05;
  TEX[MAT.PERI] = 0.15; TEX[MAT.PAP] = 0.25; TEX[MAT.LIVER] = 0.35;
  TEX[MAT.AIR] = 0.08; TEX[MAT.BONE] = 0.1; TEX[MAT.SOFT] = 0.42; TEX[MAT.DIAPH] = 0.18; TEX[MAT.SHADOW] = 0.5; TEX[MAT.RFAT] = 0.45;

  function hash3(x, y, z) {
    var h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) & 1023) / 511.5 - 1;
  }

  /* smooth value noise (trilinear), range about −1..1 */
  function vnoise(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    var a = hash3(xi, yi, zi), b = hash3(xi + 1, yi, zi), c = hash3(xi, yi + 1, zi), d = hash3(xi + 1, yi + 1, zi);
    var e = hash3(xi, yi, zi + 1), f = hash3(xi + 1, yi, zi + 1), g = hash3(xi, yi + 1, zi + 1), h = hash3(xi + 1, yi + 1, zi + 1);
    var x1 = a + (b - a) * fx, x2 = c + (d - c) * fx, x3 = e + (f - e) * fx, x4 = g + (h - g) * fx;
    var y1 = x1 + (x2 - x1) * fy, y2 = x3 + (x4 - x3) * fy;
    return y1 + (y2 - y1) * fz;
  }

  /* intensity image (Uint8ClampedArray RGBA, W×H).
     shadeRows paints a row band into a caller-held buffer, so the high-detail pass can be
     spread over several timeslices; shade() is the original synchronous whole.
     opt.noiseGrid (pixels ≥ 2) samples the speckle noise on a coarse grid and interpolates —
     visually identical at sub-half-millimetre pixel sizes, several times cheaper. */
  var POW = null;
  function powLUT() {                              // Math.pow(v, .85)*255 tabulated for the HD pass
    POW = new Float64Array(4098);
    for (var i = 0; i <= 4097; i++) POW[i] = Math.pow(i / 2730.6667, 0.85) * 255;
    return POW;
  }
  function shadeRows(r, img, j0, j1, gain, opt) {
    var W = r.W, p = r.pose, o = p.tip, n = p.n, L = p.L;
    var halfW = W * r.px / 2, g = gain == null ? 1 : gain;
    var grid = opt && opt.noiseGrid >= 2 ? Math.round(opt.noiseGrid) : 0;
    var pw = grid ? (POW || powLUT()) : null, binIdx = grid ? r.binIdx : null;
    var gw = 0, rowA = null, rowB = null;
    if (grid) gw = Math.floor(W / grid) + 2;
    function noiseRow(j) {                       // world-space speckle sampled every `grid` pixels
      var out = new Float64Array(gw), y = (j + 0.5) * r.px;
      for (var gi = 0; gi < gw; gi++) {
        var x = (gi * grid + 0.5) * r.px - halfW;
        var wx = o[0] + n[0] * y + L[0] * x, wy = o[1] + n[1] * y + L[1] * x, wz = o[2] + n[2] * y + L[2] * x;
        out[gi] = vnoise(wx / 1.4, wy / 1.4, wz / 1.4) * 0.7 + vnoise(wx / 3.7 + 17, wy / 3.7, wz / 3.7) * 0.5;
      }
      return out;
    }
    if (j1 > r.H) j1 = r.H;
    for (var j = j0; j < j1; j++) {
      var y = (j + 0.5) * r.px, att = 1.05 - 0.4 * (y / r.D);
      var fy = 0;
      if (grid) {                                // rows j and j+grid bracket this row band
        var jg = Math.floor(j / grid) * grid;
        if (!rowA || rowA.j !== jg) { rowA = noiseRow(jg); rowA.j = jg; rowB = null; }
        if (!rowB) { rowB = noiseRow(jg + grid); rowB.j = jg + grid; }
        fy = (j - jg) / grid;
      }
      for (var i = 0; i < W; i++) {
        var k = j * W + i, q = k * 4;
        if (!r.inS[k]) { img[q + 3] = 0; continue; }
        var x = (i + 0.5) * r.px - halfW, c = r.codes[k], m = c >> 8;
        var tx;
        if (grid) {
          var gi2 = i / grid, g0 = Math.floor(gi2), fx = gi2 - g0;
          var a = rowA[g0] + (rowA[g0 + 1] - rowA[g0]) * fx;
          var b = rowB[g0] + (rowB[g0 + 1] - rowB[g0]) * fx;
          tx = a + (b - a) * fy;
        } else {
          var wx2 = o[0] + n[0] * y + L[0] * x, wy2 = o[1] + n[1] * y + L[1] * x, wz2 = o[2] + n[2] * y + L[2] * x;
          tx = vnoise(wx2 / 1.4, wy2 / 1.4, wz2 / 1.4) * 0.7 + vnoise(wx2 / 3.7 + 17, wy2 / 3.7, wz2 / 3.7) * 0.5;
        }
        var v = BASE[m] * (1 + TEX[m] * tx);
        if (m === MAT.BLOOD) v = 0.012 + 0.012 * tx;
        if (m === MAT.SHADOW && r.blk) {                                 // reverberation / clean shadow
          var bi2;
          if (binIdx) bi2 = binIdx[k];
          else {
            bi2 = Math.round((Math.atan2(x, y) + HALF) / (2 * HALF) * (r.blk.nb - 1));
            if (bi2 < 0) bi2 = 0; else if (bi2 >= r.blk.nb) bi2 = r.blk.nb - 1;
          }
          if (r.blk.k[bi2] === 1) {                                       // air: A-lines at multiples
            var rr = Math.sqrt(x * x + y * y) / r.blk.d[bi2], nn = Math.round(rr);
            if (nn >= 2 && Math.abs(rr - nn) * r.blk.d[bi2] < 1.3) v = 0.34 / nn;
          }
        }
        if (y < 2.5) v = Math.max(v, 0.5 - y * 0.1);                    // transducer contact
        var edge = Math.abs(x) / y; if (edge > 0.92) v *= 1 - (edge - 0.92) * 5;
        v = Math.max(0, v * att * g);
        var gv;
        if (pw) { var vi = v * 2730.6667; if (vi > 4096) vi = 4096; var v0 = vi | 0; gv = pw[v0] + (pw[v0 + 1] - pw[v0]) * (vi - v0); }
        else gv = Math.pow(v, 0.85) * 255;
        img[q] = gv; img[q + 1] = gv * 0.985; img[q + 2] = gv * 0.95; img[q + 3] = 255;
      }
    }
    return img;
  }
  function shade(r, gain) { return shadeRows(r, new Uint8ClampedArray(r.W * r.H * 4), 0, r.H, gain); }

  TEE.Echo = { raster: raster, rasterBegin: rasterBegin, rasterRows: rasterRows, rasterRefineRows: rasterRefineRows,
    areas: areas, labels: labels, shade: shade, shadeRows: shadeRows, HALF: HALF };
})(typeof window !== 'undefined' ? window : globalThis);
