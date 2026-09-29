/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* qr.js — small QR code generator (byte mode, EC level L, versions 1–10) for the phone-probe
   pairing screen. Hand-rolled because the app ships no libraries; validated round-trip
   against an independent decoder in tools/test-link.js.
   Exposes TEE.QR = { matrix(text) → {size, get(x,y)}, draw(canvas, text, px) }. */
(function (G) {
  'use strict';
  var TEE = G.TEE || (G.TEE = {});

  // [version] → [total codewords, ec codewords per block, blocks in group1, data cw per g1 block, blocks g2, data cw g2]
  var TABLE = [null,
    [26, 7, 1, 19, 0, 0], [44, 10, 1, 34, 0, 0], [70, 15, 1, 55, 0, 0], [100, 20, 1, 80, 0, 0], [134, 26, 1, 108, 0, 0],
    [172, 18, 2, 68, 0, 0], [196, 20, 2, 78, 0, 0], [242, 24, 2, 97, 0, 0], [292, 30, 2, 116, 0, 0], [346, 18, 2, 68, 2, 69]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  // GF(256) tables
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function gmul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function genPoly(n) {
    var p = [1];
    for (var i = 0; i < n; i++) {
      var q = new Array(p.length + 1).fill(0);
      for (var j = 0; j < p.length; j++) { q[j] ^= gmul(p[j], EXP[i]); q[j + 1] ^= p[j]; }
      p = q;
    }
    return p;
  }
  function rs(data, n) {
    var g = genPoly(n), rem = new Array(n).fill(0);
    for (var i = 0; i < data.length; i++) {
      var f = data[i] ^ rem[0];
      rem.shift(); rem.push(0);
      if (f) for (var j = 0; j < n; j++) rem[j] ^= gmul(g[n - 1 - j], f);
    }
    return rem;
  }

  function bytesOf(text) {
    var out = [], i, c;
    for (i = 0; i < text.length; i++) {
      c = text.charCodeAt(i);
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else out.push(224 | c >> 12, 128 | (c >> 6) & 63, 128 | c & 63);
    }
    return out;
  }

  function matrix(text) {
    var data = bytesOf(text), v;
    for (v = 1; v <= 10; v++) {
      var cap = TABLE[v][2] * TABLE[v][3] + TABLE[v][4] * TABLE[v][5];
      if (cap - 2 >= data.length + (v > 9 ? 1 : 0)) break;   // mode 4b + count 8b (16b at v10) + data
    }
    if (v > 10) return null;
    var T = TABLE[v], dataCW = T[2] * T[3] + T[4] * T[5];
    // bit stream: mode 0100, count (8 bits v1–9, 16 bits v10), data, terminator, pad
    var bits = [], push = function (val, n) { for (var b = n - 1; b >= 0; b--) bits.push((val >> b) & 1); };
    push(4, 4); push(data.length, v <= 9 ? 8 : 16);
    for (var i = 0; i < data.length; i++) push(data[i], 8);
    for (i = 0; i < 4 && bits.length < dataCW * 8; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (i = 0; i < bits.length; i += 8) { var byte = 0; for (var b = 0; b < 8; b++) byte = byte << 1 | bits[i + b]; cw.push(byte); }
    for (i = 0; cw.length < dataCW; i++) cw.push(i % 2 ? 17 : 236);
    // split into blocks, compute EC, interleave
    var blocks = [], ecs = [], p = 0, bi;
    for (bi = 0; bi < T[2]; bi++) { blocks.push(cw.slice(p, p + T[3])); p += T[3]; }
    for (bi = 0; bi < T[4]; bi++) { blocks.push(cw.slice(p, p + T[5])); p += T[5]; }
    blocks.forEach(function (blk) { ecs.push(rs(blk, T[1])); });
    var seq = [], maxLen = Math.max(T[3], T[5]);
    for (i = 0; i < maxLen; i++) blocks.forEach(function (blk) { if (i < blk.length) seq.push(blk[i]); });
    for (i = 0; i < T[1]; i++) ecs.forEach(function (ec) { seq.push(ec[i]); });

    var N = 17 + 4 * v;
    var m = [], res = [];                                   // module value, reserved flag
    for (i = 0; i < N; i++) { m.push(new Uint8Array(N)); res.push(new Uint8Array(N)); }
    function set(x, y, val) { m[y][x] = val ? 1 : 0; res[y][x] = 1; }
    function finder(cx, cy) {
      for (var dy = -1; dy <= 7; dy++) for (var dx = -1; dx <= 7; dx++) {
        var x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        var on = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 &&
          (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
        set(x, y, on);
      }
    }
    finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
    ALIGN[v].forEach(function (cy) {
      ALIGN[v].forEach(function (cx) {
        if (res[cy][cx]) return;                            // overlaps a finder
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++)
          set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      });
    });
    for (i = 8; i < N - 8; i++) { if (!res[6][i]) set(i, 6, i % 2 === 0); if (!res[i][6]) set(6, i, i % 2 === 0); }
    set(8, N - 8, 1);                                       // dark module
    // reserve format areas
    for (i = 0; i < 9; i++) { if (!res[8][i]) res[8][i] = 1; if (!res[i][8]) res[i][8] = 1; }
    for (i = 0; i < 8; i++) { res[8][N - 1 - i] = 1; res[N - 1 - i][8] = 1; }
    if (v >= 7) for (i = 0; i < 6; i++) for (var j = 0; j < 3; j++) { res[i][N - 11 + j] = 1; res[N - 11 + j][i] = 1; }

    // place data, zig-zag from the right
    var bitsAll = [];
    seq.forEach(function (c) { for (var b = 7; b >= 0; b--) bitsAll.push((c >> b) & 1); });
    var idx = 0, col, row, up = true;
    for (col = N - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var r0 = 0; r0 < N; r0++) {
        row = up ? N - 1 - r0 : r0;
        for (var c0 = 0; c0 < 2; c0++) {
          var x = col - c0;
          if (res[row][x]) continue;
          m[row][x] = idx < bitsAll.length ? bitsAll[idx++] : 0;
        }
      }
      up = !up;
    }

    // choose mask by the standard penalty
    function maskBit(k, x, y) {
      switch (k) {
        case 0: return (x + y) % 2 === 0; case 1: return y % 2 === 0; case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0; case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
        case 5: return (x * y) % 2 + (x * y) % 3 === 0; case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
        default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
      }
    }
    function applyMask(k) {
      var out = [];
      for (var y = 0; y < N; y++) { out.push(new Uint8Array(N)); for (var x = 0; x < N; x++) out[y][x] = res[y][x] ? m[y][x] : (m[y][x] ^ (maskBit(k, x, y) ? 1 : 0)); }
      return out;
    }
    function penalty(g) {
      var s = 0, x, y, run, dark = 0;
      for (y = 0; y < N; y++) {                             // rows + cols runs
        for (x = 0, run = 1; x < N; x++) { dark += g[y][x]; if (x && g[y][x] === g[y][x - 1]) { if (++run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
        for (x = 0, run = 1; x < N; x++) { if (x && g[x][y] === g[x - 1][y]) { if (++run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
      }
      for (y = 0; y < N - 1; y++) for (x = 0; x < N - 1; x++)
        if (g[y][x] === g[y][x + 1] && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 1][x + 1]) s += 3;
      var pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], rev = pat.slice().reverse();
      for (y = 0; y < N; y++) for (x = 0; x + 11 <= N; x++) {
        var a = true, b = true, c = true, d = true;
        for (var k2 = 0; k2 < 11; k2++) {
          if (g[y][x + k2] !== pat[k2]) a = false; if (g[y][x + k2] !== rev[k2]) b = false;
          if (g[x + k2][y] !== pat[k2]) c = false; if (g[x + k2][y] !== rev[k2]) d = false;
        }
        s += 40 * ((a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) + (d ? 1 : 0));
      }
      var pct = dark * 100 / (N * N), dev = Math.floor(Math.abs(pct - 50) / 5);
      return s + dev * 10;
    }
    var best = null, bestScore = 1e9, bestK = 0;
    for (var k = 0; k < 8; k++) { var g = applyMask(k), sc = penalty(g); if (sc < bestScore) { bestScore = sc; best = g; bestK = k; } }

    // format info (EC L = 01, mask k): BCH(15,5), masked with 0x5412
    var fmt = (1 << 3 | bestK) << 10, gpoly = 0x537;
    var r = fmt;
    for (i = 14; i >= 10; i--) if (r >> i & 1) r ^= gpoly << (i - 10);
    fmt = ((fmt | r) ^ 0x5412) & 0x7fff;
    function fbit(i2) { return fmt >> i2 & 1; }
    for (i = 0; i < 6; i++) best[8][i] = fbit(14 - i);      // around the top-left finder
    best[8][7] = fbit(8); best[8][8] = fbit(7); best[7][8] = fbit(6);
    for (i = 0; i < 6; i++) best[5 - i][8] = fbit(5 - i);
    for (i = 0; i < 7; i++) best[N - 1 - i][8] = fbit(14 - i);  // second copy
    for (i = 0; i < 8; i++) best[8][N - 8 + i] = fbit(7 - i);
    best[N - 8][8] = 1;                                     // dark module survives masking
    if (v >= 7) {                                           // version info BCH(18,6)
      var vi = v << 12, r2 = vi;
      for (i = 17; i >= 12; i--) if (r2 >> i & 1) r2 ^= 0x1f25 << (i - 12);
      vi |= r2;
      for (i = 0; i < 18; i++) {
        var bit = vi >> i & 1, a2 = Math.floor(i / 3), b2 = N - 11 + i % 3;
        best[a2][b2] = bit; best[b2][a2] = bit;
      }
    }
    return { size: N, version: v, mask: bestK, get: function (x, y) { return best[y][x] === 1; } };
  }

  function draw(canvas, text, pxPerModule) {
    var q = matrix(text);
    if (!q) return null;
    var px = pxPerModule || 4, quiet = 4, S = (q.size + quiet * 2) * px;
    canvas.width = S; canvas.height = S;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#000';
    for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++)
      if (q.get(x, y)) ctx.fillRect((x + quiet) * px, (y + quiet) * px, px, px);
    return q;
  }

  TEE.QR = { matrix: matrix, draw: draw };
})(typeof window !== 'undefined' ? window : globalThis);
