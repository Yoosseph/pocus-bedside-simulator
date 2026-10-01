/* Renal-GU POCUS Simulator — © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
(function (_d) {
'use strict';
var Z$ = _d.Z$ || (_d.Z$ = {});
Z$.ENGINE = { version: '2026-09-23.2', files: ['vec', 'anatomy', 'body', 'echo', 'tte'], since: '' };
var V = {
v: function (x, y, z) { return [x, y, z]; },
add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
mul: function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
cross: function (a, b) {
return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
},
len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
norm: function (a) { var l = V.len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
lerp: function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; },
 
comb: function (a, b, s, c, t) {
return [a[0] + b[0] * s + c[0] * t, a[1] + b[1] * s + c[1] * t, a[2] + b[2] * s + c[2] * t];
},
 
perp: function (a, n) { var d = V.dot(a, n); return V.norm([a[0] - n[0] * d, a[1] - n[1] * d, a[2] - n[2] * d]); },
 
rot: function (a, k, th) {
var c = Math.cos(th), s = Math.sin(th), d = V.dot(k, a) * (1 - c), x = V.cross(k, a);
return [a[0] * c + x[0] * s + k[0] * d, a[1] * c + x[1] * s + k[1] * d, a[2] * c + x[2] * s + k[2] * d];
},
angle: function (a, b) {
var d = V.dot(V.norm(a), V.norm(b));
return Math.acos(Math.max(-1, Math.min(1, d)));
},
 
frame: function (a, hint) {
var e1 = V.norm(a), e2 = V.perp(hint, e1), _hJ = V.cross(e1, e2);
return [e1, e2, _hJ];
},
DEG: Math.PI / 180
};
Z$.V = V;
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V;
 
var U = V.norm([0.576, 0.754, -0.314]);  
var LH = V.norm(V.cross([0, 0, -1], U));  
var TH = V.cross(LH, U);  
function H(a, l, h) { return [a * U[0] + l * LH[0] + h * TH[0], a * U[1] + l * LH[1] + h * TH[1], a * U[2] + l * LH[2] + h * TH[2]]; }
function Hd(a, l, h) { return V.norm(H(a, l, h)); }
 
function ell(c, _hI, e1, r) {  
var a0 = V.norm(_hI), _aC = V.perp(e1, a0), _aW = V.cross(a0, _aC);
return { t: 'E', c: c, ax: [a0, _aC, _aW], r: r, br: Math.max(r[0], r[1], r[2]) };
}
function _bz(E, w) { return ell(E.c, E.ax[0], E.ax[1], [E.r[0] + w, E.r[1] + w, E.r[2] + w]); }
function _3(pts, rads) {  
var segs = [], i, _j = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (i = 0; i < pts.length - 1; i++) {
var a = pts[i], b = pts[i + 1], d = V.sub(b, a), L2 = V.dot(d, d);
var mid = V.lerp(a, b, 0.5), _A = Math.max(rads[i], rads[i + 1]);
segs.push({ a: a, d: d, L2: L2, r0: rads[i], r1: rads[i + 1], m: mid, br: Math.sqrt(L2) / 2 + _A });
}
pts.forEach(function (p, k) { for (var j = 0; j < 3; j++) { _j[j] = Math.min(_j[j], p[j] - rads[k]); hi[j] = Math.max(hi[j], p[j] + rads[k]); } });
var c = V.lerp(_j, hi, 0.5);
return { t: 'T', pts: pts, rads: rads, segs: segs, c: c, br: V.len(V.sub(hi, _j)) / 2 };
}
function _jH(T, w) { return _3(T.pts, T.rads.map(function (r) { return r + w; })); }
 
function spline(_6, n) {
var out = [], i, k;
for (i = 0; i < _6.length - 1; i++) {
var _H = _6[Math.max(0, i - 1)], _d1 = _6[i], _d2 = _6[i + 1], _bO = _6[Math.min(_6.length - 1, i + 2)];
for (k = 0; k < n; k++) {
var t = k / n, _br = t * t, _eu = _br * t, _b = [];
for (var j = 0; j < 3; j++) {
_b[j] = 0.5 * ((2 * _d1[j]) + (-_H[j] + _d2[j]) * t + (2 * _H[j] - 5 * _d1[j] + 4 * _d2[j] - _bO[j]) * _br + (-_H[j] + 3 * _d1[j] - 3 * _d2[j] + _bO[j]) * _eu);
}
out.push(_b);
}
}
out.push(_6[_6.length - 1]);
return out;
}
function _bj(E, x, y, z) {
var _c = x - E.c[0], dy = y - E.c[1], _i = z - E.c[2], a = E.ax;
var _9 = (_c * a[0][0] + dy * a[0][1] + _i * a[0][2]) / E.r[0];
var _aa = (_c * a[1][0] + dy * a[1][1] + _i * a[1][2]) / E.r[1];
var _R = (_c * a[2][0] + dy * a[2][1] + _i * a[2][2]) / E.r[2];
return _9 * _9 + _aa * _aa + _R * _R <= 1;
}
function _if(T, x, y, z) {
var s = T.segs;
for (var i = 0; i < s.length; i++) {
var g = s[i], _aj = x - g.m[0], my = y - g.m[1], _aL = z - g.m[2];
if (_aj * _aj + my * my + _aL * _aL > g.br * g.br) continue;
var px = x - g.a[0], _h = y - g.a[1], _u = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _u * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _n = px - g.d[0] * t, _r = _h - g.d[1] * t, _D = _u - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
if (_n * _n + _r * _r + _D * _D <= r * r) return true;
}
return false;
}
function inside(S, x, y, z) { return S.t === 'E' ? _bj(S, x, y, z) : _if(S, x, y, z); }
function _jG(T, x, y, z) {
var s = T.segs, best = 1e9;
for (var i = 0; i < s.length; i++) {
var g = s[i], _aj = x - g.m[0], my = y - g.m[1], _aL = z - g.m[2];
if (_aj * _aj + my * my + _aL * _aL > g.br * g.br) continue;
var px = x - g.a[0], _h = y - g.a[1], _u = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _u * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _n = px - g.d[0] * t, _r = _h - g.d[1] * t, _D = _u - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
var d = Math.sqrt(_n * _n + _r * _r + _D * _D) - r;
if (d < best) best = d;
}
return best;
}
 
var M = [0, 0, 0];
var APEX = H(82, 0, 0);
var MV_RIDGE = Hd(0, 0.5, 0.866);  
var A0 = H(-3, -12, 19);  
var AR = Hd(-0.196, -0.63, 0.75);  
var TVC = H(6, -46, -2);  
var PVC = H(11, -2, 43);  
var LA_C = H(-26, -2, 14), RA_C = H(-8, -26, -2);
var SVC_J = H(-11, -28, 15), SVC_U = V.add(SVC_J, [-4, -5, 40]), _jT = V.add(SVC_J, [-6, -8, 80]);
var IVC_J = H(-8, -27, -19), IVC_D = V.add(IVC_J, [0, -14, -30]), _ih = V.add(IVC_J, [2, -30, -70]);
var _bP = V.norm([0.3, -0.55, 0.78]);
var PA_BIF = V.add(PVC, V.mul(_bP, 34));
 
var parts = [];
function part(_b) { _b.i = parts.length; parts.push(_b); return _b; }
 
 
var _hA = V.lerp(TVC, IVC_J, 0.38);
part({ sid: 'CS', cav: _3([H(4, 24, -4), H(1, 14, -14), H(-1, 2, -18), _hA], [4, 4.2, 4.2, 4.5]), w: 1.3, conn: ['RA'] });
 
var _dh = [V.add(A0, V.mul(AR, -6)), A0, V.add(A0, V.mul(AR, 10)), V.add(A0, V.mul(AR, 23)),
[-27, 28, 62], [-22, 20, 86], [-8, 0, 99], [5, -25, 101], [7, -45, 88], [-1, -56, 64],
[-7, -58, 20], [-6, -57, -40], [-4, -46, -95], [2, -40, -130], [8, -41, -165], [8, -41, -215]];
var _b8 = [9.5, 11.5, 15.5, 12.8, 14, 13.5, 13, 12.5, 12, 11.5, 11, 11, 11, 10.5, 10, 9.5];
var _aY = spline(_dh, 6), _bb = [];
(function () {  
var n = 6;
for (var i = 0; i < _aY.length; i++) { var k = Math.min(_dh.length - 1, Math.floor(i / n)), f = (i % n) / n; _bb.push(k >= _dh.length - 1 ? _b8[k] : _b8[k] + (_b8[k + 1] - _b8[k]) * f); }
})();
 
function sub(pts, r, i0, _bh) { return _3(pts.slice(i0, _bh + 1), r.slice(i0, _bh + 1)); }
var _hc = sub(_aY, _bb, 0, 18), _g9 = sub(_aY, _bb, 18, 30), _g8 = sub(_aY, _bb, 30, 54), _ha = sub(_aY, _bb, 54, _aY.length - 1);
part({ sid: 'AOROOT', cav: _hc, w: 2.2, conn: ['LVOT', 'AOASC'] });
part({ sid: 'AOASC', cav: _g9, w: 2.2, conn: ['AOROOT', 'ARCH'] });
part({ sid: 'ARCH', cav: _g8, w: 2.2, conn: ['AOASC', 'DAO'] });
part({ sid: 'DAO', cav: _ha, w: 2.4, conn: ['ARCH'] });
 
var _jS = H(20, -24, 18);
part({ sid: 'MPA', cav: _3([V.add(PVC, V.mul(_bP, -4)), PVC, V.add(PVC, V.mul(_bP, 18)), PA_BIF], [10.5, 11, 12.5, 12]), w: 2, conn: ['RVOT', 'RPA', 'LPA'] });
part({ sid: 'RPA', cav: _3(spline([PA_BIF, [-4, -12, 64], [-28, -17, 61], [-52, -16, 57]], 4), [9, 8.5, 8, 7.5, 7.5, 7.5, 7.5, 7, 7, 7, 7, 7, 7]), w: 1.8, conn: ['MPA'] });
part({ sid: 'LPA', cav: _3(spline([PA_BIF, [38, -12, 62], [52, -28, 52]], 4), [9, 8.5, 8, 8, 7.5, 7.5, 7, 7, 7]), w: 1.8, conn: ['MPA'] });
 
 
part({ sid: 'IVC', cav: _3([V.add(IVC_J, [0, 0, 4]), IVC_J, IVC_D, _ih, [-36, -20, -120], [-38, -18, -165], [-38, -18, -215]], [9.5, 10, 10, 9.5, 9.5, 9, 9]), w: 1.6, conn: ['RA'] });
 
function vein(sid, a, l, h, d, len) {
var dir = V.norm(d), _b = V.add(H(a, l, h), V.mul(dir, 11)), e = V.add(_b, V.mul(dir, len));
return part({ sid: sid, cav: _3([_b, V.add(_b, V.mul(dir, len * 0.5)), e], [7, 6.5, 6]), w: 1.4, conn: ['LA'] });
}
vein('LUPV', -30, 19, 16, V.add(V.mul(U, -0.3), V.add(V.mul(LH, 0.8), V.mul(TH, 0.5))), 32);
vein('LLPV', -32, 20, -6, V.add(V.mul(U, -0.35), V.add(V.mul(LH, 0.85), V.mul(TH, -0.3))), 30);
vein('RUPV', -34, -12, 16, V.add(V.mul(U, -0.7), V.add(V.mul(LH, -0.55), V.mul(TH, 0.35))), 32);
vein('RLPV', -36, -10, -6, V.add(V.mul(U, -0.75), V.add(V.mul(LH, -0.5), V.mul(TH, -0.3))), 30);
var _fO = Hd(0.8, 0.12, 0.6), _il = V.add(H(-12, 6, 20), V.mul(_fO, 10));
 
 
 
var _gA = ell(H(28, -33, 6), U, LH, [46, 31, 29]);
 
part({ sid: 'LVOT', cav: _3([H(15, -8, 10), H(7, -10, 14), V.add(A0, V.mul(AR, -5))], [9, 10, 10]), w: 2.5, conn: ['LV', 'AOROOT'] });
part({ sid: 'RVOT', cav: _3(spline([H(18, -28, 10), H(16, -24, 20), H(14, -17, 30), V.add(PVC, V.mul(_bP, -4))], 5),
[30, 28, 26, 24, 22, 20.5, 19, 18, 17, 16, 15, 14.4, 13.8, 13.2, 12.6, 12]), w: 4.5, conn: ['RV', 'MPA'] });
 
part({ sid: 'LAFUN', cav: _3([LA_C, H(-2, 1, 0)], [16, 14]), w: 2.5, conn: ['LA', 'LV'], clip: { p: [0, 0, 0], n: V.mul(U, -1) } });
part({ sid: 'RAFUN', cav: _3([RA_C, TVC], [15, 14]), w: 2.5, conn: ['RA', 'RV'], clip: { p: TVC, n: V.mul(U, -1) } });
 
var _fV = ell(H(30, 0, 0), U, LH, [52, 24, 24]);
var _dT = ell(H(30, 0, 0), U, LH, [61, 33, 33]);
part({ sid: 'LV', cav: _fV, out: _dT, conn: ['LAFUN', 'LVOT'], clip: { p: [0, 0, 0], n: U }, wallSid: 'LVMYO' });
part({ sid: 'RV', cav: _gA, out: _bz(_gA, 4.5), conn: ['RAFUN', 'RVOT'], clip: { p: TVC, n: U }, wallSid: 'RVMYO' });
 
var _ik = ell(LA_C, U, LH, [17, 22, 22]);
part({ sid: 'LA', cav: _ik, w: 2.5, conn: ['LAFUN', 'LAA', 'LUPV', 'LLPV', 'RUPV', 'RLPV'] });
var _i5 = ell(RA_C, U, LH, [14, 15, 19]);
part({ sid: 'RA', cav: _i5, w: 2.5, conn: ['RAFUN', 'SVC', 'IVC'] });
 
var bySid = {};
parts.forEach(function (p) { bySid[p.sid] = p; });
parts.forEach(function (p) {
if (!p.out) { p.out = p.cav.t === 'E' ? _bz(p.cav, p.w) : _jH(p.cav, p.w); if (p.cav.t === 'T') p.tubeW = p.w; }
p.connMask = 0;
p.conn.forEach(function (s) { if (bySid[s]) p.connMask |= (1 << bySid[s].i); });
p.connMask |= (1 << p.i);
p.c = p.out.c; p.br = p.out.br;
});
 
var paps = [
{ sid: 'PAPAL', e: ell(H(52, 11, 11), U, LH, [13, 6.5, 6.5]) },  
{ sid: 'PAPPM', e: ell(H(50, -6, -14), U, LH, [13, 6.5, 6.5]) }  
];
 
function av(sid, c, ax, R, _hC) {  
var a = V.norm(ax), e1 = V.perp(_hC, a), e2 = V.cross(a, e1);
return { sid: sid, kind: 'semi', c: c, a: a, e1: e1, e2: e2, R: R, br: R + 8 };
}
function _eI(sid, c, n, _ja, Rv, Rw, dome) {  
var a = V.norm(n), e1 = V.perp(_ja, a), e2 = V.cross(a, e1);
return { sid: sid, kind: 'av', c: c, a: a, e1: e1, e2: e2, Rv: Rv, Rw: Rw, dome: dome, br: Math.max(Rv, Rw) + 8 };
}
var valves = [
_eI('MV', [0, 0, 0], U, MV_RIDGE, 17, 13, 9),
_eI('TV', TVC, Hd(1, 0.15, -0.1), Hd(0, 0.2, 1), 14, 12, 5),
av('AV', A0, AR, 11.5, Hd(0.8, -0.4, 0)),  
av('PV', PVC, _bP, 11, V.mul(U, -1))
];
 
var _jc = { RV: 1, RA: 1, RAFUN: 1, MPA: 1 };
var _jb = { RVOT: 1 };
var MAT = { BG: 0, BLOOD: 1, MYO: 2, WALL: 3, VALVE: 4, PERI: 5, PAP: 6, LIVER: 7 };
var _iu = _bz(_fV, 6);
parts.forEach(function (p) { p.rs = !!_jc[p.sid]; p.ro = !!_jb[p.sid]; });
var LIVER = ell([-55, 15, -115], [1, 0, 0], [0, 1, 0], [85, 70, 55]);
var _iR = _bz(_dT, 3.5), _iS = _bz(parts[bySid.RV.i].out, 1.5);
function _jJ(v, x, y, z) {
var _c = x - v.c[0], dy = y - v.c[1], _i = z - v.c[2];
var ax = _c * v.a[0] + dy * v.a[1] + _i * v.a[2];
if (ax < -4 || ax > 9) return false;
var p = _c * v.e1[0] + dy * v.e1[1] + _i * v.e1[2], q = _c * v.e2[0] + dy * v.e2[1] + _i * v.e2[2];
if (v.kind === 'av') {
var _A = (p / v.Rv) * (p / v.Rv) + (q / v.Rw) * (q / v.Rw);
if (_A > 1.12) return false;
if (_A > 0.86 && ax > -2.5 && ax < 2.5) return true;  
if (_A > 1) return false;
var s = v.dome * (1 - Math.abs(q) / v.Rw * 1.0);  
return Math.abs(ax - s * Math.sqrt(Math.max(0, 1 - (p / v.Rv) * (p / v.Rv)))) < 1.3;
}
var r = Math.sqrt(p * p + q * q), f = r / v.R;
if (f > 1.08) return false;
if (f > 0.94 && ax > -4 && ax < 3) return true;  
if (f > 1) return false;
var surf = 2 - 6 * f * f;
if (Math.abs(ax - surf) < 1.0) return true;  
if (ax >= -2.2 && ax <= 2.2) {  
var ang = Math.atan2(q, p), k;
for (k = 0; k < 3; k++) {
var th = Math.PI / 3 + k * 2 * Math.PI / 3, dist = Math.abs(-Math.sin(th) * p + Math.cos(th) * q);
if (dist < 1.1 && (Math.cos(th) * p + Math.sin(th) * q) > 0) return true;
}
}
return false;
}
var SIDS = [], SIDX = {};
function _2(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
_2('BG');
parts.forEach(function (p) { p.sidI = _2(p.sid); p.wallI = _2(p.wallSid || 'WALL'); });
_2('IVS'); paps.forEach(function (p) { p.sidI = _2(p.sid); });
valves.forEach(function (v) { v.sidI = _2(v.sid); });
_2('PERI'); _2('LIVER');
var IVS_I = SIDX.IVS, _jf = parts[bySid.RV.i].out;
function near(_b, x, y, z) { var _c = x - _b.c[0], dy = y - _b.c[1], _i = z - _b.c[2]; return _c * _c + dy * dy + _i * _i <= _b.br * _b.br; }
function _eX(p, x, y, z) { var c = p.clip; return !c || ((x - c.p[0]) * c.n[0] + (y - c.p[1]) * c.n[1] + (z - c.p[2]) * c.n[2]) >= 0; }
function classify(x, y, z, act) {
var i, n, v, p;
if (_bF) { var _bE = _bF(x, y, z); if (_bE) return _bE; }  
var _gV = act ? act.valves : valves;
for (i = 0; i < _gV.length; i++) { v = _gV[i]; if (near(v, x, y, z) && _jJ(v, x, y, z)) return MAT.VALVE * 256 + v.sidI; }
var _d8 = act ? act.parts : parts, _cV = 0, firstShell = -1;
for (i = 0, n = _d8.length; i < n; i++) {
p = _d8[i];
if (!near(p, x, y, z) || !_eX(p, x, y, z)) continue;  
if (p.rs && _bj(_dT, x, y, z)) continue;
if (p.ro && _bj(_iu, x, y, z)) continue;
var _dK;
if (p.cav.t === 'T' && p.tubeW != null) { var td = _jG(p.cav, x, y, z); if (td > p.tubeW) continue; _dK = td <= 0; }
else { if (!inside(p.out, x, y, z)) continue; _dK = inside(p.cav, x, y, z); }
if (_dK) {
if ((_cV & ~p.connMask) === 0) {
if (p.sid === 'LV') { for (var k = 0; k < paps.length; k++) if (_bj(paps[k].e, x, y, z)) return MAT.PAP * 256 + paps[k].sidI; }
return MAT.BLOOD * 256 + p.sidI;
}
break;
}
_cV |= (1 << p.i);
if (firstShell < 0) firstShell = i;
}
if (firstShell >= 0 || i < n) {
var _bN = _d8[firstShell >= 0 ? firstShell : i];
if (_bN.sid === 'LV') return MAT.MYO * 256 + (inside(_jf, x, y, z) ? IVS_I : _bN.wallI);
if (_bN.sid === 'RV') return MAT.MYO * 256 + _bN.wallI;
return MAT.WALL * 256 + _bN.wallI;
}
if (_bj(_iR, x, y, z) && ((x) * U[0] + y * U[1] + z * U[2]) > -2) return MAT.PERI * 256 + SIDX.PERI;
if (inside(_iS, x, y, z) && _eX(parts[bySid.RV.i], x, y, z)) return MAT.PERI * 256 + SIDX.PERI;
if (_bw) return _bw(x, y, z, true);  
if (_bj(LIVER, x, y, z)) return MAT.LIVER * 256 + SIDX.LIVER;
return 0;
}
var _bw = null, _bF = null;
function setBackground(_G) { _bw = _G; }
function setForeground(_G) { _bF = _G; }
var _h1 = -72;  
function blocking(x, y, z) {
if (_bF) { var _bE = _bF(x, y, z); if (_bE) return _bE >> 8; }
var m = z > _h1 ? classify(x, y, z) >> 8 : (_bw ? _bw(x, y, z, true) >> 8 : 0);
return m === MAT.AIR || m === MAT.BONE ? m : 0;
}
 
function cull(_b, _dX, pad) {
pad = pad || 0;
function _fo(s) { return Math.abs((s.c[0] - _b[0]) * _dX[0] + (s.c[1] - _b[1]) * _dX[1] + (s.c[2] - _b[2]) * _dX[2]) <= s.br + pad; }
return { parts: parts.filter(_fo), valves: valves.filter(_fo) };
}
var NAMES = {
AOROOT: 'Ao root', AOASC: 'Asc Ao', ARCH: 'Arch', DAO: 'Desc Ao', MPA: 'MPA', RPA: 'RPA', LPA: 'LPA',
SVC: 'SVC', IVC: 'IVC', CS: 'Coronary sinus', LUPV: 'LUPV', LLPV: 'LLPV', RUPV: 'RUPV', RLPV: 'RLPV', LAA: 'LAA',
LVOT: 'LVOT', RVOT: 'RVOT', LAFUN: 'LA', RAFUN: 'RA', LV: 'LV', RV: 'RV', LA: 'LA', RA: 'RA',
MV: 'MV', TV: 'TV', AV: 'AV', PV: 'PV', PAPAL: 'AL pap', PAPPM: 'PM pap', IVS: 'IVS', LVMYO: 'LV wall', RVMYO: 'RV wall', LIVER: 'Liver'
};
Z$.Anatomy = {
U: U, LH: LH, TH: TH, H: H, Hd: Hd, MAT: MAT, SIDS: SIDS, SIDX: SIDX, NAMES: NAMES,
parts: parts, bySid: bySid, valves: valves, paps: paps, classify: classify, blocking: blocking, cull: cull, inside: inside, setBackground: setBackground, setForeground: setForeground,
spline: spline,
L: { M: M, APEX: APEX, A0: A0, AR: AR, TVC: TVC, PVC: PVC, LA_C: LA_C, RA_C: RA_C, PA_BIF: PA_BIF,
SVC_J: SVC_J, SVC_U: SVC_U, IVC_J: IVC_J, IVC_D: IVC_D, LAA: V.add(_il, V.mul(_fO, 14)), MV_RIDGE: MV_RIDGE },
aorta: { pts: _aY, r: _bb }
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V, A = Z$.Anatomy, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
 
MAT.AIR = 8; MAT.BONE = 9; MAT.SOFT = 10; MAT.DIAPH = 11; MAT.SHADOW = 12;
MAT.FLUID = 13; MAT.FLUIDB = 14; MAT.SOLID = 15; MAT.PANC = 16; MAT.GBRIGHT = 17; MAT.GDARK = 18;
MAT.FATR = 19; MAT.MUSCLE = 20; MAT.FAT = 21;
MAT.RFAT = 22;  
MAT.KCORTEX = 23; MAT.KSINUS = 24; MAT.SPLEEN = 25; MAT.PFAT = 26; MAT.UTERUS = 27; MAT.PROST = 28;  
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var _h8 = sid('SKIN'), _h5 = sid('FAT'), _h6 = sid('MUSCLE'), _cy = sid('RIB'),
_fA = sid('STERNUM'), _fy = sid('LUNG'), _fu = sid('DIAPHRAGM'), _fv = sid('HEPV'),
_h7 = sid('SHADOW'), _dH = sid('SOFT'), _dI = sid('SPINE'),
_dG = sid('RFAT'), I_LTIP = sid('LTIP'), _dF = sid('PUBIS'), _fw = sid('ILIUM'), _fz = sid('SACRUM');
var _fx = SIDX.LIVER;
 
var P = {
X0: -12, YC: -12, AX: 160, BY: 118,  
taperZ: [-220, -380], taperBY: 90,  
zPubis: -412,  
dSkin: 3, dFat: 9, dMusc: 21,  
sternHalf: 15, sternTop: 105, xiphoid: -62, sternDeep: 23,
ribZ0: 75, ribPitch: 30, ribN: 6, ribHalf: 5, ribSlope: 0.35, ribDeep: 19,
ribLowN: 5, ribTilt: 0.6, ribEndDeg: [55, 70, 88, 100, 135],  
costalSlope: 0.62,  
diaBase: -56, diaRise: 30, diaPeak: -60, diaWidth: 2400, diaHalf: 3.5,  
diaLatFrom: 105, diaLatDrop: 145,  
diaPostFrom: 0.35, diaPostDrop: 120,  
lungRecess: 60,  
lungTop: 150,
medHalf: 15, medZmin: -55,  
notchPS: { x: [-4, 46], z: [-30, 48], y: 12 },  
notchAP: { x: [26, 82], z: [-62, -8], y: 45 },  
liver: { c: [-48, 15, -84], r: [92, 75, 58] },  
liverL: { c: [4, 62, -92], r: [74, 22, 48] },  
liverR2: { c: [-100, -22, -150], r: [52, 50, 85] }, liverTipZ: 25,  
liverSplitX: -20, liverSplitZ: -62,  
aoClear: 8, aoClearZmax: 15,  
spineHalf: 18, spineFront: -70, spineBack: -112, spinePitch: 30, spineDisc: 4,
lumbarFront: -40, lumbarHalf: 24, lumbarZ: [-75, -125],  
sacrumTop: -300, sacrumDrop: 70, sacrumHalf: 45, sacrumThick: 32,  
pubis: { z: [-412, -378], halfW: 70, d0: 9, d1: 34, ramiDeg: [35, 80], ramiZ: [-412, -386] },  
ilium: { z: [-400, -270], deg: [80, 170], d0: 17, d1: 51 },  
decub: [0, 0]  
};
var _ak = [0, 0], _gl = 'supine';
function setPosition(p) { _gl = p || 'supine'; _ak = [0, 0]; }
function position() { return _gl; }
 
function by(z) {  
if (z >= P.taperZ[0]) return P.BY;
if (z <= P.taperZ[1]) return P.taperBY;
return P.BY + (P.taperBY - P.BY) * (P.taperZ[0] - z) / (P.taperZ[0] - P.taperZ[1]);
}
function _ht(z) { return (z < P.taperZ[0] && z > P.taperZ[1]) ? (P.BY - P.taperBY) / (P.taperZ[0] - P.taperZ[1]) : 0; }
function skinY(x, z) {  
var q = (x - P.X0) / P.AX; if (Math.abs(q) >= 0.995) return null;
return P.YC + by(z == null ? 0 : z) * Math.sqrt(1 - q * q);
}
 
function _dL(_c, dy, z) {
var b = by(z), _ap = 2 * _c / (P.AX * P.AX), _aq = 2 * dy / (b * b), _cu = -2 * dy * dy / (b * b * b) * _ht(z);
return V.norm([-_ap, -_aq, -_cu]);
}
function inwardN(x) { return _dL(x - P.X0, skinY(x, 0) - P.YC, 0); }
function phiOf(_c, dy, z) { return Math.atan2(_c / P.AX, dy / by(z)); }  
function surfaceAt(phi, z) {  
var b = by(z), _c = P.AX * Math.sin(phi), dy = b * Math.cos(phi);
return { p: [P.X0 + _c - _ak[0], P.YC + dy - _ak[1], z], n: _dL(_c, dy, z), t: [0, 0, 1], phi: phi };
}
function surface(u, v, W) {
if (v < P.zPubis) return null;
if (!W || !W.side || W.side === 'front') {
var y = skinY(u, v); if (y == null) return null;
return { p: [u - _ak[0], y - _ak[1], v], n: _dL(u - P.X0, y - P.YC, v), t: [0, 0, 1], phi: phiOf(u - P.X0, y - P.YC, v) };
}
var phi = W.phi0 * V.DEG, _eq = W.side === 'left' ? -1 : 1, s = 0, step = 1, b = by(v);
var arc = Math.abs(u), dir = (u >= 0 ? 1 : -1) * _eq;
while (s < arc) {  
var r = Math.hypot(P.AX * Math.cos(phi), b * Math.sin(phi)), _e6 = Math.min(step, arc - s);
phi += dir * _e6 / r; s += _e6;
}
return surfaceAt(phi, v);
}
function costalMargin(_c) { return P.xiphoid - P.costalSlope * Math.abs(_c); }
function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
function diaZ(_c) {  
var t = _c - P.diaPeak;
return P.diaBase + P.diaRise * Math.exp(-t * t / P.diaWidth);
}
 
function diaZ2(_c, dy) {
var lat = (Math.abs(_c) - P.diaLatFrom) / (P.AX - P.diaLatFrom);
var _iW = (-dy / P.BY - P.diaPostFrom) / (1 - P.diaPostFrom);
var _hG = Math.max(P.diaLatDrop * smooth(lat), P.diaPostDrop * smooth(_iW));
return diaZ(_c) - _hG;
}
 
function spineFront(z) {
var z0 = P.lumbarZ[0], _g1 = P.lumbarZ[1];
if (z >= z0) return P.spineFront; if (z <= _g1) return P.lumbarFront;
return P.spineFront + (P.lumbarFront - P.spineFront) * (z0 - z) / (z0 - _g1);
}
function _jt(z) { return z < P.lumbarZ[1] ? P.lumbarHalf : z > P.lumbarZ[0] ? P.spineHalf : P.spineHalf + (P.lumbarHalf - P.spineHalf) * (P.lumbarZ[0] - z) / (P.lumbarZ[0] - P.lumbarZ[1]); }
function sacrumFront(z) {  
var f = (P.sacrumTop - z) / (P.sacrumTop - P.zPubis); f = f < 0 ? 0 : f > 1 ? 1 : f;
return P.lumbarFront - P.sacrumDrop * Math.pow(f, 1.5);
}
function _fB(b, x, y, z) { return x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1] && y >= b.y; }
function _e8(E, x, y) {
var c = E.c, r = E.r;
var t = 1 - ((x - c[0]) / r[0]) * ((x - c[0]) / r[0]) - ((y - c[1]) / r[1]) * ((y - c[1]) / r[1]);
return t <= 0 ? -1e9 : c[2] + r[2] * Math.sqrt(t);
}
function liverTopZ(x, y) { return Math.max(_e8(P.liver, x, y), _e8(P.liverR2, x, y)); }  
function inEll(E, x, y, z) {
var c = E.c, r = E.r, a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
return a * a + b * b + d * d <= 1;
}
function insideLiver(x, y, z) {
if (inEll(P.liverL, x, y, z)) return true;
if (inEll(P.liverR2, x, y, z)) return true;
if (!inEll(P.liver, x, y, z)) return false;
return z >= P.liverSplitZ || x <= P.liverSplitX;
}
function isLiverTip(x, y, z) { return z < P.liverR2.c[2] - P.liverR2.r[2] + P.liverTipZ && inEll(P.liverR2, x, y, z); }
var _fH = A.L.IVC_J, _fG = A.L.IVC_D, _cx = V.lerp(_fH, _fG, 0.6);
var _fq = V.norm(V.sub(_fG, _fH));
var _fr = V.perp([1, 0, 0], _fq);  
var _h3 = V.norm(V.cross(_fq, _fr));  
function _dD(a, b, len) {
return V.add(_cx, V.mul(V.norm(V.add(V.mul(_fr, a), V.mul(_h3, b))), len));
}
var _dE = [[_cx, _dD(-1, 0.3, 66)],  
[_cx, _dD(-0.4, -0.92, 58)],  
[_cx, _dD(0.88, -0.45, 52)]];  
function _ie(x, y, z) {
for (var i = 0; i < _dE.length; i++) {
var a = _dE[i][0], b = _dE[i][1];
var _c = b[0] - a[0], dy = b[1] - a[1], _i = b[2] - a[2];
var px = x - a[0], _h = y - a[1], _u = z - a[2];
var t = (px * _c + _h * dy + _u * _i) / (_c * _c + dy * dy + _i * _i);
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _n = px - _c * t, _r = _h - dy * t, _D = _u - _i * t;
var r = 7.0 - 3.2 * t;
if (_n * _n + _r * _r + _D * _D <= r * r) return true;
}
return false;
}
var _aX = A.aorta, _dg = [];
(function () {
for (var i = 0; i < _aX.pts.length - 1; i++) {
if (_aX.pts[i][2] > P.aoClearZmax && _aX.pts[i + 1][2] > P.aoClearZmax) continue;
var a = _aX.pts[i], b = _aX.pts[i + 1], d = V.sub(b, a);
_dg.push({ a: a, d: d, L2: V.dot(d, d) || 1e-6, r: Math.max(_aX.r[i], _aX.r[i + 1]) + 2.4 + P.aoClear });
}
})();
function nearAorta(x, y, z) {
if (z > P.aoClearZmax + 30 || Math.abs(x + 10) > 60 || y > 20) return false;  
for (var i = 0; i < _dg.length; i++) {
var g = _dg[i], px = x - g.a[0], _h = y - g.a[1], _u = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _u * g.d[2]) / g.L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
var _n = px - g.d[0] * t, _r = _h - g.d[1] * t, _D = _u - g.d[2] * t;
if (_n * _n + _r * _r + _D * _D <= g.r * g.r) return true;
}
return false;
}
var _gj = Math.acos(-30 / P.BY) / V.DEG;  
function ribAt(k, _c, _bT) {
var _ab = Math.abs(_bT);
if (k < P.ribN) {  
var _hH = P.AX * Math.sin(_gj * V.DEG);
return P.ribZ0 - k * P.ribPitch - P.ribSlope * _hH + P.ribTilt * (_ab - _gj);
}
return P.ribZ0 - k * P.ribPitch - P.ribSlope * P.AX + P.ribTilt * (_ab - 90);  
}
var _b1 = { t: 0, n: [0, 0, 0] };
function setSlab(n, t) { _b1.t = t || 0; if (n) _b1.n = n; }
function _gJ(x, y, z, _c) {
var _L = spineFront(z), _fs = _jt(z), _dw = P.spineFront - P.spineBack;
if (!(Math.abs(_c) <= _fs && y <= _L && y >= _L - _dw && ((z % P.spinePitch) + P.spinePitch) % P.spinePitch > P.spineDisc)) return false;
var _r = (y - (_L - _dw / 2)) / (_dw / 2), _n = _c / _fs;
return z > P.lumbarZ[0] || _r < 0 || _n * _n + _r * _r <= 1;
}
function boneAt(x, y, z, _c, depth) {
 
if (z < P.sacrumTop) {
var _gG = sacrumFront(z), _h4 = P.sacrumHalf + (z > P.sacrumTop - 40 ? 15 * (1 - (P.sacrumTop - z) / 40) : 0);  
if (Math.abs(_c) <= _h4 && y <= _gG && y >= _gG - P.sacrumThick) return MAT.BONE * 256 + _fz;
} else {
if (_gJ(x, y, z, _c)) return MAT.BONE * 256 + _dI;
if (_b1.t > 0 && z < P.lumbarZ[0] && Math.abs(_c) < 40 && y > -100 && y < -20) {
var _aN = _b1.n;
for (var _cX = -2; _cX <= 2; _cX++) { if (!_cX) continue; var _cH = _b1.t * _cX / 2;
if (_gJ(x + _aN[0] * _cH, y + _aN[1] * _cH, z + _aN[2] * _cH, _c + _aN[0] * _cH)) return MAT.BONE * 256 + _dI; }
}
}
var dy = y - P.YC, _bT = phiOf(_c, dy, z) / V.DEG, _ab = Math.abs(_bT);
 
if (z <= P.pubis.z[1] && z >= P.pubis.z[0]) {
if (dy > 0 && Math.abs(_c) <= P.pubis.halfW && depth >= P.pubis.d0 && depth <= P.pubis.d1) return MAT.BONE * 256 + _dF;
if (_ab >= P.pubis.ramiDeg[0] && _ab <= P.pubis.ramiDeg[1] && z >= P.pubis.ramiZ[0] && z <= P.pubis.ramiZ[1] && depth >= P.dMusc && depth <= P.dMusc + 20) return MAT.BONE * 256 + _dF;
}
if (z <= P.ilium.z[1] && z >= P.ilium.z[0] && _ab >= P.ilium.deg[0] && _ab <= P.ilium.deg[1] && depth >= P.ilium.d0 && depth <= P.ilium.d1) return MAT.BONE * 256 + _fw;
if (depth >= P.dFat && depth <= P.sternDeep && Math.abs(_c) <= P.sternHalf && dy > -30 &&
z >= P.xiphoid && z <= P.sternTop) return MAT.BONE * 256 + _fA;
if (depth < P.dFat || depth > P.ribDeep) return 0;
var k;
if (dy > -30) {  
if (Math.abs(_c) > P.sternHalf && z >= costalMargin(_c)) {
var _jr = P.ribSlope * Math.abs(_c);
for (k = 0; k < P.ribN; k++) {
if (Math.abs(z - (P.ribZ0 - k * P.ribPitch - _jr)) <= P.ribHalf) return MAT.BONE * 256 + _cy;
}
}
} else if (_ab <= 165) {  
for (k = 0; k < P.ribN; k++) if (Math.abs(z - ribAt(k, _c, _bT)) <= P.ribHalf) return MAT.BONE * 256 + _cy;
}
 
if (_ab <= 165) {
for (k = 0; k < P.ribLowN; k++) {
if (_ab < P.ribEndDeg[k]) continue;
if (Math.abs(z - ribAt(P.ribN + k, _c, _bT)) <= P.ribHalf) return MAT.BONE * 256 + _cy;
}
}
return 0;
}
 
function depthOf(_c, dy, z) {
var b = by(z == null ? 0 : z), _gq = _c / P.AX, _gr = dy / b, _R = _gq * _gq + _gr * _gr;
if (_R >= 1) return -1;
var q = Math.sqrt(_R);
if (q < 1e-3) return b;
return (1 / q - 1) * Math.hypot(_c, dy);
}
function foreground(_aE, _cd, bz) {
var x = _aE + _ak[0], y = _cd + _ak[1], z = bz;
if (z < P.zPubis) return 0;
var _c = x - P.X0, dy = y - P.YC, depth = depthOf(_c, dy, z);
if (depth < 0) return 0;
return boneAt(x, y, z, _c, depth);
}
 
var _db = null;
function setAbdomen(_G) { _db = _G; }
 
var _du = null;
function setDomeTop(_G) { _du = _G; }
function floorZ(x, y) {  
var f = Math.max(diaZ2(x - P.X0, y - P.YC), liverTopZ(x, y));
if (_du) { var d = _du(x, y); if (d > f) f = d; }
return f;
}
 
function classify(_aE, _cd, bz, _hp) {
var x = _aE + _ak[0], y = _cd + _ak[1], z = bz;
if (z < P.zPubis) return 0;  
var _c = x - P.X0, dy = y - P.YC, depth = depthOf(_c, dy, z);
if (depth < 0) return 0;  
if (!_hp) { var _eN = boneAt(x, y, z, _c, depth); if (_eN) return _eN; }
if (depth <= P.dSkin) return MAT.SOFT * 256 + _h8;
if (depth <= P.dFat) return MAT.FAT * 256 + _h5;
if (depth <= P.dMusc) return MAT.MUSCLE * 256 + _h6;
var _aI = floorZ(x, y);  
if (Math.abs(z - _aI) <= P.diaHalf) return MAT.DIAPH * 256 + _fu;
if (z > _aI) {  
var _dU = Math.abs(_c) <= P.medHalf && z >= P.medZmin;
if (z < diaZ(_c) - P.lungRecess) return MAT.SOFT * 256 + _dH;  
if (!_dU && z < P.lungTop && !_fB(P.notchPS, x, y, z) && !_fB(P.notchAP, x, y, z))
return MAT.AIR * 256 + _fy;
if (nearAorta(x, y, z)) return MAT.RFAT * 256 + _dG;
return MAT.SOFT * 256 + _dH;
}
if (_db) { var g = _db(x, y, z); if (g) return g; }  
if (_ie(_aE, _cd, bz)) return MAT.BLOOD * 256 + _fv;  
if (nearAorta(x, y, z)) return MAT.RFAT * 256 + _dG;  
if (insideLiver(x, y, z)) return MAT.LIVER * 256 + (isLiverTip(x, y, z) ? I_LTIP : _fx);
return MAT.SOFT * 256 + _dH;
}
Z$.Body = {
P: P, classify: classify, foreground: foreground, boneAt: boneAt, surface: surface, surfaceAt: surfaceAt, skinY: skinY, inwardN: inwardN, by: by, phiOf: phiOf,
costalMargin: costalMargin, diaZ: diaZ, diaZ2: diaZ2, spineFront: spineFront, sacrumFront: sacrumFront, depthOf: depthOf, insideLiver: insideLiver, isLiverTip: isLiverTip, liverTopZ: liverTopZ, inEll: inEll, nearAorta: nearAorta, ribAt: ribAt,
setPosition: setPosition, position: position, setAbdomen: setAbdomen, setSlab: setSlab, setDomeTop: setDomeTop, floorZ: floorZ,
offset: function () { return _ak; },
SID: { RIB: _cy, STERNUM: _fA, LUNG: _fy, DIAPHRAGM: _fu, HEPV: _fv, SHADOW: _h7, LIVER: _fx, SPINE: _dI, RFAT: _dG, LTIP: I_LTIP, PUBIS: _dF, ILIUM: _fw, SACRUM: _fz }
};
 
A.NAMES.LUNG = 'Lung'; A.NAMES.RIB = 'Rib'; A.NAMES.STERNUM = 'Sternum';
A.NAMES.DIAPHRAGM = 'Diaphragm'; A.NAMES.HEPV = 'Hepatic v'; A.NAMES.LIVER = 'Liver'; A.NAMES.LTIP = 'Liver tip';
A.NAMES.SKIN = 'Skin'; A.NAMES.FAT = 'Fat'; A.NAMES.MUSCLE = 'Muscle'; A.NAMES.SOFT = 'Soft tissue';
A.NAMES.SHADOW = 'Shadow'; A.NAMES.SPINE = 'Vertebra'; A.NAMES.RFAT = 'Retroperitoneal fat';
A.NAMES.PUBIS = 'Pubis'; A.NAMES.ILIUM = 'Iliac bone'; A.NAMES.SACRUM = 'Sacrum';
})(typeof window !== 'undefined' ? window : globalThis);
 
(function (_d) { _d.Z$.Anatomy.setBackground(_d.Z$.Body.classify); _d.Z$.Anatomy.setForeground(_d.Z$.Body.foreground); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var S = {};
['ANTRUM', 'ANTRUM_W', 'GBODY', 'GBODY_W', 'FUNDUS', 'FUNDUS_W', 'PYLORUS', 'PYLORUS_W', 'DUOD', 'DUOD_W',
'PANC', 'SMA', 'FATRING', 'CELIAC', 'SPLV', 'GB', 'GB_W', 'COLON', 'COLON_W'].forEach(function (s) { S[s] = sid(s); });
var _f = A.NAMES;
_f.ANTRUM = 'Antrum'; _f.GBODY = 'Gastric body'; _f.FUNDUS = 'Fundus'; _f.PYLORUS = 'Pylorus'; _f.DUOD = 'Duodenum';
_f.PANC = 'Pancreas'; _f.SMA = 'SMA'; _f.CELIAC = 'Celiac'; _f.SPLV = 'Splenic v'; _f.GB = 'Gallbladder'; _f.COLON = 'Colon';
_f.DAO = 'Aorta'; _f.IVC = 'IVC';
 
var K = {
FLOOR: 3.0,  
GRADE_CSA: 10,  
SUP_FRAC: 2 / 3,  
RISK: 1.5,  
FORMULA: { a: 27.0, b: 14.6, c: 1.28 },  
SOLID_ML: { small: 100, moderate: 200, large: 400 },
WALL_EMPTY: 5.0, WALL_FULL: 3.0,  
RA0: 3, RC0: 7, FA: 0.85,  
RLD_SHIFT: [-8, 0, -3],  
AIR_CAP: { supine: 0.35, rld: 0.0 },  
ANT_AIR_SOLID: { supine: 0.35, rld: 0.12 }  
};
function csaFromVolume(vol, age) { var f = K.FORMULA; return Math.max(K.FLOOR, (vol - f.a + f.c * age) / f.b); }
function volumeFromCSA(_am, age) { var f = K.FORMULA; return f.a + f.b * _am - f.c * age; }
 
var CASE = { contents: 'fluid', volume: 100, size: 'moderate', age: 40, weight: 70, bubbles: false };
function getCase() { return Object.assign({}, CASE); }
function targets(c) {
c = c || CASE;
var t = { contents: c.contents, age: c.age, weight: c.weight };
if (c.contents === 'empty' || (c.contents === 'fluid' && !(c.volume > 0))) {
t.volume = 0; t.csaRLD = K.FLOOR; t.csaSup = K.FLOOR; t.grade = 0; t.floor = true;
} else if (c.contents === 'solid') {
var _fZ = K.SOLID_ML[c.size] || K.SOLID_ML.moderate;
t.volume = null; t.size = c.size; t.csaRLD = csaFromVolume(_fZ, c.age); t.csaSup = t.csaRLD; t.grade = 2; t.floor = false; t.solidML = _fZ;
} else {
t.volume = c.volume; t.csaRLD = csaFromVolume(c.volume, c.age);
t.floor = ((c.volume - K.FORMULA.a + K.FORMULA.c * c.age) / K.FORMULA.b) < K.FLOOR;
t.grade = t.csaRLD < K.GRADE_CSA ? 1 : 2;
t.csaSup = t.grade === 2 ? K.SUP_FRAC * t.csaRLD : K.FLOOR;
}
t.mlPerKg = t.volume == null ? null : t.volume / c.weight;
return t;
}
function csaFor(pos, c) { var t = targets(c); return pos === 'rld' ? t.csaRLD : t.csaSup; }
 
function wallFor(delta) { return Math.max(K.WALL_FULL, K.WALL_EMPTY - (K.WALL_EMPTY - K.WALL_FULL) * Math.max(0, delta) / 25); }
function areaEstimate(delta) {  
var w = wallFor(delta);
return Math.PI * (K.RA0 + K.FA * delta + w) * (K.RC0 + delta + w) * 1.04 / 100;
}
function deltaFor(_am, pos) {
var T = Z$.CASES && Z$.CASES.table, j = pos === 'supine' ? 2 : 1;
if (T && T.length > 1) {  
if (_am <= T[0][j]) return T[0][0];
for (var i = 1; i < T.length; i++) if (_am <= T[i][j]) {
var f = (_am - T[i - 1][j]) / (T[i][j] - T[i - 1][j]); return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f;
}
var a = T[T.length - 2], b = T[T.length - 1];
return b[0] + (_am - b[j]) / (b[j] - a[j]) * (b[0] - a[0]);
}
var _j = -3, hi = 60;  
for (var k = 0; k < 40; k++) { var m = (_j + hi) / 2; if (areaEstimate(m) < _am) _j = m; else hi = m; }
return (_j + hi) / 2;
}
 
function _bf(_6, _bv, n) {
var pts = A.spline(_6, n), smp = [], i;
for (i = 0; i < pts.length; i++) {
var k = Math.min(_6.length - 2, Math.floor(i / n)), f = Math.min(1, (i - k * n) / n);
var a0 = _bv[k], _aC = _bv[k + 1], _b = { c: pts[i] };
['rA', 'rC', 'w', 'kA'].forEach(function (key) { _b[key] = a0[key] + (_aC[key] - a0[key]) * f; });
_b.seg = f < 0.5 ? a0.seg : _aC.seg;
_b.cap = ((f < 0.5 ? a0.cap : _aC.cap) || 0);
smp.push(_b);
}
var segs = [];
for (i = 0; i < smp.length - 1; i++) {
var a = smp[i].c, b = smp[i + 1].c, d = V.sub(b, a), L2 = V.dot(d, d) || 1e-6, _cl = V.norm(d);
var n1 = V.perp([0, 1, 0], _cl);  
if (Math.abs(V.dot(_cl, [0, 1, 0])) > 0.98) n1 = V.perp([0, 0, 1], _cl);
var n2 = V.cross(_cl, n1);
segs.push({ a: a, d: d, L2: L2, n1: n1, n2: n2, m: V.lerp(a, b, 0.5), hl: Math.sqrt(L2) / 2, i: i });
}
return { smp: smp, segs: segs, cur: null };
}
 
function _iZ(T, _G) {
var cur = T.smp.map(function (s, i) { return _G ? _G(s, i) : { rA: s.rA, rC: s.rC, w: s.w }; });
T.cur = cur;
T.segs.forEach(function (g) {
var r0 = cur[g.i], r1 = cur[g.i + 1];
g.br = g.hl + Math.max(r0.rA + r0.w, r0.rC + r0.w, r1.rA + r1.w, r1.rC + r1.w) + 1;
});
}
 
function _bg(T, x, y, z) {
var s = T.segs, cur = T.cur;
for (var i = 0; i < s.length; i++) {
var g = s[i], _aj = x - g.m[0], my = y - g.m[1], _aL = z - g.m[2];
if (_aj * _aj + my * my + _aL * _aL > g.br * g.br) continue;
var px = x - g.a[0], _h = y - g.a[1], _u = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _u * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _n = px - g.d[0] * t, _r = _h - g.d[1] * t, _D = _u - g.d[2] * t;
var e1 = _n * g.n1[0] + _r * g.n1[1] + _D * g.n1[2], e2 = _n * g.n2[0] + _r * g.n2[1] + _D * g.n2[2];
var r0 = cur[g.i], r1 = cur[g.i + 1];
var rA = r0.rA + (r1.rA - r0.rA) * t, rC = r0.rC + (r1.rC - r0.rC) * t, w = r0.w + (r1.w - r0.w) * t;
var qo = (e1 / (rA + w)) * (e1 / (rA + w)) + (e2 / (rC + w)) * (e2 / (rC + w));
if (qo > 1) continue;
var ql = (e1 / rA) * (e1 / rA) + (e2 / rC) * (e2 / rC);
var smp = T.smp[t < 0.5 ? g.i : g.i + 1];
return { seg: smp.seg, cap: smp.cap, kA: smp.kA, e1: e1, e2: e2, rA: rA, rC: rC, w: w, ql: ql, qo: qo, t: t, i: g.i };
}
return null;
}
 
function _jK(h) {
var sl = 1 / Math.sqrt(h.ql), so = 1 / Math.sqrt(h.qo);
return Math.max(0, Math.min(1, (1 - sl) / Math.max(1e-6, so - sl)));
}
function _io(k, _iC) {  
if (k < 0.12) return _iC ? MAT.GDARK : MAT.GBRIGHT;  
if (k < 0.36) return MAT.GDARK;  
if (k < 0.56) return MAT.GBRIGHT;  
if (k < 0.88) return MAT.GDARK;  
return MAT.GBRIGHT;  
}
 
var _cZ = [
[76, 12, -58], [70, 26, -84], [58, 40, -110], [40, 50, -130],
[22, 55, -136], [0, 55, -132], [-24, 51, -126], [-40, 46, -121],
[-52, 40, -118], [-62, 32, -120], [-68, 18, -140], [-66, 8, -166]];
var _jv = [
{ seg: 'FUNDUS', rA: 24, rC: 26, w: 3, kA: 0 }, { seg: 'FUNDUS', rA: 24, rC: 27, w: 3, kA: 0 },
{ seg: 'GBODY', rA: 15, rC: 22, w: 4, kA: 0, cap: 1 }, { seg: 'GBODY', rA: 10, rC: 16, w: 4, kA: 0, cap: 1 },
{ seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 0.7 }, { seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 1 },
{ seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 1 }, { seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 0.6 },
{ seg: 'PYLORUS', rA: 1.5, rC: 3, w: 6, kA: 0 }, { seg: 'DUOD', rA: 7, rC: 9, w: 2.5, kA: 0 },
{ seg: 'DUOD', rA: 6, rC: 7, w: 2.5, kA: 0 }, { seg: 'DUOD', rA: 6, rC: 7, w: 2.5, kA: 0 }];
var STOMACH = _bf(_cZ, _jv, 4);
 
function fixed(rA, rC, w, seg) { return { seg: seg, rA: rA, rC: rC, w: w, kA: 0 }; }
var PANC = _bf([[-50, 22, -142], [-26, 26, -132], [-8, 25, -127], [18, 21, -118], [52, 10, -102]],
[fixed(8.5, 13, 0, 'PANC'), fixed(7, 11, 0, 'PANC'), fixed(7, 11, 0, 'PANC'), fixed(6.5, 10, 0, 'PANC'), fixed(6, 9, 0, 'PANC')], 4);
var SMA = _bf([[-12, -18, -108], [-12, -6, -116], [-12, 0, -130], [-12, 2, -150], [-12, 2, -190]],
[fixed(3.5, 3.5, 3, 'SMA'), fixed(3.5, 3.5, 3, 'SMA'), fixed(3.5, 3.5, 3, 'SMA'), fixed(3.2, 3.2, 3, 'SMA'), fixed(3, 3, 3, 'SMA')], 3);
var CELIAC = _bf([[-12, -18, -96], [-12, -6, -92], [-12, 4, -90]],
[fixed(3.5, 3.5, 2, 'CELIAC'), fixed(3.5, 3.5, 2, 'CELIAC'), fixed(3, 3, 2, 'CELIAC')], 3);
var SPLV = _bf([[50, 4, -102], [20, 10, -118], [-4, 12, -127], [-22, 14, -132]],
[fixed(3.5, 3.5, 0, 'SPLV'), fixed(4, 4, 0, 'SPLV'), fixed(4, 4, 0, 'SPLV'), fixed(4.5, 4.5, 0, 'SPLV')], 4);
var COLON = _bf([[-78, 48, -168], [-40, 56, -176], [0, 58, -178], [40, 55, -174], [72, 42, -160]],
[fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(14, 16, 2, 'COLON')], 4);
var GB = { c: [-62, 46, -124], r: [12, 10, 28], w: 1.5 };
[PANC, SMA, CELIAC, SPLV, COLON].forEach(function (T) { _iZ(T); });
 
var _ds = { supine: 0, rld: 0 }, _aO = { supine: null, rld: null, src: null }, _bx = { supine: 'empty', rld: 'empty' };
function _cO() {
var t = targets();
_aO.src = Z$.CASES && Z$.CASES.table ? 'table' : 'estimate';
_cf = '';
['supine', 'rld'].forEach(function (pos) {
var _am = pos === 'rld' ? t.csaRLD : t.csaSup, d = deltaFor(_am, pos);
_ds[pos] = d;
var _eO = 1 + 0.5 * Math.max(0, d) / 25, w = wallFor(d);
_aO[pos] = STOMACH.smp.map(function (s) {
if (s.seg === 'ANTRUM') return { rA: s.rA + K.FA * d * s.kA, rC: s.rC + d * s.kA, w: s.w + (w - K.WALL_EMPTY) * s.kA };
if (s.seg === 'GBODY') return { rA: s.rA * _eO, rC: s.rC * _eO, w: s.w };
return { rA: s.rA, rC: s.rC, w: s.w };
});
 
if (t.contents === 'solid') _bx[pos] = 'solid';
else if (t.contents === 'empty' || t.volume === 0) _bx[pos] = 'empty';
else _bx[pos] = (pos === 'rld' || t.grade === 2) ? 'fluid' : 'empty';
});
}
function setCase(c) {
if (c) for (var k in c) if (c[k] !== undefined) CASE[k] = c[k];
if (CASE.contents === 'empty') CASE.volume = 0;
_cO();
}
function setDelta(pos, d) {  
_cO();
_ds[pos] = d; _cf = '';
var w = wallFor(d);
_aO[pos] = STOMACH.smp.map(function (s) {
if (s.seg === 'ANTRUM') return { rA: s.rA + K.FA * d * s.kA, rC: s.rC + d * s.kA, w: s.w + (w - K.WALL_EMPTY) * s.kA };
return { rA: s.rA, rC: s.rC, w: s.w };
});
}
 
var _cf = '';
function _jI(pos) {
if (pos === _cf) return;
_cf = pos;
STOMACH.cur = _aO[pos] || _aO.supine;
STOMACH.segs.forEach(function (g) {
var r0 = STOMACH.cur[g.i], r1 = STOMACH.cur[g.i + 1];
g.br = g.hl + Math.max(r0.rA + r0.w, r0.rC + r0.w, r1.rA + r1.w, r1.rC + r1.w) + 1;
});
}
function _it(seg, h, pos, content, x, y, z) {
var cap;
if (seg === 'FUNDUS') return MAT.AIR;
if (seg === 'PYLORUS') return MAT.GBRIGHT;
if (seg === 'DUOD') return h.i >= STOMACH.segs.length - 6 ? MAT.AIR : MAT.FLUID;  
if (seg === 'GBODY') {
if (content === 'empty') return h.ql < 0.3 ? MAT.GBRIGHT : MAT.GDARK;
cap = K.AIR_CAP[pos] || 0;
if (cap && h.e1 / h.rA > 1 - 2 * cap) return MAT.AIR;
return content === 'solid' ? MAT.SOLID : MAT.FLUID;
}
 
if (content === 'empty') return h.ql < 0.3 ? MAT.GBRIGHT : MAT.GDARK;
if (content === 'solid') {
cap = K.ANT_AIR_SOLID[pos] || 0;
if (cap && h.e1 / h.rA > 1 - 2 * cap) return MAT.AIR;
return MAT.SOLID;
}
return CASE.bubbles ? MAT.FLUIDB : MAT.FLUID;
}
function classify(x, y, z) {
if (z > -40 || z < -215 || y < -30 || x < -110 || x > 115) return 0;
var pos = B.position() === 'rld' ? 'rld' : 'supine';
if (!_aO.supine || (_aO.src === 'estimate' && Z$.CASES && Z$.CASES.table)) _cO();  
_jI(pos);
var _F = pos === 'rld' ? K.RLD_SHIFT : null;
var h = _bg(STOMACH, _F ? x - _F[0] : x, _F ? y - _F[1] : y, _F ? z - _F[2] : z);
if (h) {
var seg = h.seg, content = _bx[pos];
if (h.ql <= 1) return _it(seg, h, pos, content, x, y, z) * 256 + S[seg];
var dark = (seg === 'ANTRUM' || seg === 'GBODY') && content === 'empty';
return _io(_jK(h), dark) * 256 + S[seg + '_W'];
}
 
var _ap = (x - GB.c[0]) / GB.r[0], _aq = (y - GB.c[1]) / GB.r[1], _cu = (z - GB.c[2]) / GB.r[2], _hW = _ap * _ap + _aq * _aq + _cu * _cu;
if (_hW <= 1) {
var gi = (x - GB.c[0]) / (GB.r[0] - GB.w), _ct = (y - GB.c[1]) / (GB.r[1] - GB.w), _fk = (z - GB.c[2]) / (GB.r[2] - GB.w);
return (gi * gi + _ct * _ct + _fk * _fk <= 1 ? MAT.FLUID * 256 + S.GB : MAT.GBRIGHT * 256 + S.GB_W);
}
h = _bg(COLON, x, y, z);
if (h) return h.ql <= 1 ? MAT.AIR * 256 + S.COLON : MAT.GBRIGHT * 256 + S.COLON_W;
h = _bg(SMA, x, y, z);
if (h) return h.ql <= 1 ? MAT.BLOOD * 256 + S.SMA : MAT.FATR * 256 + S.FATRING;
h = _bg(CELIAC, x, y, z);
if (h) return h.ql <= 1 ? MAT.BLOOD * 256 + S.CELIAC : MAT.FATR * 256 + S.FATRING;
h = _bg(SPLV, x, y, z);
if (h) return MAT.BLOOD * 256 + S.SPLV;
h = _bg(PANC, x, y, z);
if (h) return MAT.PANC * 256 + S.PANC;
return 0;
}
B.setAbdomen(classify);
 
function _ca(T, x) {  
var s = T.smp, best = null, _aD = 1e9;
for (var i = 0; i < s.length - 1; i++) {
var a = s[i].c, b = s[i + 1].c;
if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { var f = (x - a[0]) / (b[0] - a[0]); return V.lerp(a, b, f); }
var d = Math.abs(a[0] - x); if (d < _aD) { _aD = d; best = a; }
}
return best;
}
function _di(z) {
var p = A.aorta.pts, best = p[0];
for (var i = 0; i < p.length; i++) if (Math.abs(p[i][2] - z) < Math.abs(best[2] - z)) best = p[i];
return best;
}
var X0 = B.P.X0;
var L = {
ANT_MID: _ca(STOMACH, X0), ANT_L: _ca(STOMACH, X0 + 22), ANT_R: _ca(STOMACH, X0 - 20),
PANC_MID: _ca(PANC, X0), SMA_MID: [X0, 0, -130], CELIAC_O: [X0, -10, -93],
AO_MID: _di(-128), AO_CAUD: _di(-170), AO_CRAN: _di(-95),
LIVER_L: [X0, 66, -96], SPINE_MID: [X0, -46, -128], GB_C: GB.c.slice(), PYL: _cZ[8].slice(),
BODY_C: _cZ[3].slice(), FUNDUS_C: _cZ[1].slice(), COLON_MID: [X0, 58, -178]
};
Z$.Gastric = {
K: K, S: S, L: L, csaFromVolume: csaFromVolume, volumeFromCSA: volumeFromCSA,
getCase: getCase, setCase: setCase, targets: targets, csaFor: csaFor, deltaFor: deltaFor, areaEstimate: areaEstimate,
delta: function (pos) { return _ds[pos === 'rld' ? 'rld' : 'supine']; }, setDelta: setDelta, wallFor: wallFor,
content: function (pos) { return _bx[pos === 'rld' ? 'rld' : 'supine']; },
classify: classify, STOMACH: STOMACH, PANC: PANC, SMA: SMA, COLON: COLON, GB: GB, prepared: function (pos) { return _aO[pos]; }
};
_cO();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, _fm = Z$.Gastric, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var S = {};
['RKID', 'RKID_S', 'RKID_C', 'RPFAT', 'LKID', 'LKID_S', 'LKID_C', 'LPFAT', 'SPLEEN', 'SPLEEN_C',
'BLADDER', 'BLADDER_W', 'UTERUS', 'UTERUS_S', 'PROST', 'SEMV', 'RECTUM', 'RECTUM_W', 'BOWEL', 'BOWEL_W',
'SIGMOID', 'SIGMOID_W', 'ASCCOL', 'ASCCOL_W', 'DESCCOL', 'DESCCOL_W', 'PSOAS', 'POUCH',
'FF_MOR', 'FF_RSUB', 'FF_LSUB', 'FF_SPR', 'FF_PEL', 'FF_LOOP'].forEach(function (s) { S[s] = sid(s); });
var _f = A.NAMES;
_f.RKID = 'R kidney'; _f.LKID = 'L kidney'; _f.RPFAT = 'Perinephric fat'; _f.LPFAT = 'Perinephric fat'; _f.SPLEEN = 'Spleen';
_f.BLADDER = 'Bladder'; _f.UTERUS = 'Uterus'; _f.PROST = 'Prostate'; _f.SEMV = 'Seminal vesicle'; _f.RECTUM = 'Rectum';
_f.BOWEL = 'Bowel'; _f.SIGMOID = 'Sigmoid'; _f.ASCCOL = 'Asc colon'; _f.DESCCOL = 'Desc colon'; _f.PSOAS = 'Psoas'; _f.POUCH = 'Pouch';
_f.FF_MOR = 'Free fluid'; _f.FF_RSUB = 'Free fluid'; _f.FF_LSUB = 'Free fluid'; _f.FF_SPR = 'Free fluid'; _f.FF_PEL = 'Free fluid'; _f.FF_LOOP = 'Free fluid';
var FF = { FF_MOR: 1, FF_RSUB: 1, FF_LSUB: 1, FF_SPR: 1, FF_PEL: 1, FF_LOOP: 1 };
var RECESS_NAMES = { MOR: "Morison's pouch (hepatorenal)", RSUB: 'right subphrenic', LSUB: 'left subphrenic (splenodiaphragmatic)', SPR: 'splenorenal', PEL: 'pelvis', LOOP: 'between bowel loops' };
var X0 = B.P.X0, GBRIGHT = MAT.GBRIGHT, GDARK = MAT.GDARK;
function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
 
var K = {
MIN_STRIPE: 2,  
HIDDEN: { diffuse: 150, ruq: 100, luq: 100, pelvis: 100 },  
THRESH: {  
PEL: { diffuse: 150, ruq: 200, luq: 300, pelvis: 100 },
MOR: { diffuse: 250, ruq: 100, luq: 400, pelvis: 400 },
RSUB: { diffuse: 500, ruq: 300, luq: 700, pelvis: 600 },
LSUB: { diffuse: 600, ruq: 800, luq: 100, pelvis: 700 },
SPR: { diffuse: 900, ruq: 1100, luq: 350, pelvis: 1000 },
LOOP: { diffuse: 1000, ruq: 1000, luq: 1000, pelvis: 1000 }
},
WEIGHT: { PEL: 2, MOR: 1, RSUB: 1, LSUB: 1, SPR: 1, LOOP: 1 },  
TMAX: { PEL: 42, MOR: 30, RSUB: 30, LSUB: 42, SPR: 14, LOOP: 60 },  
TMIN: { LOOP: 12, RSUB: 6 },  
TREND_SHIFT: 200,  
PFAT: 3, CAPSULE: 1,  
BLADDER: {  
empty: { c: [X0, 34, -392], r: [20, 12, 18], w: 5, mL: 18 },
half: { c: [X0, 14, -372], r: [40, 27, 32], w: 3.5, mL: 145 },
full: { c: [X0, 12, -362], r: [55, 30, 45], w: 3, mL: 311 }
},
LOOP_BLOB: { c: [X0, 28, -262], r: [72, 30, 48] }  
};
 
function frame(a0, hint) { a0 = V.norm(a0); var _aW = V.perp(hint, a0), _aC = V.cross(_aW, a0); return [a0, _aC, _aW]; }
function E(c, ax, r) { return { c: c, ax: ax, r: r, br: Math.max(r[0], r[1], r[2]) }; }
 
function _I(e, x, y, z) {
var _c = x - e.c[0], dy = y - e.c[1], _i = z - e.c[2], a = e.ax;
var _9 = (_c * a[0][0] + dy * a[0][1] + _i * a[0][2]) / e.r[0];
var _aa = (_c * a[1][0] + dy * a[1][1] + _i * a[1][2]) / e.r[1];
var _R = (_c * a[2][0] + dy * a[2][1] + _i * a[2][2]) / e.r[2];
return Math.sqrt(_9 * _9 + _aa * _aa + _R * _R);
}
function near(e, x, y, z, pad) { var _c = x - e.c[0], dy = y - e.c[1], _i = z - e.c[2], b = e.br + (pad || 0); return _c * _c + dy * dy + _i * _i <= b * b; }
 
function dist(e, x, y, z, q) { var d = Math.hypot(x - e.c[0], y - e.c[1], z - e.c[2]); return q >= 1 ? d * (1 - 1 / q) : -d * (1 / q - 1); }
function _jD(e, x, y) {  
var _j = e.c[2] - e.br, hi = e.c[2] + e.br;
if (_I(e, x, y, e.c[2]) > 1) {  
var best = -1e9; for (var z = hi; z >= _j; z -= 2) if (_I(e, x, y, z) <= 1) { best = z; break; } return best;
}
for (var k = 0; k < 20; k++) { var m = (_j + hi) / 2; if (_I(e, x, y, m) <= 1) _j = m; else hi = m; }
return _j;
}
 
var RKID = E([-98, -58, -175], frame([0.36, -0.15, 0.92], [0.45, 0.89, 0]), [55, 27, 15]);
var LKID = E([52, -68, -160], frame([-0.36, -0.15, 0.92], [-0.45, 0.89, 0]), [55, 27, 15]);
var _jd = E(RKID.c, RKID.ax, [36, 13, 7]), _is = E(LKID.c, LKID.ax, [36, 13, 7]);
var RFAT = E(RKID.c, RKID.ax, [55 + K.PFAT, 27 + K.PFAT, 15 + K.PFAT]), _dR = E(LKID.c, LKID.ax, [55 + K.PFAT, 27 + K.PFAT, 15 + K.PFAT]);
var SPL = E([94, -56, -138], frame([-0.2, -0.25, 0.95], [-0.725, 0.689, 0]), [60, 35, 20]);
var _i1 = { a: [X0 - 40, -58, -130], b: [X0 - 58, -44, -330], r: 20 }, _i0 = { a: [X0 + 40, -58, -130], b: [X0 + 58, -44, -330], r: 20 };
 
var ASC = { pts: [[-112, 8, -300], [-110, 12, -240], [-104, 20, -190], [-90, 40, -172]], r: 15 };
var DESC = { pts: [[104, 18, -175], [108, 8, -220], [106, 2, -270], [98, 0, -305]], r: 14 };
var SIG = { pts: [[98, 0, -305], [78, -14, -318], [52, -36, -322], [X0 + 8, -50, -318]], r: 13 };
var RECT = { pts: [[X0, -54, -322], [X0, -58, -372], [X0, -60, -412]], r: 11 };
function _gR(T, x, y, z) {  
var p = T.pts, best = 1e9;
for (var i = 0; i < p.length - 1; i++) {
var a = p[i], b = p[i + 1], _c = b[0] - a[0], dy = b[1] - a[1], _i = b[2] - a[2];
var px = x - a[0], _h = y - a[1], _u = z - a[2], t = (px * _c + _h * dy + _u * _i) / (_c * _c + dy * dy + _i * _i);
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _n = px - _c * t, _r = _h - dy * t, _D = _u - _i * t, d = Math.sqrt(_n * _n + _r * _r + _D * _D);
if (d < best) best = d;
}
return best;
}
var LOOPS = [
E([X0 - 55, 38, -215], frame([1, 0.2, 0.3], [0, 1, 0]), [22, 14, 13]), E([X0 - 10, 44, -232], frame([0.7, 0, 1], [0, 1, 0]), [20, 12, 14]),
E([X0 + 40, 36, -218], frame([1, -0.2, 0.5], [0, 1, 0]), [21, 13, 13]), E([X0 - 62, 30, -262], frame([0.3, 0.1, 1], [0, 1, 0]), [19, 13, 12]),
E([X0 + 8, 40, -280], frame([1, 0, 0.2], [0, 1, 0]), [24, 13, 13]), E([X0 + 55, 32, -268], frame([0.4, 0, 1], [0, 1, 0]), [18, 12, 12]),
E([X0 - 28, 16, -250], frame([1, 0.3, 0], [0, 1, 0]), [20, 12, 12]), E([X0 + 30, 14, -246], frame([0.8, 0, 0.6], [0, 1, 0]), [19, 12, 12]),
E([X0 - 40, 46, -300], frame([1, 0, 0.4], [0, 1, 0]), [20, 12, 12]), E([X0 + 26, 48, -304], frame([1, 0, -0.4], [0, 1, 0]), [19, 12, 12])
];
var _iP = [E([X0 - 20, 20, -340], frame([1, 0, 0.3], [0, 1, 0]), [22, 13, 13]), E([X0 + 24, 28, -352], frame([1, 0, -0.3], [0, 1, 0]), [20, 12, 12]), E([X0 + 2, 34, -376], frame([1, 0.2, 0], [0, 1, 0]), [18, 11, 11])];
var _iq = 2.5;
 
var BL = null, UT = null, _eB = null, PR = null, SV = null;
function _eQ(c) {
var b = K.BLADDER[c.bladder] || K.BLADDER.full;
BL = E(b.c.slice(), frame([1, 0, 0], [0, 1, 0]), b.r.slice()); BL.w = b.w; BL.mL = b.mL;
if (c.sex === 'f') {
var ax = frame([0, 0.45, 0.89], [0, 1, 0]);  
 
var d = [0, -0.99, 0.15], rb = 1 / Math.sqrt((d[1] / BL.r[1]) * (d[1] / BL.r[1]) + (d[2] / BL.r[2]) * (d[2] / BL.r[2]));
var cy = BL.c[1] + d[1] * (rb + 16), _cg = BL.c[2] + d[2] * (rb + 16);
UT = E([X0, cy, _cg], ax, [40, 25, 15]); _eB = E([X0, cy, _cg], ax, [26, 7, 2.5]);
PR = null; SV = null;
} else {
UT = null; _eB = null;
PR = E([X0, BL.c[1] - 6, BL.c[2] - BL.r[2] + 4], frame([1, 0, 0], [0, 1, 0]), [20, 14, 11]);  
SV = [E([X0 - 16, BL.c[1] - BL.r[1] - 4, BL.c[2] - BL.r[2] + 14], frame([0.8, -0.3, 0.5], [0, 1, 0]), [16, 6, 7]),
E([X0 + 16, BL.c[1] - BL.r[1] - 4, BL.c[2] - BL.r[2] + 14], frame([-0.8, -0.3, 0.5], [0, 1, 0]), [16, 6, 7])];
}
}
 
var COATS = {
MOR: { sid: S.FF_MOR, parts: [{ kind: 'cap', e: RFAT, dir: V.norm([-0.3, 0.85, 0.4]), cosEdge: Math.cos(78 * V.DEG) },
{ kind: 'cap', e: { c: B.P.liverR2.c, ax: frame([1, 0, 0], [0, 1, 0]), r: B.P.liverR2.r, br: 80 }, dir: V.norm([-0.25, 0.15, -0.95]), cosEdge: Math.cos(48 * V.DEG), zMax: -190 }], t: 0 },
RSUB: { sid: S.FF_RSUB, parts: [{ kind: 'sheet', cx: -110, cy: -8, rho: 72 }], t: 0 },
LSUB: { sid: S.FF_LSUB, parts: [{ kind: 'cap', e: SPL, dir: V.norm([0.5, -0.4, 0.75]), cosEdge: Math.cos(88 * V.DEG) }], t: 0 },  
SPR: { sid: S.FF_SPR, parts: [{ kind: 'cap', e: _dR, dir: V.norm([0.75, 0.45, 0.45]), cosEdge: Math.cos(62 * V.DEG) }], t: 0 },
PEL: { sid: S.FF_PEL, parts: [{ kind: 'cap', e: null, which: 'bladder', dir: V.norm([0, -1, 0.35]), cosEdge: Math.cos(88 * V.DEG), tfFemale: 0.3 },
{ kind: 'cap', e: null, which: 'uterus', dir: V.norm([0, -0.9, -0.4]), cosEdge: Math.cos(75 * V.DEG) }], t: 0 },
LOOP: { sid: S.FF_LOOP, parts: [{ kind: 'blob' }], t: 0 }
};
var ORDER = ['PEL', 'MOR', 'RSUB', 'LSUB', 'SPR', 'LOOP'];
function _do(part, e, t, x, y, z) {
if (!e || t <= 0) return false;
if (part.tfFemale != null && UT) t *= part.tfFemale;  
if (part.zMax != null && z > part.zMax) return false;
if (!near(e, x, y, z, t + 2)) return false;
var q = _I(e, x, y, z); if (q <= 1) return false;
var d = dist(e, x, y, z, q); if (d > t) return false;
var _bL = x - e.c[0], _ga = y - e.c[1], _bM = z - e.c[2], _iG = Math.hypot(_bL, _ga, _bM) || 1;
var _hz = (_bL * part.dir[0] + _ga * part.dir[1] + _bM * part.dir[2]) / _iG;
var w = smooth((_hz - part.cosEdge) / (1 - part.cosEdge));
return d <= t * Math.sqrt(w);
}
function _jm(part, t, x, y, z) {
if (t <= 0) return false;
var _v = ((x - part.cx) * (x - part.cx) + (y - part.cy) * (y - part.cy)) / (part.rho * part.rho);
if (_v >= 1) return false;
var f = B.floorZ(x, y) - B.P.diaHalf;  
var tl = t * Math.sqrt(smooth(1 - _v));
return z < f && z >= f - tl;
}
var _bc = null;
function _hn(t, x, y, z) {
if (t <= 0) return false;
if (!_bc || _bc.t !== t) { var s = t / 40, b = K.LOOP_BLOB; _bc = E(b.c, frame([1, 0, 0], [0, 1, 0]), [b.r[0] * s, b.r[1] * s, b.r[2] * s]); _bc.t = t; }
if (!near(_bc, x, y, z)) return false;
if (BL && _I(BL, x, y, z) <= 1 + 6 / BL.br) return false;  
return _I(_bc, x, y, z) <= 1;
}
function coatHit(id, x, y, z) {
var c = COATS[id], t = c.t; if (t <= 0) return false;
for (var i = 0; i < c.parts.length; i++) {
var p = c.parts[i];
if (p.kind === 'cap') { var e = p.e || (p.which === 'bladder' ? BL : UT); if (_do(p, e, t, x, y, z)) return true; }
else if (p.kind === 'sheet') { if (_jm(p, t, x, y, z)) return true; }
else if (_hn(t, x, y, z)) return true;
}
return false;
}
 
var CASE = { volume: 0, source: 'diffuse', sex: 'f', bladder: 'full', position: 'supine' };
function getCase() { return Object.assign({}, CASE); }
function thresholds(c) {
var out = {}, trend = c.position === 'trend';
ORDER.forEach(function (id) {
var T = K.THRESH[id][c.source] != null ? K.THRESH[id][c.source] : K.THRESH[id].diffuse;
if (trend) T = id === 'PEL' ? T + K.TREND_SHIFT : Math.max(50, T - K.TREND_SHIFT);
out[id] = T;
});
return out;
}
 
function tableFor(id) {
var F = Z$.FLUID && Z$.FLUID.tables; if (!F) return null;
var key = id === 'PEL' ? 'PEL_' + CASE.bladder + '_' + CASE.sex : id === 'LOOP' ? 'LOOP_' + CASE.bladder : id;
return F[key] || F[id] || null;
}
var _hO = { MOR: 90, RSUB: 110, LSUB: 75, SPR: 45, PEL: 120, LOOP: 60 };  
function volumeOfT(id, t) {
var T = tableFor(id);
if (T && T.length > 1) {
if (t <= T[0][0]) return T[0][1];
for (var i = 1; i < T.length; i++) if (t <= T[i][0]) { var f = (t - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * f; }
var a = T[T.length - 2], b = T[T.length - 1]; return b[1] + (t - b[0]) / (b[0] - a[0]) * (b[1] - a[1]);
}
return _hO[id] * 0.5 * t / 10;  
}
function tOfVolume(id, mL) {
var _j = 0, hi = 80;
for (var k = 0; k < 40; k++) { var m = (_j + hi) / 2; if (volumeOfT(id, m) < mL) _j = m; else hi = m; }
return (_j + hi) / 2;
}
function targets(c) {
c = c || CASE;
var _bt = c.volume || 0, H = Math.min(_bt, K.HIDDEN[c.source] != null ? K.HIDDEN[c.source] : K.HIDDEN.diffuse), D = _bt - H;
var T = thresholds(c), pos = ORDER.filter(function (id) { return _bt > 0 && _bt >= T[id]; });
var out = { volume: _bt, hidden: H, drawn: D, thresholds: T, recesses: {}, positive: pos.slice(), overflow: 0 };
ORDER.forEach(function (id) { out.recesses[id] = { id: id, name: RECESS_NAMES[id], threshold: T[id], positive: pos.indexOf(id) >= 0, share: 0, t: 0, mL: 0 }; });
if (!pos.length || D <= 0) return out;
 
 
 
 
var fixed = {}, _hX = 0, left, flexW;
function _cp(id) { return K.WEIGHT[id] * (_bt - T[id]); }
while (_hX++ < 12) {
var _a0 = false; left = D; flexW = 0;
pos.forEach(function (id) { if (fixed[id] != null) left -= fixed[id]; else flexW += _cp(id); });
pos.forEach(function (id) {
if (fixed[id] != null) return;
var s = flexW > 0 ? Math.max(0, left) * _cp(id) / flexW : 0;
var _gX = volumeOfT(id, K.TMIN[id] || K.MIN_STRIPE), _gW = volumeOfT(id, K.TMAX[id]);
if (s < _gX) { fixed[id] = _gX; _a0 = true; }
else if (s > _gW) { fixed[id] = _gW; _a0 = true; }
});
if (!_a0) break;
}
left = D; flexW = 0;
pos.forEach(function (id) { if (fixed[id] != null) left -= fixed[id]; else flexW += _cp(id); });
var _bm = 0;
pos.forEach(function (id) {
var r = out.recesses[id];
r.share = fixed[id] != null ? fixed[id] : (flexW > 0 ? Math.max(0, left) * _cp(id) / flexW : 0);
r.t = Math.min(K.TMAX[id], Math.max(K.TMIN[id] || K.MIN_STRIPE, tOfVolume(id, r.share)));
r.mL = volumeOfT(id, r.t);
_bm += r.mL;
});
 
 
var _av = D - _bm, _hY = 0;
while (_av > 0.5 && _hY++ < 4) {
var _cT = 0; pos.forEach(function (id) { _cT += Math.max(0, volumeOfT(id, K.TMAX[id]) - out.recesses[id].mL); });
if (_cT <= 0.5) break;
var take = Math.min(_av, _cT);
pos.forEach(function (id) {
var r = out.recesses[id], cap = volumeOfT(id, K.TMAX[id]), free = Math.max(0, cap - r.mL); if (free <= 0) return;
r.share = r.mL + take * free / _cT;
r.t = Math.min(K.TMAX[id], Math.max(K.TMIN[id] || K.MIN_STRIPE, tOfVolume(id, r.share)));
r.mL = volumeOfT(id, r.t);
});
_bm = 0; pos.forEach(function (id) { _bm += out.recesses[id].mL; }); _av = D - _bm;
}
out.overflow = Math.max(0, D - _bm);
return out;
}
function apply() {
var t = targets();
ORDER.forEach(function (id) { COATS[id].t = t.recesses[id].t; });
_eQ(CASE);
return t;
}
function setCase(c) {
if (c) for (var k in c) if (c[k] !== undefined) CASE[k] = c[k];
if (!(CASE.volume > 0)) CASE.volume = 0;
B.setPosition(CASE.position);
return apply();
}
function setCoat(id, t) { COATS[id].t = t; }  
function coatT(id) { return COATS[id].t; }
 
function _cV(e, x, y, z, wall, inner, outer, _jo, sOuter) {  
var q = _I(e, x, y, z); if (q > 1) return 0;
var d = -dist(e, x, y, z, q);
return d <= wall ? outer * 256 + sOuter : inner * 256 + _jo;
}
function kidney(e, sin, fat, x, y, z, _jp, _ju, sC, _jk) {
if (!near(e, x, y, z, K.PFAT + 1)) return 0;
var q = _I(e, x, y, z);
if (q <= 1) {
if (_I(sin, x, y, z) <= 1) return MAT.KSINUS * 256 + _ju;
return (-dist(e, x, y, z, q) <= K.CAPSULE ? GBRIGHT * 256 + sC : MAT.KCORTEX * 256 + _jp);
}
if (_I(fat, x, y, z) <= 1) return MAT.PFAT * 256 + _jk;
return 0;
}
function _fU(e, x, y, z) {
if (!near(e, x, y, z)) return 0;
var q = _I(e, x, y, z); if (q > 1) return 0;
return -dist(e, x, y, z, q) <= _iq ? GBRIGHT * 256 + S.BOWEL_W : MAT.AIR * 256 + S.BOWEL;
}
function _c5(T, x, y, z, _jl, sW, wall) {
var d = _gR(T, x, y, z); if (d > T.r) return 0;
return d > T.r - (wall || 2.5) ? GBRIGHT * 256 + sW : MAT.AIR * 256 + _jl;
}
function _gS(T, x, y, z) {
var d = _gR({ pts: [T.a, T.b] }, x, y, z); return d <= T.r;
}
var _iX = 16;
function classify(x, y, z) {
if (z > -20 || y < -135 || x < -175 || x > 150) return 0;
if (!BL) _eQ(CASE);
var g, i;
g = _fm.classify(x, y, z); if (g) return g;  
 
if (z < -150) {
if (x < -70) { g = _c5(ASC, x, y, z, S.ASCCOL, S.ASCCOL_W); if (g) return g; }
if (x > 70) { g = _c5(DESC, x, y, z, S.DESCCOL, S.DESCCOL_W); if (g) return g; }
if (z < -280 && y < 40) { g = _c5(SIG, x, y, z, S.SIGMOID, S.SIGMOID_W); if (g) return g; g = _c5(RECT, x, y, z, S.RECTUM, S.RECTUM_W, 3); if (g) return g; }
if (y > 0) {
for (i = 0; i < LOOPS.length; i++) { g = _fU(LOOPS[i], x, y, z); if (g) return g; }
if (CASE.bladder !== 'full' && z < -320) { var n = CASE.bladder === 'empty' ? 3 : 1; for (i = 0; i < n; i++) { g = _fU(_iP[i], x, y, z); if (g) return g; } }
}
}
 
if (coatHit('RSUB', x, y, z)) return MAT.FLUID * 256 + S.FF_RSUB;
if (coatHit('LSUB', x, y, z)) return MAT.FLUID * 256 + S.FF_LSUB;
if (coatHit('SPR', x, y, z)) return MAT.FLUID * 256 + S.FF_SPR;
 
g = kidney(RKID, _jd, RFAT, x, y, z, S.RKID, S.RKID_S, S.RKID_C, S.RPFAT); if (g) return g;
g = kidney(LKID, _is, _dR, x, y, z, S.LKID, S.LKID_S, S.LKID_C, S.LPFAT); if (g) return g;
if (near(SPL, x, y, z)) { var _gp = _I(SPL, x, y, z); if (_gp <= 1) return (-dist(SPL, x, y, z, _gp) <= 1 ? GBRIGHT * 256 + S.SPLEEN_C : MAT.SPLEEN * 256 + S.SPLEEN); }
 
if (z < -280) {
g = _cV(BL, x, y, z, BL.w, MAT.FLUID, GBRIGHT, S.BLADDER, S.BLADDER_W); if (g) return g;
if (COATS.PEL.t > 0 && _do(COATS.PEL.parts[0], BL, COATS.PEL.t, x, y, z)) return MAT.FLUID * 256 + S.FF_PEL;
if (UT) {
if (near(UT, x, y, z)) { if (_I(_eB, x, y, z) <= 1) return GBRIGHT * 256 + S.UTERUS_S; if (_I(UT, x, y, z) <= 1) return MAT.UTERUS * 256 + S.UTERUS; }
if (COATS.PEL.t > 0 && _do(COATS.PEL.parts[1], UT, COATS.PEL.t, x, y, z)) return MAT.FLUID * 256 + S.FF_PEL;
} else {
if (PR && near(PR, x, y, z) && _I(PR, x, y, z) <= 1) return MAT.PROST * 256 + S.PROST;
if (SV) for (i = 0; i < 2; i++) if (near(SV[i], x, y, z) && _I(SV[i], x, y, z) <= 1) return GDARK * 256 + S.SEMV;
}
}
 
if (coatHit('MOR', x, y, z)) return MAT.FLUID * 256 + S.FF_MOR;
if (coatHit('LOOP', x, y, z)) return MAT.FLUID * 256 + S.FF_LOOP;
if (z < -120 && y < -20) { if (_gS(_i1, x, y, z) || _gS(_i0, x, y, z)) return MAT.MUSCLE * 256 + S.PSOAS; }
 
if (z < -280 && BL && _I(BL, x, y, z) > 1) {
var _i4 = _I(BL, x, y, z), _cj = dist(BL, x, y, z, _i4);
if (_cj <= _iX && (y - BL.c[1]) < 0) return MAT.SOFT * 256 + S.POUCH;
}
return 0;
}
B.setAbdomen(classify);
B.setDomeTop(function (x, y) { if (Math.abs(x - SPL.c[0]) > SPL.br || Math.abs(y - SPL.c[1]) > SPL.br) return -1e9; var _ez = _jD(SPL, x, y); return _ez > -1e8 ? _ez + COATS.LSUB.t : _ez; });  
_fm.setCase({ contents: 'empty', volume: 0, age: 40, weight: 70 });  
 
function along(e, dir, k) { return V.add(e.c, V.mul(V.norm(dir), k)); }
var L = {
RKID_C: RKID.c.slice(), RKID_UP: along(RKID, RKID.ax[0], 40), RKID_LO: along(RKID, RKID.ax[0], -40),
MOR: along(RFAT, [-0.3, 0.85, 0.4], 22 + 8),  
LTIP: [B.P.liverR2.c[0] - 10, B.P.liverR2.c[1] + 5, B.P.liverR2.c[2] - B.P.liverR2.r[2] + 12],
RDOME: [-118, -6, 0], RDIA_LAT: [-150, -10, 0],  
LKID_C: LKID.c.slice(), LKID_UP: along(LKID, LKID.ax[0], 40), LKID_LO: along(LKID, LKID.ax[0], -40),
SPL_C: SPL.c.slice(), SPL_UP: along(SPL, SPL.ax[0], 45), SPL_LO: along(SPL, SPL.ax[0], -45),
SPR: along(_dR, [0.6, 0.5, 0.6], 22 + 8), LDIA: [98, -50, 0],
BL_C: function () { return BL.c.slice(); }, BL_DOME: function () { return [BL.c[0], BL.c[1], BL.c[2] + BL.r[2]]; }, BL_BASE: function () { return [BL.c[0], BL.c[1], BL.c[2] - BL.r[2]]; },
BL_R: function () { return [BL.c[0] - BL.r[0], BL.c[1], BL.c[2]]; }, BL_L: function () { return [BL.c[0] + BL.r[0], BL.c[1], BL.c[2]]; },
POUCH: function () { return [BL.c[0], BL.c[1] - BL.r[1] - 8, BL.c[2]]; },
UT_C: function () { return UT ? UT.c.slice() : [X0, BL.c[1] - BL.r[1] - 10, BL.c[2] + 20]; },
RECT: [X0, -58, -372], PR_C: function () { return PR ? PR.c.slice() : [X0, -6, -412]; }
};
L.RDOME[2] = B.floorZ(L.RDOME[0], L.RDOME[1]); L.RDIA_LAT[2] = B.floorZ(L.RDIA_LAT[0], L.RDIA_LAT[1]); L.LDIA[2] = B.floorZ(L.LDIA[0], L.LDIA[1]);
 
function traceRecesses(log) {
var name = function (c) { return SIDS[c & 255] || '?'; };
function _w(title, _H, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 1) { var m = name(A.classify(_H[0] + d[0] * s, _H[1] + d[1] * s, _H[2] + d[2] * s)); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('  ' + title.padEnd(34) + out.join(' '));
}
var t = targets();
log('\nRECESSES  case ' + JSON.stringify(CASE) + '  hidden ' + t.hidden + ' mL, drawn ' + t.drawn.toFixed(0) + ' mL');
ORDER.forEach(function (id) { var r = t.recesses[id]; log('  ' + id.padEnd(5) + (r.positive ? 'positive' : 'negative').padEnd(9) + 'threshold ' + String(r.threshold).padStart(5) + '  share ' + r.share.toFixed(0).padStart(5) + ' mL  coat t ' + r.t.toFixed(1) + ' mm  (table: ' + (tableFor(id) ? 'yes' : 'estimate') + ')'); });
log('  material sequences (mm from the start point):');
_w("Morison's: R kidney centre → liver", RKID.c, [-0.3, 0.85, 0.4], 90);
_w('liver tip: liver tip landmark → down', L.LTIP, [-0.2, 0.15, -0.97], 60);
_w('R subphrenic: lateral liver → up', [-110, -8, -120], [0, 0, 1], 120);
_w('L subphrenic: spleen centre → up-lat', SPL.c, [0.35, -0.2, 0.9], 90);
_w('splenorenal: L kidney centre → spleen', LKID.c, [0.6, 0.5, 0.6], 90);
_w('pelvis: bladder centre → back', BL.c, [0, -1, 0.35], 90);
_w('pelvis: bladder centre → down/back', BL.c, [0, -0.6, -0.8], 90);
_w('loops: blob centre → up', K.LOOP_BLOB.c, [0, 0, 1], 80);
_w('suprapubic: skin → bladder', [X0, B.skinY(X0, -350), -350], [0, -1, 0], 160);
}
Z$.Abdomen = {
K: K, S: S, L: L, FF: FF, ORDER: ORDER, RECESS_NAMES: RECESS_NAMES, COATS: COATS,
getCase: getCase, setCase: setCase, targets: targets, thresholds: thresholds, setCoat: setCoat, coatT: coatT,
volumeOfT: volumeOfT, tOfVolume: tOfVolume, tableFor: tableFor, apply: apply,
classify: classify, coatHit: coatHit, traceRecesses: traceRecesses,
organs: function () { return { RKID: RKID, LKID: LKID, SPL: SPL, BL: BL, UT: UT, PR: PR, SV: SV, LOOPS: LOOPS, ASC: ASC, DESC: DESC, SIG: SIG, RECT: RECT }; },
isFluid: function (_2) { return !!FF[SIDS[_2]]; }
};
setCase();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, A = Z$.Anatomy, MAT = A.MAT;
function geom(pose, D) {
var R = pose.R || 0, half = ((pose.fov || 90) / 2) * Math.PI / 180;
return { R: R, half: half, yTop: R * Math.cos(half), yBot: R + D, xMax: (R + D) * Math.sin(half), apex: pose.apex || pose.tip };
}
function _ho(pose, D, nb, step, g) {
var _b = g.apex, n = pose.n, L = pose.L, R = g.R, half = g.half;
var d = new Float64Array(nb), k = new Uint8Array(nb), b, t;
for (b = 0; b < nb; b++) {
var ang = -half + (b / (nb - 1)) * 2 * half, _aS = Math.sin(ang), _aF = Math.cos(ang);
d[b] = D + 1;
for (t = 1.5; t < D; t += step) {
var _A = R + t, _eC = _aS * _A, _bu = _aF * _A;
var m = A.blocking(_b[0] + n[0] * _bu + L[0] * _eC, _b[1] + n[1] * _bu + L[1] * _eC, _b[2] + n[2] * _bu + L[2] * _eC);
if (m) { d[b] = t; k[b] = m === MAT.AIR ? 1 : 2; break; }
}
}
return { d: d, k: k, nb: nb };
}
var _cY = null;  
function rasterBegin(pose, _dt, px, _0) {
_0 = _0 || {};
var D = _dt, g = geom(pose, D), R = g.R, half = g.half;
var W = Math.ceil(2 * g.xMax / px) + 1, _P = Math.ceil((g.yBot - g.yTop) / px) + 1;
if (Z$.Body && Z$.Body.setSlab) Z$.Body.setSlab(pose.N, OPT.spineSlab);
var blk = _0.noBlock ? null : _ho(pose, D, _0.bins || 161, _0.step || 1, g);
if (_cY == null) _cY = MAT.SOFT * 256 + (A.SIDX.SKIN || 0);
var codes = new Uint16Array(W * _P), inS = new Uint8Array(W * _P);
var _dY = A.SIDS.length, cnt = new Float64Array(_dY), sx = new Float64Array(_dY), sy = new Float64Array(_dY);
var act = A.cull(g.apex, pose.N, px);
return { W: W, H: _P, px: px, D: D, R: R, half: half, yTop: g.yTop, codes: codes, inS: inS, cnt: cnt, sx: sx, sy: sy, pose: pose, blk: blk,
act: act, apex: g.apex, yBot: g.yBot, binIdx: _0.keepBins && blk ? new Uint16Array(W * _P) : null };
}
function rasterRows(r, _bJ, _K) {
if (Z$.Body && Z$.Body.setSlab) Z$.Body.setSlab(r.pose.N, OPT.spineSlab);
var _bo = MAT.SHADOW * 256 + A.SIDX.SHADOW, _et = 2.5;
var W = r.W, px = r.px, R = r.R, half = r.half, blk = r.blk, codes = r.codes, inS = r.inS, cnt = r.cnt, sx = r.sx, sy = r.sy;
var pose = r.pose, _b = r.apex, n = pose.n, L = pose.L, act = r.act;
var halfW = W * px / 2, _ej = r.yBot * r.yBot, _ef = R * R, _ev = Math.tan(half), i, j;
if (_K > r.H) _K = r.H;
for (j = _bJ; j < _K; j++) {
var y = r.yTop + (j + 0.5) * px;
var _aE = _b[0] + n[0] * y, by = _b[1] + n[1] * y, bz = _b[2] + n[2] * y;
for (i = 0; i < W; i++) {
var x = (i + 0.5) * px - halfW;
if (Math.abs(x) > y * _ev) continue;
var _v = x * x + y * y;
if (_v > _ej || _v < _ef) continue;
var k = j * W + i;
inS[k] = 1;
var rho = Math.sqrt(_v), c;
if (blk) {
var _s = Math.round((Math.atan2(x, y) + half) / (2 * half) * (blk.nb - 1));
if (_s < 0) _s = 0; else if (_s >= blk.nb) _s = blk.nb - 1;
if (r.binIdx) r.binIdx[k] = _s;
if (rho - R > blk.d[_s] + _et) { codes[k] = _bo; cnt[_bo & 255]++; continue; }  
}
c = A.classify(_aE + L[0] * x, by + L[1] * x, bz + L[2] * x, act);
 
 
if (!c && R > 0 && rho - R < 14) c = _cY;
codes[k] = c;
if (c) { var s = c & 255; cnt[s]++; sx[s] += x; sy[s] += y; }
}
}
}
function raster(pose, _dt, px, _0) {
var r = rasterBegin(pose, _dt, px, _0);
rasterRows(r, 0, r.H);
return r;
}
var _b9 = null;
function _hg() {
_b9 = new Float64Array(4098);
for (var i = 0; i <= 4097; i++) _b9[i] = Math.atan((i / 2048) - 1);
return _b9;
}
function rasterRefineRows(r, _v, _bJ, _K) {
if (Z$.Body && Z$.Body.setSlab) Z$.Body.setSlab(r.pose.N, OPT.spineSlab);
var _bo = MAT.SHADOW * 256 + A.SIDX.SHADOW, _et = 2.5;
var W = r.W, px = r.px, R = r.R, half = r.half, blk = r.blk, codes = r.codes, inS = r.inS, cnt = r.cnt, _jz = r.sx, _jA = r.sy;
var pose = r.pose, _b = r.apex, n = pose.n, L = pose.L, act = r.act;
var halfW = W * px / 2, _ej = r.yBot * r.yBot, _ef = R * R, _ev = Math.tan(half);
var _c7 = _v.W, _hZ = _v.H, _eY = _v.codes, _id = _v.inS, _ec = _v.px, _h0 = _c7 * _ec / 2, _jQ = _v.yTop;
var at = _b9 || _hg(), _dW = blk ? blk.nb - 1 : 0, _hf = _dW / (2 * half);
if (_K > r.H) _K = r.H;
for (var j = _bJ; j < _K; j++) {
var y = r.yTop + (j + 0.5) * px;
var _aE = _b[0] + n[0] * y, by = _b[1] + n[1] * y, bz = _b[2] + n[2] * y;
var _cC = Math.floor((y - _jQ) / _ec);
for (var i = 0; i < W; i++) {
var x = (i + 0.5) * px - halfW;
if (Math.abs(x) > y * _ev) continue;
var _cQ = x * x + y * y;
if (_cQ > _ej || _cQ < _ef) continue;
var k = j * W + i;
inS[k] = 1;
var c;
if (blk) {
var _ey = ((x / y) + 1) * 2048;  
var _s = Math.round((at[_ey < 0 ? 0 : _ey > 4096 ? 4096 : Math.round(_ey)] + half) * _hf);
if (_s < 0) _s = 0; else if (_s > _dW) _s = _dW;
if (r.binIdx) r.binIdx[k] = _s;
var _aD = R + blk.d[_s] + _et;
if (_cQ > _aD * _aD) { codes[k] = _bo; cnt[_bo & 255]++; continue; }
}
 
var _bi = Math.floor((x + _h0) / _ec), _aZ = -1;
if (_bi > 0 && _bi < _c7 - 1 && _cC > 0 && _cC < _hZ - 1) {
_aZ = _eY[_cC * _c7 + _bi];
for (var _ag = -1; _ag <= 1 && _aZ >= 0; _ag++) for (var _af = -1; _af <= 1; _af++) {
var _S = (_cC + _ag) * _c7 + (_bi + _af);
if (!_id[_S] || _eY[_S] !== _aZ) { _aZ = -1; break; }
}
}
if (_aZ >= 0 && _aZ !== _bo) c = _aZ;
else {
c = A.classify(_aE + L[0] * x, by + L[1] * x, bz + L[2] * x, act);
if (!c && R > 0 && Math.sqrt(_cQ) - R < 14) c = _cY;
}
codes[k] = c;
if (c) { var s = c & 255; cnt[s]++; _jz[s] += x; _jA[s] += y; }
}
}
}
var _fg = { LAFUN: 'LA', RAFUN: 'RA' };
var _b7 = { LTIP: 'LIVER', SDIA: 'DIAPHRAGM' };  
function foldName(sid) {
if (_fg[sid]) return _fg[sid];
if (sid.length > 2 && sid.charAt(sid.length - 2) === '_') { var t = sid.slice(-1); if (t === 'W' || t === 'S' || t === 'C') return sid.slice(0, -2); }
return sid;
}
function areas(r) {
var out = {}, a = r.px * r.px / 100;
for (var s = 1; s < A.SIDS.length; s++) {
if (!r.cnt[s]) continue;
var _T = A.SIDS[s], name = foldName(_T);
out[name] = (out[name] || 0) + r.cnt[s] * a;
if (_b7[_T]) out[_b7[_T]] = (out[_b7[_T]] || 0) + r.cnt[s] * a;
}
return out;
}
var LABELLED = ['LV', 'RV', 'LA', 'RA', 'AOROOT', 'AOASC', 'ARCH', 'DAO', 'MPA', 'RPA', 'LPA', 'IVC', 'HEPV', 'CS', 'SPINE',
'LUPV', 'LLPV', 'RUPV', 'RLPV', 'LVOT', 'RVOT', 'MV', 'TV', 'AV', 'PV', 'PAPAL', 'PAPPM', 'IVS', 'LIVER',
'ANTRUM', 'GBODY', 'FUNDUS', 'PYLORUS', 'DUOD', 'PANC', 'SMA', 'CELIAC', 'SPLV', 'GB', 'COLON', 'RECTUS',
 
'LTIP', 'DIAPHRAGM', 'RKID', 'LKID', 'SPLEEN', 'BLADDER', 'UTERUS', 'PROST', 'SEMV', 'RECTUM', 'BOWEL', 'SIGMOID', 'ASCCOL', 'DESCCOL', 'PSOAS',
'FF_TIP', 'FF_MOR', 'FF_RSUB', 'FF_LSUB', 'FF_SPR', 'FF_PEL', 'FF_LOOP', 'PUBIS', 'ILIUM', 'SACRUM', 'LUNG'];
 
var _fP = { DIAPHRAGM: 0.6, SDIA: 0.3, LUNG: 3, RIB: 1, PSOAS: 1.5, FF_TIP: 0.15, FF_MOR: 0.15, FF_RSUB: 0.15, FF_LSUB: 0.15, FF_SPR: 0.15, FF_PEL: 0.15, FF_LOOP: 0.3 };
function _iA(sid) {  
var out = [];
for (var s = 1; s < A.SIDS.length; s++) { var _T = A.SIDS[s]; if (foldName(_T) === sid || (_b7[_T] === sid && LABELLED.indexOf(_T) < 0)) out.push(s); }
return out;
}
function labels(r, _fY) {
var _g = [], a = r.px * r.px / 100, halfW = r.W * r.px / 2;
LABELLED.forEach(function (sid) {
var _ar = _iA(sid); if (!_ar.length) return;
var c = 0, _gL = 0, _gM = 0, _fF = {};
_ar.forEach(function (s) { c += r.cnt[s]; _gL += r.sx[s]; _gM += r.sy[s]; _fF[s] = 1; });
var min = (sid === 'MV' || sid === 'TV' || sid === 'AV' || sid === 'PV') ? 0.08 : (_fP[sid] != null ? Math.max(_fP[sid], _fY || 0) : (_fY || 0.5));
if (c * a < min) return;
var cx = _gL / c, cy = _gM / c;
 
var gi = Math.round((cx + halfW) / r.px - 0.5), _ct = Math.round((cy - r.yTop) / r.px - 0.5), best = null, _aD = 1e9;
for (var _aQ = 0; _aQ < 60 && !best; _aQ += 2) {
for (var _ag = -_aQ; _ag <= _aQ; _ag += 1) for (var _af = -_aQ; _af <= _aQ; _af += 1) {
if (Math.max(Math.abs(_af), Math.abs(_ag)) !== _aQ && _aQ) continue;
var _cz = gi + _af, _cD = _ct + _ag; if (_cz < 0 || _cD < 0 || _cz >= r.W || _cD >= r.H) continue;
var code = r.codes[_cD * r.W + _cz] & 255;
if (_fF[code]) { var d = _af * _af + _ag * _ag; if (d < _aD) { _aD = d; best = [_cz, _cD]; } }
}
}
if (!best) return;
_g.push({ sid: sid, name: A.NAMES[sid] || sid, x: (best[0] + 0.5) * r.px - halfW, y: r.yTop + (best[1] + 0.5) * r.px, area: c * a });
});
return _g;
}
 
var BASE = [], TEX = [];
function _o(m, base, _ex) { if (m == null) return; BASE[m] = base; TEX[m] = _ex; }
_o(MAT.BG, 0.075, 0.5); _o(MAT.BLOOD, 0.012, 0.6); _o(MAT.MYO, 0.47, 0.28); _o(MAT.WALL, 0.58, 0.2);
_o(MAT.VALVE, 0.97, 0.05); _o(MAT.PERI, 0.85, 0.15); _o(MAT.PAP, 0.52, 0.25); _o(MAT.LIVER, 0.28, 0.3);
_o(MAT.AIR, 0.98, 0.08); _o(MAT.BONE, 0.95, 0.1); _o(MAT.SOFT, 0.42, 0.4); _o(MAT.DIAPH, 0.82, 0.18); _o(MAT.SHADOW, 0.02, 0.5);  
 
_o(MAT.FLUID, 0.012, 0.6);  
_o(MAT.FLUIDB, 0.012, 0.6);  
_o(MAT.SOLID, 0.62, 0.55);  
_o(MAT.PANC, 0.5, 0.3);  
_o(MAT.GBRIGHT, 0.86, 0.12);  
_o(MAT.GDARK, 0.2, 0.3);  
_o(MAT.FATR, 0.9, 0.1);  
_o(MAT.MUSCLE, 0.3, 0.45);  
_o(MAT.FAT, 0.42, 0.4);  
_o(MAT.RFAT, 0.5, 0.3);  
 
_o(MAT.KCORTEX, 0.25, 0.35);  
_o(MAT.KSINUS, 0.78, 0.2);  
_o(MAT.SPLEEN, 0.33, 0.22);  
_o(MAT.PFAT, 0.6, 0.25);  
_o(MAT.UTERUS, 0.36, 0.3);  
_o(MAT.PROST, 0.4, 0.3);  
var OPT = { spineSlab: 0, enhance: false, enhanceGain: 0.55, enhanceLen: 40 };  
function setOptions(_b) { for (var k in _b) if (_b[k] !== undefined) OPT[k] = _b[k]; }
function _aJ(x, y, z) {
var h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
h = (h ^ (h >>> 13)) * 1274126177 | 0;
return ((h ^ (h >>> 16)) & 1023) / 511.5 - 1;
}
 
function _bs(x, y, z) {
var _az = Math.floor(x), _aA = Math.floor(y), _aB = Math.floor(z), _7 = x - _az, _ao = y - _aA, _aI = z - _aB;
_7 = _7 * _7 * (3 - 2 * _7); _ao = _ao * _ao * (3 - 2 * _ao); _aI = _aI * _aI * (3 - 2 * _aI);
var a = _aJ(_az, _aA, _aB), b = _aJ(_az + 1, _aA, _aB), c = _aJ(_az, _aA + 1, _aB), d = _aJ(_az + 1, _aA + 1, _aB);
var e = _aJ(_az, _aA, _aB + 1), f = _aJ(_az + 1, _aA, _aB + 1), g = _aJ(_az, _aA + 1, _aB + 1), h = _aJ(_az + 1, _aA + 1, _aB + 1);
var x1 = a + (b - a) * _7, x2 = c + (d - c) * _7, _g0 = e + (f - e) * _7, _jP = g + (h - g) * _7;
var y1 = x1 + (x2 - x1) * _ao, y2 = _g0 + (_jP - _g0) * _ao;
return y1 + (y2 - y1) * _aI;
}
 
function _hQ(r) {
var W = r.W, _P = r.H, px = r.px, R = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0, halfW = W * px / 2;
var nb = Math.max(64, Math.round(W * 1.2)), nd = Math.ceil(r.D / px) + 1, f = new Float32Array(nb * nd);
for (var b = 0; b < nb; b++) {
var ang = -half + (b / (nb - 1)) * 2 * half, _aS = Math.sin(ang), _aF = Math.cos(ang), _eD = 0;
for (var d = 0; d < nd; d++) {
var _A = R + d * px, i = Math.floor((_aS * _A + halfW) / px), j = Math.floor((_aF * _A - yTop) / px);
if (i >= 0 && j >= 0 && i < W && j < _P) { var m = r.codes[j * W + i] >> 8; if (m === MAT.FLUID || m === MAT.FLUIDB) _eD += px; }
f[b * nd + d] = _eD;
}
}
return { f: f, nb: nb, nd: nd };
}
var _cN = null;
function _iY() {  
_cN = new Float64Array(4098);
for (var i = 0; i <= 4097; i++) _cN[i] = Math.pow(i / 2730.6667, 0.85) * 255;
return _cN;
}
function shadeRows(r, img, _bJ, _K, _cr, _0) {
var W = r.W, p = r.pose, _b = p.apex || p.tip, n = p.n, L = p.L;
var R = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0;
var halfW = W * r.px / 2, g = _cr == null ? 1 : _cr;
var _aH = OPT.enhance ? (r._fp || (r._fp = _hQ(r))) : null;
var grid = _0 && _0.noiseGrid >= 2 ? Math.round(_0.noiseGrid) : 0;
var _cP = grid ? (_cN || _iY()) : null, binIdx = grid ? r.binIdx : null;
var _dB = 0, _a5 = null, _a6 = null;
if (grid) _dB = Math.floor(W / grid) + 2;
function _f9(j) {  
var out = new Float64Array(_dB), y = yTop + (j + 0.5) * r.px;
for (var gi = 0; gi < _dB; gi++) {
var x = (gi * grid + 0.5) * r.px - halfW;
var _a9 = _b[0] + n[0] * y + L[0] * x, _aV = _b[1] + n[1] * y + L[1] * x, _ba = _b[2] + n[2] * y + L[2] * x;
out[gi] = _bs(_a9 / 1.4, _aV / 1.4, _ba / 1.4) * 0.7 + _bs(_a9 / 3.7 + 17, _aV / 3.7, _ba / 3.7) * 0.5;
}
return out;
}
if (_K > r.H) _K = r.H;
for (var j = _bJ; j < _K; j++) {
var y = yTop + (j + 0.5) * r.px;
var _ao = 0;
if (grid) {  
var _bk = Math.floor(j / grid) * grid;
if (!_a5 || _a5.j !== _bk) { _a5 = _f9(_bk); _a5.j = _bk; _a6 = null; }
if (!_a6) { _a6 = _f9(_bk + grid); _a6.j = _bk + grid; }
_ao = (j - _bk) / grid;
}
for (var i = 0; i < W; i++) {
var k = j * W + i, q = k * 4;
if (!r.inS[k]) { img[q + 3] = 0; continue; }
var x = (i + 0.5) * r.px - halfW, c = r.codes[k], m = c >> 8;
var rho = Math.sqrt(x * x + y * y), depth = rho - R, _eH = 1.05 - 0.4 * (depth / r.D);
if (_aH) {
var fb = Math.round((Math.atan2(x, y) + half) / (2 * half) * (_aH.nb - 1)), _bD = Math.floor(depth / r.px);
if (fb < 0) fb = 0; else if (fb >= _aH.nb) fb = _aH.nb - 1;
if (_bD < 0) _bD = 0; else if (_bD >= _aH.nd) _bD = _aH.nd - 1;
var _fe = _aH.f[fb * _aH.nd + _bD];
if (_fe > 0 && m !== MAT.FLUID && m !== MAT.FLUIDB && m !== MAT.SHADOW) _eH *= 1 + OPT.enhanceGain * Math.min(1, _fe / OPT.enhanceLen);
}
var _a9 = _b[0] + n[0] * y + L[0] * x, _aV = _b[1] + n[1] * y + L[1] * x, _ba = _b[2] + n[2] * y + L[2] * x;
var _4;
if (grid) {
var _fj = i / grid, _a2 = Math.floor(_fj), _7 = _fj - _a2;
var _f6 = _a5[_a2] + (_a5[_a2 + 1] - _a5[_a2]) * _7;
var _iE = _a6[_a2] + (_a6[_a2 + 1] - _a6[_a2]) * _7;
_4 = _f6 + (_iE - _f6) * _ao;
} else _4 = _bs(_a9 / 1.4, _aV / 1.4, _ba / 1.4) * 0.7 + _bs(_a9 / 3.7 + 17, _aV / 3.7, _ba / 3.7) * 0.5;
var v = (BASE[m] || 0) * (1 + (TEX[m] || 0) * _4);
if (m === MAT.BLOOD || m === MAT.FLUID) v = 0.012 + 0.012 * _4;
else if (m === MAT.FLUIDB) { v = 0.012 + 0.012 * _4; var _ac = _bs(_a9 / 1.1 + 31, _aV / 1.1, _ba / 1.1); if (_ac > 0.62) v = 0.55 + (_ac - 0.62) * 2; }
else if (m === MAT.SOLID) { var _C = _bs(_a9 / 2.6 + 7, _aV / 2.6, _ba / 2.6); v = 0.5 + 0.28 * _C + 0.12 * _4; }
else if (m === MAT.MUSCLE) { v = 0.28 + 0.1 * _4 + 0.08 * Math.sin((_aV) * 1.3 + _4 * 2); }
if (m === MAT.SHADOW && r.blk) {  
var _al;
if (binIdx) _al = binIdx[k];
else {
_al = Math.round((Math.atan2(x, y) + half) / (2 * half) * (r.blk.nb - 1));
if (_al < 0) _al = 0; else if (_al >= r.blk.nb) _al = r.blk.nb - 1;
}
if (r.blk.k[_al] === 1) {  
var _A = depth / r.blk.d[_al], _aN = Math.round(_A);
if (_aN >= 2 && Math.abs(_A - _aN) * r.blk.d[_al] < 1.3) v = 0.34 / _aN;
else v += 0.05 * Math.max(0, _4);  
}
}
if (depth < 2.5) v = Math.max(v, 0.5 - depth * 0.1);  
var edge = Math.abs(Math.atan2(x, y)) / half; if (edge > 0.92) v *= 1 - (edge - 0.92) * 5;
v = Math.max(0, v * _eH * g);
var _bG;
if (_cP) { var _aU = v * 2730.6667; if (_aU > 4096) _aU = 4096; var v0 = _aU | 0; _bG = _cP[v0] + (_cP[v0 + 1] - _cP[v0]) * (_aU - v0); }
else _bG = Math.pow(v, 0.85) * 255;
img[q] = _bG; img[q + 1] = _bG * 0.985; img[q + 2] = _bG * 0.95; img[q + 3] = 255;
}
}
return img;
}
function shade(r, _cr) { return shadeRows(r, new Uint8ClampedArray(r.W * r.H * 4), 0, r.H, _cr); }
function outline(r, _iD) {
var pts = [], R = r.R || 0, half = r.half || Math.PI / 4, D = r.D, k, ang, n = _iD || 24;
for (k = 0; k <= n; k++) { ang = -half + (2 * half) * k / n; pts.push([Math.sin(ang) * (R + D), Math.cos(ang) * (R + D)]); }
if (R > 0) for (k = n; k >= 0; k--) { ang = -half + (2 * half) * k / n; pts.push([Math.sin(ang) * R, Math.cos(ang) * R]); }
else pts.push([0, 0]);
return pts;
}
Z$.Echo = { raster: raster, rasterBegin: rasterBegin, rasterRows: rasterRows, rasterRefineRows: rasterRefineRows,
areas: areas, labels: labels, shade: shade, shadeRows: shadeRows, outline: outline, foldName: foldName, geom: geom,
BASE: BASE, TEX: TEX, HALF: Math.PI / 4, setOptions: setOptions, OPT: OPT, LABELLED: LABELLED };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V, B = Z$.Body, DEG = V.DEG;
var _dr = 'abdominal';
function setConvention(c) { _dr = c === 'cardiac' ? 'cardiac' : 'abdominal'; }
function convention() { return _dr; }
var _a4 = 'supine';
function setPosition(p) { _a4 = p || 'supine'; B.setPosition(_a4); }
function positionFor() { return _a4; }
function position() { return _a4; }
var PROBE = { R: 60, fov: 65 };  
var WINDOWS = {}, ORDER = [];
function setWindows(table, order) {
WINDOWS = table; ORDER = order || Object.keys(table);
TTE.WINDOWS = WINDOWS; TTE.ORDER = ORDER;
}
function clampState(w, st) {
var W = WINDOWS[w], _b = {};
_b.u = Math.max(W.u[0], Math.min(W.u[1], st.u));
_b.v = Math.max(W.v[0], Math.min(W.v[1], st.v));
_b.rot = Math.max(-W.lim.rot, Math.min(W.lim.rot, st.rot || 0));
_b.fan = Math.max(-W.lim.fan, Math.min(W.lim.fan, st.fan || 0));
_b.rock = Math.max(-W.lim.rock, Math.min(W.lim.rock, st.rock || 0));
if (W.press) _b.press = Math.max(W.press[0], Math.min(W.press[1], st.press || 0));
return _b;
}
function pose(w, state) {
var W = WINDOWS[w]; if (!W) return null;
var st = clampState(w, state);
B.setPosition(_a4);
var S = B.surface(st.u, st.v, W); if (!S) return null;
var _aM = S.n, base = S.p;
if (W.press && st.press) {
base = V.add(S.p, V.mul(_aM, st.press));  
var _c4 = W.pressTilt ? (W.tiltV ? Math.max(0, Math.min(1, (st.v - W.tiltV[0]) / (W.tiltV[1] - W.tiltV[0]))) : 1) : 0;
if (_c4 > 0) {
var ax = V.norm(V.cross(_aM, [0, 0, 1]));
_aM = V.norm(V.rot(_aM, ax, _c4 * (st.press / W.press[1]) * W.pressTilt * DEG));
}
}
var i = V.perp(W.i0 || [0, 0, 1], _aM);  
i = V.rot(i, _aM, st.rot * DEG);  
var e = V.cross(_aM, i);  
var n = V.rot(_aM, i, st.fan * DEG);  
e = V.rot(e, i, st.fan * DEG);
n = V.rot(n, e, st.rock * DEG);  
i = V.rot(i, e, st.rock * DEG);
var L = _dr === 'cardiac' ? i : V.mul(i, -1);
var N = V.norm(V.cross(L, n)), Nc = V.norm(V.cross(i, n));
n = V.norm(n);
var tip = V.add(base, V.mul(n, 2)), _eb = W.probe || PROBE;
return { tip: tip, apex: V.sub(tip, V.mul(n, _eb.R)), R: _eb.R, fov: _eb.fov, n: n, L: V.norm(L), N: N, Nc: Nc, i: V.norm(i), t: V.norm(e),
state: st, win: w, surf: S.p, pos: _a4 };
}
 
function centreBlock(p, depth) {
var A = Z$.Anatomy, _b = p.tip, n = p.n;
for (var t = 1.5; t < depth; t += 1) {
if (A.blocking(_b[0] + n[0] * t, _b[1] + n[1] * t, _b[2] + n[2] * t)) return t;
}
return null;
}
var TTE = Z$.TTE = {
WINDOWS: WINDOWS, ORDER: ORDER, PROBE: PROBE, setWindows: setWindows, pose: pose, clampState: clampState, centreBlock: centreBlock,
setConvention: setConvention, convention: convention,
setPosition: setPosition, positionFor: positionFor, position: position, positionOverride: function () { return _a4; }
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, PROBE = { R: 60, fov: 65 };
var WINDOWS = {
ruq: {
id: 'ruq', name: 'Right flank', pos: 'supine', side: 'right', phi0: -90,
home: { u: 0, v: -200, rot: 0, fan: 0, rock: 0, press: 0 },
u: [-55, 40], v: [-270, -150],
i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
depth: 160, depthRange: [80, 240], probe: PROBE,
hint: 'Right mid-axillary line, between the lower ribs, indicator toward the head.'
},
luq: {
id: 'luq', name: 'Left flank', pos: 'supine', side: 'left', phi0: 115,
home: { u: 0, v: -185, rot: 0, fan: 0, rock: 0, press: 0 },
u: [-40, 40], v: [-250, -130],
i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
depth: 160, depthRange: [80, 240], probe: PROBE,
hint: 'Left posterior axillary line — higher and further back than on the right — indicator toward the head, knuckles on the bed.'
},
pelvis: {
id: 'pelvis', name: 'Suprapubic', pos: 'supine', side: 'front',
home: { u: -12, v: -362, rot: 0, fan: 0, rock: 0, press: 4 },
u: [-62, 38], v: [-395, -330],
press: [0, 40], pressTilt: 0,
i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
depth: 140, depthRange: [80, 240], probe: PROBE,
hint: 'Just above the pubic bone in the midline; aim down into the pelvis, behind the bone.'
}
};
Z$.TTE.setWindows(WINDOWS, ['ruq', 'luq', 'pelvis']);
Z$.Echo.setOptions({ enhance: true, spineSlab: 6 });  
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, _J = Z$.Abdomen, Echo = Z$.Echo, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var DEG = V.DEG, X0 = B.P.X0, _5 = _J.S, GBRIGHT = MAT.GBRIGHT;
 
MAT.KPYR = 40; MAT.KCORTB = 41; MAT.CLOT = 42; MAT.MASS = 43;
function _o(m, base, _ex) { Echo.BASE[m] = base; Echo.TEX[m] = _ex; }
_o(MAT.KPYR, 0.10, 0.35);  
_o(MAT.KCORTB, 0.40, 0.35);  
_o(MAT.CLOT, 0.36, 0.55);  
_o(MAT.MASS, 0.20, 0.45);  
 
var S = {};
['RK_UP', 'RK_LO', 'RK_HIL', 'RK_PYR', 'RK_CAV', 'RK_ERP', 'RK_CYST', 'RK_CYST_W', 'RK_MASS', 'RK_STONE', 'RK_VEIN',
'LK_UP', 'LK_LO', 'LK_HIL', 'LK_PYR', 'LK_CAV', 'LK_ERP', 'LK_CYST', 'LK_CYST_W', 'LK_MASS', 'LK_STONE', 'LK_VEIN',
'BL_NECK', 'FOLEY', 'FOLEY_W', 'CATH', 'CLOT'].forEach(function (s) { S[s] = sid(s); });
var _f = A.NAMES;
_f.RK_UP = 'Upper pole'; _f.RK_LO = 'Lower pole'; _f.RK_HIL = 'Hilum'; _f.RK_PYR = 'Pyramid'; _f.RK_CAV = 'Collecting system'; _f.RK_ERP = 'Extra-renal pelvis';
_f.RK_CYST = 'Cyst'; _f.RK_MASS = 'Mass'; _f.RK_STONE = 'Stone'; _f.RK_VEIN = 'Renal vein';
_f.LK_UP = 'Upper pole'; _f.LK_LO = 'Lower pole'; _f.LK_HIL = 'Hilum'; _f.LK_PYR = 'Pyramid'; _f.LK_CAV = 'Collecting system'; _f.LK_ERP = 'Extra-renal pelvis';
_f.LK_CYST = 'Cyst'; _f.LK_MASS = 'Mass'; _f.LK_STONE = 'Stone'; _f.LK_VEIN = 'Renal vein';
_f.BL_NECK = 'Bladder neck'; _f.FOLEY = 'Foley balloon'; _f.CATH = 'Catheter'; _f.CLOT = 'Echodensity';
['RK_CAV', 'LK_CAV', 'RK_ERP', 'LK_ERP', 'RK_CYST', 'LK_CYST', 'RK_MASS', 'LK_MASS', 'RK_STONE', 'LK_STONE', 'FOLEY', 'CLOT', 'CATH'].forEach(function (s) { if (Echo.LABELLED.indexOf(s) < 0) Echo.LABELLED.push(s); });
 
var K = {
PFAT: _J.K.PFAT, CAPSULE: _J.K.CAPSULE,  
OUTER: [55, 27, 15],  
FRAME: { medial: [0.80, 0.60, 0] },
SINUS: { f: [0.62, 0.41, 0.33], shift: 4 },  
HILUM: { r: 5.5, ang: 10, reach: 18 },  
VEIN: { r: 3.5, dilated: 6.5, len: 20, ant: 4.5, in: 2 },  
PYR: { rbMax: 6.5, rbFrac: 0.5, rbMin: 3.5, minH: 3, prominentDark: 0.05, prominentGrow: 1.25,  
at: [[0.93, 0], [-0.93, 0], [0.30, 0], [-0.30, 0], [0, 40], [0.6, 40], [-0.6, 40], [0, -40], [0.6, -40], [-0.6, -40], [0.55, 180], [-0.55, 180]] },
GRADE: {  
none: { ap: 0, major: 0, minor: 0, cupOff: 0, cortexMin: null },
mild: { ap: 10, major: 3, minor: 0, cupOff: 0, cortexMin: null },
moderate: { ap: 16, major: 4.5, minor: 4, cupOff: 1.5, cortexMin: null },
severe: { ap: 26, major: 7, minor: 7, cupOff: 5, cupFrac: 0.7, cortexMin: 4 }  
},
PELVIS: { f: [1.3, 1.1, 1.0], shift: 2, hub: 0.6 },  
LENGTH: { normal: 110, small: 80 }, CORTEX: { normal: 8, thin: 5 },  
EXTRA: {
cyst: { r: 12, wall: 1, out: 6, at: { right: [-0.5, 40], left: [-0.5, 27] } },  
complex: { r: 12, wall: 2.5, out: 6, at: { right: [-0.5, 40], left: [-0.5, 27] } },  
parapelvic: { r: 8, wall: 1, c: [10, 0, 2] },  
mass: { r: [12, 9, 8], out: 7, at: { right: [0.5, 42], left: [0.5, 26] } },  
erp: { ap: 14, out: 5, ant: { right: -18, left: -14 } },  
stone: { r: 4 }  
},
BLADDER: {
base: [55, 30, 45],  
shapes: {  
ellipsoid: { n: 4.0, f: 0.81, name: 'ellipsoid' }, cuboid: { n: 6.0, f: 0.89, name: 'cuboid' },
undefined: { n: 3.06, f: 0.72, name: 'undefined' }, prism: { n: 4.25, f: 0.69, taper: 0.70, name: 'triangular prism' }  
},
presets: { empty: 18, small: 50, half: 145, full: 311, distended: 500 },  
front: 44, floor: -407,  
wall: { normal: 3, empty: 5, thick: 6 }  
},
FOLEY: { mL: 10, wall: 1, shaft: 2.5, lumen: 0.8 },  
CLOT: { r: [9, 7, 6] }  
};
K.FOLEY.R = Math.cbrt(K.FOLEY.mL * 1000 * 3 / (4 * Math.PI));  
 
function _ae(x, a, b) { return x < a ? a : x > b ? b : x; }
function _aP(l, c, r) { var a = (l[0] - c[0]) / r[0], b = (l[1] - c[1]) / r[1], d = (l[2] - c[2]) / r[2]; return Math.sqrt(a * a + b * b + d * d); }
function _an(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
 
function _bY(l, a, b) {
var _c = b[0] - a[0], dy = b[1] - a[1], _i = b[2] - a[2], L2 = _c * _c + dy * dy + _i * _i || 1e-9;
var t = ((l[0] - a[0]) * _c + (l[1] - a[1]) * dy + (l[2] - a[2]) * _i) / L2; t = _ae(t, 0, 1);
return Math.hypot(l[0] - a[0] - _c * t, l[1] - a[1] - dy * t, l[2] - a[2] - _i * t);
}
 
function _gs(l, d, c, r) {
var _j = 0, hi = 200;
for (var k = 0; k < 30; k++) { var m = (_j + hi) / 2; if (_aP([l[0] + d[0] * m, l[1] + d[1] * m, l[2] + d[2] * m], c, r) <= 1) _j = m; else hi = m; }
return (_j + hi) / 2;
}
 
var _cK = _J.organs();
function _eP(side, _8) {
var base = side === 'right' ? _cK.RKID : _cK.LKID;
var eL = base.ax[0], _dU = side === 'right' ? K.FRAME.medial : [-K.FRAME.medial[0], K.FRAME.medial[1], K.FRAME.medial[2]];
var eM = V.perp(_dU, eL), eA = side === 'right' ? V.norm(V.cross(eL, eM)) : V.norm(V.cross(eM, eL));  
var s = _8.length / K.LENGTH.normal, r = [K.OUTER[0] * s, K.OUTER[1] * s, K.OUTER[2] * s];
var _a = { side: side, c: base.c.slice(), eL: eL, eM: eM, eA: eA, r: r, rFat: [r[0] + K.PFAT, r[1] + K.PFAT, r[2] + K.PFAT],
pad: Math.max(r[0], r[1], r[2]) + K.PFAT + 16, cortex: _8.cortex, cortexMat: _8.echo === 'increased' ? MAT.KCORTB : MAT.KCORTEX,
grade: _8.hydro, extra: _8.extra, pre: side === 'right' ? 'RK_' : 'LK_' };
_a.sinus = { c: [0, K.SINUS.shift * s, 0], r: [r[0] * K.SINUS.f[0], r[1] * K.SINUS.f[1], r[2] * K.SINUS.f[2]] };
_a.hil = { dir: [0, Math.cos(K.HILUM.ang * DEG), Math.sin(K.HILUM.ang * DEG)], r: K.HILUM.r * s };
_a.hil.exit = _gs(_a.sinus.c, _a.hil.dir, [0, 0, 0], r);  
_a.hil.reach = _a.hil.exit + K.HILUM.reach;
 
var keep = K.CAPSULE + _8.cortex, inner = [r[0] - keep, r[1] - keep, r[2] - keep];
var prominent = _8.extra === 'prominent';
_a.pyr = [];
K.PYR.at.forEach(function (pa) {
var p = pa[0], _gn = pa[1] * DEG, w = Math.sqrt(Math.max(0, 1 - p * p));
var _cc = [inner[0] * p, -inner[1] * w * Math.cos(_gn), inner[2] * w * Math.sin(_gn)];  
var dir = V.norm(V.sub(_a.sinus.c, _cc)), _jC = _gs(_a.sinus.c, V.mul(dir, -1), _a.sinus.c, _a.sinus.r);
var apex = V.sub(_a.sinus.c, V.mul(dir, _jC)), h = _an(_cc, apex) * (prominent ? K.PYR.prominentGrow : 1);
if (h < K.PYR.minH) return;
var rb = _ae(K.PYR.rbFrac * h, K.PYR.rbMin, K.PYR.rbMax);
if (prominent) _cc = V.sub(apex, V.mul(dir, h));
_a.pyr.push({ p: p, ang: pa[1], base: _cc, apex: apex, dir: dir, out: V.mul(dir, -1), h: h, rb: rb });
});
 
var g = K.GRADE[_8.hydro] || K.GRADE.none, tree = [], ap = g.ap;
_a.g = g; _a.tree = tree;
var hubU = [_a.sinus.r[0] * K.PELVIS.hub, _a.sinus.c[1], 0], hubL = [-_a.sinus.r[0] * K.PELVIS.hub, _a.sinus.c[1], 0], _dC = [0, _a.sinus.c[1] - 0.55 * _a.sinus.r[1], 0];
var _d4 = [0, _a.sinus.c[1] + K.PELVIS.shift, 0];
_a.hubs = { U: hubU, L: hubL, M: _dC }; _a.pelvisC = _d4;
if (ap > 0) {
tree.push({ t: 'E', c: _d4, r: [K.PELVIS.f[0] * ap / 2, K.PELVIS.f[1] * ap / 2, K.PELVIS.f[2] * ap / 2] });
[hubU, hubL, _dC].forEach(function (hb) { tree.push({ t: 'T', a: _d4, b: hb, r: g.major }); tree.push({ t: 'S', c: hb, r: g.major * 1.2 }); });
if (g.minor > 0) _a.pyr.forEach(function (_h) {
var hb = _h.p > 0.15 ? hubU : _h.p < -0.15 ? hubL : _dC;
var off = g.cupFrac ? Math.max(g.cupOff, g.cupFrac * _h.h) : g.cupOff, _cR = g.cupFrac ? Math.max(g.minor, g.cupFrac * _h.h) : g.minor;
var _e1 = V.add(_h.apex, V.mul(_h.out, off));
tree.push({ t: 'T', a: hb, b: _e1, r: g.minor * 0.75 }); tree.push({ t: 'S', c: _e1, r: _cR });
});
}
var _dP = K.CAPSULE + (g.cortexMin != null ? Math.min(g.cortexMin, _8.cortex) : _8.cortex);
_a.cap = [r[0] - _dP, r[1] - _dP, r[2] - _dP];
 
var X = K.EXTRA, _n = _8.extra;
function _gK(p, _df, _A) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = _df * DEG; return [_A[0] * p, -_A[1] * w * Math.cos(a), _A[2] * w * Math.sin(a)]; }
function _gf(pt) { return V.norm([pt[0] / (r[0] * r[0]), pt[1] / (r[1] * r[1]), pt[2] / (r[2] * r[2])]); }
if (_n === 'cyst' || _n === 'complex') {
var _C = X[_n], at = _C.at[side], _b2 = _gK(at[0], at[1], r), n = _gf(_b2);
_a.cyst = { c: V.add(_b2, V.mul(n, _C.out - _C.r)), r: _C.r, wall: _C.wall, septum: _n === 'complex' ? V.norm([0.4, 0.8, 0.45]) : null };
} else if (_n === 'parapelvic') {
var _ea = X.parapelvic; _a.cyst = { c: V.add(_a.sinus.c, _ea.c), r: _ea.r, wall: _ea.wall, septum: null };
} else if (_n === 'mass') {
var ms = X.mass, _fW = ms.at[side], _f3 = _gK(_fW[0], _fW[1], r), _iB = _gf(_f3), _M = V.add(_f3, V.mul(_iB, ms.out - ms.r[0]));
_a.mass = [{ c: _M, r: ms.r[0] }, { c: V.add(_M, [7, -4, 3]), r: ms.r[1] }, { c: V.add(_M, [-6, -2, -5]), r: ms.r[2] }];
} else if (_n === 'erp') {
var _bA = X.erp, _dy = V.add(V.add(_a.sinus.c, V.mul(_a.hil.dir, _a.hil.exit + _bA.out)), [0, 0, _bA.ant[side] * s]);
_a.erp = { c: _dy, r: [_bA.ap / 2 * 1.3, _bA.ap / 2 * 1.15, _bA.ap / 2 * 1.1] };
} else if (_n === 'stone') {
var _j = null; _a.pyr.forEach(function (_h) { if (!_j || _h.p < _j.p) _j = _h; });
_a.stone = { c: V.add(_j.apex, V.mul(_j.dir, 2.5)), r: X.stone.r };
}
 
var _c6 = _n === 'vessels' ? K.VEIN.dilated : K.VEIN.r, _O = _a.hil.dir, _gY = [0, -_O[2] * K.VEIN.ant, _O[1] * K.VEIN.ant];  
_a.vein = [{ a: V.add(V.add(_a.sinus.c, V.mul(_O, K.VEIN.in)), _gY), b: V.add(V.add(_a.sinus.c, V.mul(_O, _a.hil.exit + K.VEIN.len)), _gY), r: _c6 }];
if (_n === 'vessels') _a.vein.push({ a: V.add(V.add(_a.sinus.c, V.mul(_O, K.VEIN.in + 4)), [0, 0, -2.2 * _c6]), b: V.add(V.add(_a.sinus.c, V.mul(_O, _a.hil.exit + K.VEIN.len)), [0, 0, -2.2 * _c6]), r: _c6 * 0.7 });  
_a.pyrDark = prominent ? K.PYR.prominentDark : null;
_a.sids = { K: side === 'right' ? _5.RKID : _5.LKID, C: side === 'right' ? _5.RKID_C : _5.LKID_C, SN: side === 'right' ? _5.RKID_S : _5.LKID_S, F: side === 'right' ? _5.RPFAT : _5.LPFAT,
UP: S[_a.pre + 'UP'], LO: S[_a.pre + 'LO'], HIL: S[_a.pre + 'HIL'], PYR: S[_a.pre + 'PYR'], CAV: S[_a.pre + 'CAV'], ERP: S[_a.pre + 'ERP'],
CYST: S[_a.pre + 'CYST'], CYSTW: S[_a.pre + 'CYST_W'], MASS: S[_a.pre + 'MASS'], STONE: S[_a.pre + 'STONE'], VEIN: S[_a.pre + 'VEIN'] };
return _a;
}
function local(_a, x, y, z) { var _c = x - _a.c[0], dy = y - _a.c[1], _i = z - _a.c[2]; return [_c * _a.eL[0] + dy * _a.eL[1] + _i * _a.eL[2], _c * _a.eM[0] + dy * _a.eM[1] + _i * _a.eM[2], _c * _a.eA[0] + dy * _a.eA[1] + _i * _a.eA[2]]; }
function world(_a, l) { return [_a.c[0] + l[0] * _a.eL[0] + l[1] * _a.eM[0] + l[2] * _a.eA[0], _a.c[1] + l[0] * _a.eL[1] + l[1] * _a.eM[1] + l[2] * _a.eA[1], _a.c[2] + l[0] * _a.eL[2] + l[1] * _a.eM[2] + l[2] * _a.eA[2]]; }
function _gP(tree, l) {
for (var i = 0; i < tree.length; i++) {
var e = tree[i];
if (e.t === 'S') { if (_an(l, e.c) <= e.r) return true; }
else if (e.t === 'T') { if (_bY(l, e.a, e.b) <= e.r) return true; }
else if (_aP(l, e.c, e.r) <= 1) return true;
}
return false;
}
function _ia(_a, l) {  
var d = V.sub(l, _a.sinus.c), t = V.dot(d, _a.hil.dir);
if (t < 0 || t > _a.hil.reach) return false;
return Math.hypot(d[0] - _a.hil.dir[0] * t, d[1] - _a.hil.dir[1] * t, d[2] - _a.hil.dir[2] * t) <= _a.hil.r;
}
function _i3(_a, l) {
for (var i = 0; i < _a.pyr.length; i++) {
var _h = _a.pyr[i], t = (l[0] - _h.apex[0]) * _h.out[0] + (l[1] - _h.apex[1]) * _h.out[1] + (l[2] - _h.apex[2]) * _h.out[2];
if (t < 0 || t > _h.h) continue;
var _n = l[0] - _h.apex[0] - _h.out[0] * t, _r = l[1] - _h.apex[1] - _h.out[1] * t, _D = l[2] - _h.apex[2] - _h.out[2] * t;
if (_n * _n + _r * _r + _D * _D <= (_h.rb * t / _h.h) * (_h.rb * t / _h.h)) return true;
}
return false;
}
 
function _fK(_a, x, y, z) {
var _c = x - _a.c[0], dy = y - _a.c[1], _i = z - _a.c[2];
if (_c * _c + dy * dy + _i * _i > _a.pad * _a.pad) return 0;
var l = local(_a, x, y, z), _B = _a.sids, d, q;
 
if (_a.cyst) { d = _an(l, _a.cyst.c); if (d <= _a.cyst.r) { if (d > _a.cyst.r - _a.cyst.wall) return GBRIGHT * 256 + _B.CYSTW; if (_a.cyst.septum && Math.abs(V.dot(V.sub(l, _a.cyst.c), _a.cyst.septum)) <= 0.6) return GBRIGHT * 256 + _B.CYSTW; return MAT.FLUID * 256 + _B.CYST; } }
if (_a.mass) for (var i = 0; i < _a.mass.length; i++) if (_an(l, _a.mass[i].c) <= _a.mass[i].r) return MAT.MASS * 256 + _B.MASS;
if (_a.erp && _aP(l, _a.erp.c, _a.erp.r) <= 1) return MAT.FLUID * 256 + _B.ERP;
q = _aP(l, [0, 0, 0], _a.r);
var _cB = _ia(_a, l), v;
if (q > 1) {
if (_a.tree.length && _cB && _gP(_a.tree, l)) return MAT.FLUID * 256 + _B.CAV;  
for (v = 0; v < _a.vein.length; v++) if (_bY(l, _a.vein[v].a, _a.vein[v].b) <= _a.vein[v].r) return MAT.BLOOD * 256 + _B.VEIN;
if (_aP(l, [0, 0, 0], _a.rFat) <= 1) return MAT.PFAT * 256 + _B.F;
return 0;
}
var rho = Math.hypot(l[0], l[1], l[2]), depth = rho * (1 / q - 1);  
if (depth <= K.CAPSULE && !_cB) return GBRIGHT * 256 + _B.C;  
if (_a.stone && _an(l, _a.stone.c) <= _a.stone.r) return MAT.BONE * 256 + _B.STONE;
if (_a.tree.length && (_cB || _aP(l, [0, 0, 0], _a.cap) <= 1) && _gP(_a.tree, l)) return MAT.FLUID * 256 + _B.CAV;  
for (v = 0; v < _a.vein.length; v++) if (_bY(l, _a.vein[v].a, _a.vein[v].b) <= _a.vein[v].r) return MAT.BLOOD * 256 + _B.VEIN;
if (_aP(l, _a.sinus.c, _a.sinus.r) <= 1) return MAT.KSINUS * 256 + _B.SN;
if (_cB) return MAT.KSINUS * 256 + _B.HIL;
if (_i3(_a, l)) return MAT.KPYR * 256 + _B.PYR;
var pole = l[0] > _a.r[0] - 15 ? _B.UP : l[0] < 15 - _a.r[0] ? _B.LO : _B.K;
return _a.cortexMat * 256 + pole;
}
 
function _fD(e, x, y, z) {
var _c = x - e.c[0], dy = y - e.c[1], _i = z - e.c[2], a = e.ax, _d5 = K.PFAT + 0.5;
var _9 = (_c * a[0][0] + dy * a[0][1] + _i * a[0][2]) / (e.r[0] + _d5), _aa = (_c * a[1][0] + dy * a[1][1] + _i * a[1][2]) / (e.r[1] + _d5), _R = (_c * a[2][0] + dy * a[2][1] + _i * a[2][2]) / (e.r[2] + _d5);
return _9 * _9 + _aa * _aa + _R * _R <= 1;
}
 
var _l = null;  
function shapeQ(b, x, y, z) {  
var u = Math.abs(x - b.c[0]) / b.ax[0], w = (z - b.c[2]) / b.ax[2], by = b.ax[1];
if (b.taper && w > 0) by *= 1 - b.taper * w;  
var v = Math.abs(y - b.c[1]) / by, _hh = Math.abs(w), n = b.n;
return Math.pow(Math.pow(u, n) + Math.pow(v, n) + Math.pow(_hh, n), 1 / n);
}
function shapeVolumeFactor(n) {  
function _fS(x) { var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); var s = 1.000000000190015; for (var j = 0; j < 6; j++) s += c[j] / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
return Math.exp(3 * _fS(1 + 1 / n) - _fS(1 + 3 / n));
}
function bladderScale(shape, mL) {  
var T = Z$.BLADDER && Z$.BLADDER.tables && Z$.BLADDER.tables[shape];
if (T && T.length > 1) {
if (mL <= T[0][1]) return T[0][0];
for (var i = 1; i < T.length; i++) if (mL <= T[i][1]) { var f = (mL - T[i - 1][1]) / (T[i][1] - T[i - 1][1]); return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f; }
var a = T[T.length - 2], b = T[T.length - 1]; return b[0] + (mL - b[1]) / (b[1] - a[1]) * (b[0] - a[0]);
}
var _F = K.BLADDER.shapes[shape], base = K.BLADDER.base, f = shapeVolumeFactor(_F.n) * (_F.taper ? 1 - 0.2 * _F.taper : 1);
return Math.cbrt(mL * 1000 / (f * 8 * base[0] * base[1] * base[2]));
}
function buildBladder(_ad, sex) {
var _bp = K.BLADDER.shapes[_ad.shape] ? _ad.shape : 'ellipsoid', _F = K.BLADDER.shapes[_bp];
var mL = typeof _ad.volume === 'number' ? _ad.volume : (K.BLADDER.presets[_ad.volume] != null ? K.BLADDER.presets[_ad.volume] : K.BLADDER.presets.full);
var k = bladderScale(_bp, mL), base = K.BLADDER.base;
var ax = [base[0] * k, base[1] * k, base[2] * k];
var wall = _ad.wall === 'thick' ? K.BLADDER.wall.thick : (mL <= 25 ? K.BLADDER.wall.empty : K.BLADDER.wall.normal);
var b = { c: [X0, K.BLADDER.front - ax[1], K.BLADDER.floor + ax[2]], ax: ax, n: _F.n, taper: _F.taper || 0, wall: wall, mL: mL, k: k, shape: _bp, f: _F.f, foley: _ad.foley === 'balloon', contents: _ad.contents };
b.br = Math.max(ax[0], ax[1], ax[2]) + wall + 2;
if (b.foley) {
var R = K.FOLEY.R;
b.balloon = { c: [X0, b.c[1] - 0.1 * ax[1], K.BLADDER.floor + R + 1], r: R };
b.shaft = { a: b.balloon.c, b: [X0, b.c[1] - 0.1 * ax[1] - 4, B.P.zPubis - 2], r: K.FOLEY.shaft };
b.br = Math.max(b.br, _an(b.balloon.c, b.c) + R + wall + 2);
}
if (_ad.contents === 'clot') {
var _bd = K.CLOT.r, _M = [X0 + 4, b.c[1] - 0.5 * ax[1], b.c[2] - 0.25 * ax[2]];
b.clot = [{ c: _M, r: _bd[0] }, { c: V.add(_M, [8, 2, 5]), r: _bd[1] }, { c: V.add(_M, [-7, 3, -4]), r: _bd[2] }];
}
b.neckZ = b.c[2] - ax[2] + 10;
return b;
}
function _hl(b, x, y, z) {
var _c = x - b.c[0], dy = y - b.c[1], _i = z - b.c[2];
if (_c * _c + dy * dy + _i * _i > b.br * b.br) return 0;
var q = shapeQ(b, x, y, z), rho = Math.hypot(_c, dy, _i) || 1e-6, _hF = rho * (1 - 1 / q);  
var _ic = q <= 1, _ck = b.balloon ? _an([x, y, z], b.balloon.c) - b.balloon.r : 1e9;
if (b.shaft && _bY([x, y, z], b.shaft.a, b.shaft.b) <= b.shaft.r && _ck > 0) {
return (_bY([x, y, z], b.shaft.a, b.shaft.b) <= K.FOLEY.lumen ? MAT.FLUID : GBRIGHT) * 256 + S.CATH;
}
if (_ck <= 0) return (_ck > -K.FOLEY.wall ? GBRIGHT * 256 + S.FOLEY_W : MAT.FLUID * 256 + S.FOLEY);
if (_ic) {
if (b.clot) for (var i = 0; i < b.clot.length; i++) if (_an([x, y, z], b.clot[i].c) <= b.clot[i].r) return MAT.CLOT * 256 + S.CLOT;
return MAT.FLUID * 256 + (z < b.neckZ && Math.abs(_c) < 14 ? S.BL_NECK : _5.BLADDER);
}
if (_hF <= b.wall || _ck <= b.wall) return GBRIGHT * 256 + _5.BLADDER_W;
return 0;
}
 
var CASE = {
right: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
left: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' },
sex: 'f', fluid: 0
};
var _aK = { right: null, left: null };
function getCase() { return JSON.parse(JSON.stringify(CASE)); }
function _fX(_cn, src) { for (var k in src) if (src[k] !== undefined) { if (src[k] && typeof src[k] === 'object' && _cn[k] && typeof _cn[k] === 'object') _fX(_cn[k], src[k]); else _cn[k] = src[k]; } }
function apply() {
_aK.right = _eP('right', CASE.right); _aK.left = _eP('left', CASE.left);
_l = buildBladder(CASE.bladder, CASE.sex);
_J.K.BLADDER.renal = { c: _l.c.slice(), r: [_l.ax[0], _l.ax[2], _l.ax[1]], w: _l.wall, mL: _l.mL };
_J.setCase({ volume: CASE.fluid || 0, source: 'pelvis', sex: CASE.sex, bladder: 'renal', position: 'supine' });
}
function setCase(c) { if (c) _fX(CASE, c); apply(); return getCase(); }
 
function kidneyPreset(side, _b) {
var k = {};
if (_b.length != null) k.length = typeof _b.length === 'number' ? _b.length : K.LENGTH[_b.length] || K.LENGTH.normal;
if (_b.cortex != null) k.cortex = typeof _b.cortex === 'number' ? _b.cortex : K.CORTEX[_b.cortex] || K.CORTEX.normal;
if (_b.hydro != null) k.hydro = _b.hydro; if (_b.echo != null) k.echo = _b.echo; if (_b.extra != null) k.extra = _b.extra;
var c = {}; c[side] = k; return setCase(c);
}
 
var _g6 = _J.classify;
function classify(x, y, z) {
var g;
if (z > -275 && z < -90) {
g = _fK(_aK.right, x, y, z); if (g) return g;
g = _fK(_aK.left, x, y, z); if (g) return g;
if (_fD(_cK.RKID, x, y, z) || _fD(_cK.LKID, x, y, z)) return 0;  
}
if (z < -290) {
g = _hl(_l, x, y, z); if (g) return g;
var _E = _J.organs().BL;  
if (_E) { var _c = x - _E.c[0], dy = y - _E.c[1], _i = z - _E.c[2]; if (_c * _c + dy * dy + _i * _i <= (_E.br + _E.w + 1) * (_E.br + _E.w + 1)) {
var a = _E.ax, _9 = (_c * a[0][0] + dy * a[0][1] + _i * a[0][2]) / (_E.r[0] + _E.w), _aa = (_c * a[1][0] + dy * a[1][1] + _i * a[1][2]) / (_E.r[1] + _E.w), _R = (_c * a[2][0] + dy * a[2][1] + _i * a[2][2]) / (_E.r[2] + _E.w);
if (_9 * _9 + _aa * _aa + _R * _R <= 1) return MAT.SOFT * 256 + _5.POUCH; } }
}
return _g6(x, y, z);
}
B.setAbdomen(classify);
 
function _Z(side) { return _aK[side]; }
function _c2(_a, p, _df) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = _df * DEG; return world(_a, [_a.r[0] * p, -_a.r[1] * w * Math.cos(a), _a.r[2] * w * Math.sin(a)]); }
var L = {};
['right', 'left'].forEach(function (side) {
var P = side === 'right' ? 'RK_' : 'LK_';
L[P + 'C'] = function () { return _Z(side).c.slice(); };
L[P + 'UP'] = function () { return world(_Z(side), [_Z(side).r[0] - 6, 0, 0]); };
L[P + 'LO'] = function () { return world(_Z(side), [6 - _Z(side).r[0], 0, 0]); };
L[P + 'HIL'] = function () { var _a = _Z(side); return world(_a, V.add(_a.sinus.c, V.mul(_a.hil.dir, _a.hil.exit))); };
L[P + 'SIN'] = function () { var _a = _Z(side); return world(_a, _a.sinus.c); };
L[P + 'LAT'] = function () { return _c2(_Z(side), 0, 0); };
L[P + 'ANT'] = function () { return _c2(_Z(side), 0, 90); };
L[P + 'POST'] = function () { return _c2(_Z(side), 0, -90); };
L[P + 'MED'] = function () { return _c2(_Z(side), 0, 180); };
});
L.BL_C = function () { return _l.c.slice(); };
L.BL_DOME = function () { return [_l.c[0], _l.c[1], _l.c[2] + _l.ax[2]]; };
L.BL_BASE = function () { return [_l.c[0], _l.c[1], _l.c[2] - _l.ax[2]]; };
L.BL_R = function () { return [_l.c[0] - _l.ax[0], _l.c[1], _l.c[2]]; };
L.BL_L = function () { return [_l.c[0] + _l.ax[0], _l.c[1], _l.c[2]]; };
L.BL_NECK = function () { return [_l.c[0], _l.c[1] - 0.1 * _l.ax[1], _l.c[2] - _l.ax[2] + 5]; };
L.BL_BACK = function () { return [_l.c[0], _l.c[1] - _l.ax[1] - 8, _l.c[2]]; };
L.SPL_UP = _J.L.SPL_UP; L.SPL_C = _J.L.SPL_C; L.LDIA = _J.L.LDIA; L.RDOME = _J.L.RDOME; L.LTIP = _J.L.LTIP;
L.UT_C = _J.L.UT_C; L.PR_C = _J.L.PR_C; L.RECT = _J.L.RECT;
function sampleCode(r, pose, pt) {
var rel = V.sub(pt, pose.apex || pose.tip), x = V.dot(rel, pose.L), y = V.dot(rel, pose.n), d = Math.abs(V.dot(rel, pose.N));
if (d > 2.5) return null;  
var i = Math.floor((x + r.W * r.px / 2) / r.px), j = Math.floor((y - r.yTop) / r.px);
if (i < 0 || j < 0 || i >= r.W || j >= r.H || !r.inS[j * r.W + i]) return null;
return r.codes[j * r.W + i];
}
function sinusFat(side, r, pose) {
var _a = _aK[side], cav = _a.sids.CAV, sin = _a.sids.SN, hil = _a.sids.HIL, inSin = 0, fat = 0, _eV = 0, halfW = r.W * r.px / 2, _b = pose.apex || pose.tip;
for (var j = 0; j < r.H; j++) for (var i = 0; i < r.W; i++) {
var k = j * r.W + i; if (!r.inS[k]) continue;
var s = r.codes[k] & 255; if (s === cav) _eV++;
var x = (i + 0.5) * r.px - halfW, y = r.yTop + (j + 0.5) * r.px;
var l = local(_a, _b[0] + pose.n[0] * y + pose.L[0] * x, _b[1] + pose.n[1] * y + pose.L[1] * x, _b[2] + pose.n[2] * y + pose.L[2] * x);
if (_aP(l, _a.sinus.c, _a.sinus.r) <= 1) { inSin++; if (s === sin || s === hil) fat++; }
}
return { fatFrac: inSin ? fat / inSin : 0, cavArea: _eV * r.px * r.px / 100, sinusPx: inSin };
}
var RULE = { severeFat: 0.08, moderateFat: 0.4, mildCav: 0.15 };  
function gradeOnRaster(side, r, pose) {
var _a = _aK[side], cav = _a.sids.CAV, seen = { papilla: 0, papillaTotal: 0, deep: 0, infund: 0, pelvis: 0, inPlane: 0 };
_a.pyr.forEach(function (_h) {
var _bO = sampleCode(r, pose, world(_a, V.add(_h.apex, V.mul(_h.out, 3)))), _gg = sampleCode(r, pose, world(_a, V.add(_h.apex, V.mul(_h.out, 8))));
if (_bO == null) return;
seen.papillaTotal++; seen.inPlane++;
if ((_bO & 255) === cav) seen.papilla++;
if (_gg != null && (_gg & 255) === cav) seen.deep++;
});
[_a.hubs.U, _a.hubs.L, _a.hubs.M].forEach(function (hb) { var c = sampleCode(r, pose, world(_a, V.lerp(_a.pelvisC, hb, 0.5))); if (c != null) { seen.inPlane++; if ((c & 255) === cav) seen.infund++; } });
var _y = sampleCode(r, pose, world(_a, _a.pelvisC)); if (_y != null) { seen.inPlane++; if ((_y & 255) === cav) seen.pelvis++; }
var _L = sinusFat(side, r, pose), grade = 'none';
 
 
if (_L.cavArea >= RULE.mildCav && _L.fatFrac < RULE.severeFat) grade = 'severe';
else if (_L.cavArea >= RULE.mildCav && (seen.papilla >= 1 || _L.fatFrac < RULE.moderateFat)) grade = 'moderate';
else if (_L.cavArea >= RULE.mildCav || seen.infund >= 1 || seen.pelvis) grade = 'mild';
seen.fatFrac = _L.fatFrac; seen.cavArea = _L.cavArea;
return { grade: grade, seen: seen };
}
 
function traceKidney(side, log) {
var _a = _aK[side], name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
function _w(title, _dQ, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 0.5) { var w = world(_a, [_dQ[0] + d[0] * s, _dQ[1] + d[1] * s, _dQ[2] + d[2] * s]); var m = name(A.classify(w[0], w[1], w[2])); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
}
log('\n' + side.toUpperCase() + ' KIDNEY  case ' + JSON.stringify(CASE[side]) + '  semi-axes ' + _a.r.map(function (x) { return x.toFixed(1); }).join(' × ') + '  sinus ' + _a.sinus.r.map(function (x) { return x.toFixed(1); }).join(' × ') + ' at +' + _a.sinus.c[1] + ' medial  hilum exit ' + _a.hil.exit.toFixed(1) + ' mm  cap keeps ' + (_a.r[0] - _a.cap[0]).toFixed(1) + ' mm');
log('  pyramids (' + _a.pyr.length + '): p, angle → height, base radius');
_a.pyr.forEach(function (_h) { log('    p ' + String(_h.p).padStart(5) + '  ' + String(_h.ang).padStart(4) + '°  h ' + _h.h.toFixed(1).padStart(5) + '  rb ' + _h.rb.toFixed(1)); });
log('  collecting system: ' + _a.tree.length + ' elements (grade ' + _a.grade + ': pelvis AP ' + _a.g.ap + ', major r ' + _a.g.major + ', minor r ' + _a.g.minor + ')');
log('  material along rays (mm from the sinus centre; sid/material):');
_w('sinus centre → lateral (mid)', _a.sinus.c, [0, -1, 0], 40);
_w('sinus centre → upper pole', _a.sinus.c, [1, 0, 0], 70);
_w('sinus centre → lower pole', _a.sinus.c, [-1, 0, 0], 70);
_w('sinus centre → hilum (out)', _a.sinus.c, _a.hil.dir, 60);
_w('sinus centre → anterior', _a.sinus.c, [0, 0, 1], 30);
_w('sinus centre → posterior', _a.sinus.c, [0, 0, -1], 30);
_a.pyr.slice(0, 4).forEach(function (_h, i) { _w('pyramid ' + i + ' (p ' + _h.p + ', ' + _h.ang + '°): sinus → capsule', _a.sinus.c, V.sub(_h.base, _a.sinus.c), _an(_a.sinus.c, _h.base) + 15); });
}
function traceBladder(log) {
var b = _l, name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
log('\nBLADDER  case ' + JSON.stringify(CASE.bladder) + '  ' + b.mL + ' mL  shape ' + b.shape + ' (n ' + b.n + (b.taper ? ', taper ' + b.taper : '') + ', paper factor ' + b.f + ')  semi-axes ' + b.ax.map(function (x) { return x.toFixed(1); }).join(' × ') + '  centre ' + b.c.map(function (x) { return x.toFixed(0); }).join(',') + '  wall ' + b.wall + (b.balloon ? '  balloon r ' + b.balloon.r.toFixed(1) + ' at ' + b.balloon.c.map(function (x) { return x.toFixed(0); }).join(',') : ''));
function _w(title, _H, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 0.5) { var m = name(A.classify(_H[0] + d[0] * s, _H[1] + d[1] * s, _H[2] + d[2] * s)); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
}
var _g2 = b.c[2];
_w('suprapubic skin → back, at the centre height', [X0, B.skinY(X0, _g2), _g2], [0, -1, 0], 160);
_w('suprapubic skin → back, at the floor + 12', [X0, B.skinY(X0, K.BLADDER.floor + 12), K.BLADDER.floor + 12], [0, -1, 0], 160);
_w('bladder centre → up (dome)', b.c, [0, 0, 1], 80);
_w('bladder centre → down (floor)', b.c, [0, 0, -1], 70);
_w('bladder centre → patient left', b.c, [1, 0, 0], 80);
}
Z$.Renal = {
K: K, S: S, L: L, CASE: CASE, getCase: getCase, setCase: setCase, kidneyPreset: kidneyPreset, apply: apply,
kidney: _Z, bladder: function () { return _l; }, world: world, local: local, classify: classify,
shapeVolumeFactor: shapeVolumeFactor, bladderScale: bladderScale, buildBladder: buildBladder, shapeQ: shapeQ,
gradeOnRaster: gradeOnRaster, sinusFat: sinusFat, RULE: RULE, sampleCode: sampleCode, traceKidney: traceKidney, traceBladder: traceBladder,
isUrine: function (_2) { var n = SIDS[_2]; return n === 'BLADDER' || n === 'BL_NECK'; }
};
apply();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) { (_d.Z$ || (_d.Z$ = {})).BLADDER = JSON.parse(atob("eyJnZW5lcmF0ZWQiOiIyMDI2LTA5LTEyVDEyOjU0OjE2LjcyNloiLCJweCI6MSwiYmFzZSI6WzU1LDMwLDQ1XSwidGFibGVzIjp7ImVsbGlwc29pZCI6W1swLjI4LDEwLjddLFswLjMyLDE1LjldLFswLjM2LDIyLjVdLFswLjQsMzFdLFswLjQ1LDQzLjhdLFswLjUsNTkuOV0sWzAuNTUsNzkuOV0sWzAuNiwxMDQuM10sWzAuNjYsMTM4XSxbMC43MiwxNzkuOV0sWzAuNzgsMjI4XSxbMC44NSwyOTUuM10sWzAuOTIsMzc1LjJdLFsxLDQ4Mi4yXSxbMS4wOCw2MDYuOF0sWzEuMTYsNzUwLjFdLFsxLjI1LDkzNS44XV0sImN1Ym9pZCI6W1swLjI4LDExLjldLFswLjMyLDE3LjddLFswLjM2LDI1LjFdLFswLjQsMzQuNV0sWzAuNDUsNDguNV0sWzAuNSw2Ni4xXSxbMC41NSw4OC42XSxbMC42LDExNl0sWzAuNjYsMTUyLjddLFswLjcyLDE5OV0sWzAuNzgsMjUwLjRdLFswLjg1LDMyMy4xXSxbMC45Miw0MDkuNF0sWzEsNTIzLjZdLFsxLjA4LDY1Ni45XSxbMS4xNiw4MDkuMl0sWzEuMjUsMTAwNC45XV0sInVuZGVmaW5lZCI6W1swLjI4LDkuNV0sWzAuMzIsMTQuMV0sWzAuMzYsMjBdLFswLjQsMjcuNV0sWzAuNDUsMzguOV0sWzAuNSw1My4zXSxbMC41NSw3MS4xXSxbMC42LDkyLjZdLFswLjY2LDEyMi44XSxbMC43MiwxNTkuOF0sWzAuNzgsMjAyLjddLFswLjg1LDI2Mi41XSxbMC45MiwzMzMuM10sWzEsNDI4XSxbMS4wOCw1MzkuMV0sWzEuMTYsNjY3LjVdLFsxLjI1LDgzNC45XV0sInByaXNtIjpbWzAuMjgsOS4xXSxbMC4zMiwxMy42XSxbMC4zNiwxOS40XSxbMC40LDI2LjVdLFswLjQ1LDM3LjZdLFswLjUsNTEuNV0sWzAuNTUsNjguOF0sWzAuNiw4OS41XSxbMC42NiwxMTguN10sWzAuNzIsMTU0LjRdLFswLjc4LDE5NS45XSxbMC44NSwyNTMuN10sWzAuOTIsMzIyLjFdLFsxLDQxMy41XSxbMS4wOCw1MjAuM10sWzEuMTYsNjQzLjFdLFsxLjI1LDgwMi41XV19LCJmYWN0b3JzIjp7ImVsbGlwc29pZCI6MC44MSwiY3Vib2lkIjowLjg4NSwidW5kZWZpbmVkIjowLjcyLCJwcmlzbSI6MC42OTV9fQ==")); if (_d.Z$.Renal) _d.Z$.Renal.apply(); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, R = Z$.Renal, _gw = R.L;
var _cG = { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' };
var REF = { right: _cG, left: _cG, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'f', fluid: 0 };
var REF_M = { right: _cG, left: _cG, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'm', fluid: 0 };
function _a8(p) { return typeof p === 'function' ? p() : p; }
function under(ref, _G) { var _M = R.getCase(); R.setCase(ref); try { return _G(); } finally { R.setCase(_M); } }
 
var P = under(REF, function () {
var _b = {}; Object.keys(_gw).forEach(function (k) { _b[k] = _a8(_gw[k]); });
var rk = R.kidney('right'), lk = R.kidney('left');
 
 
_b.RK_LONG_N = rk.eA.slice(); _b.LK_LONG_N = lk.eA.slice();
_b.RK_SHORT_N = rk.eL.slice(); _b.LK_SHORT_N = lk.eL.slice();
return _b;
});
var _jE = V.norm([0, 0.5, -0.866]);  
var LIST = [
{ id: 'rk-long', name: 'Right kidney, long axis', short: 'R kidney · long', window: 'ruq', scoreDepth: 160,
target: { normal: P.RK_LONG_N, normBand: 20, pts: [P.RK_UP, P.RK_LO, P.RK_C], centre: P.RK_C, right: [P.RK_LO], left: [P.RK_UP] },
seed: { u: -55, v: -194, rot: 13, fan: -24, rock: 15 },  
anchor: P.RK_C, req: ['RKID', 'RK_UP', 'RK_LO', 'LIVER'], bonus: ['RK_PYR', 'LTIP'], excl: ['LV', 'RV'], unshadowed: ['RKID'], want: { RKID: 12, RK_UP: 2, RK_LO: 2, LIVER: 4, RK_PYR: 2, LTIP: 1 }, ref: REF,
how: 'Probe on the right flank in the mid-axillary line, between the lower ribs, indicator toward the head. Rotate until the kidney is longest on screen: upper pole on the left, lower pole on the right, the liver above it.',
teach: 'Right kidney, long axis: the whole kidney pole to pole with its dark cortex, dark pyramids and bright central sinus, the liver as the window. Hydronephrosis shows as black branches inside the bright sinus.' },
{ id: 'rk-short', name: 'Right kidney, short axis', short: 'R kidney · short', window: 'ruq', scoreDepth: 160,
target: { normal: P.RK_SHORT_N, normBand: 20, pts: [P.RK_C, P.RK_HIL, P.RK_LAT], centre: P.RK_C, right: [P.RK_POST], left: [P.RK_ANT] },
anchor: P.RK_C, req: ['RKID', 'RK_HIL', 'LIVER'], bonus: ['RK_VEIN'], excl: ['LV', 'RV'], unshadowed: ['RKID'], want: { RKID: 8, RK_HIL: 0.4, LIVER: 4, RK_VEIN: 0.2 }, ref: REF,
how: 'From the long axis, rotate 90° clockwise so the indicator points anteriorly: the kidney in cross-section, C-shaped, its hilum opening toward the midline with the renal vein leaving it.',
teach: 'Right kidney, short axis: the C-shaped section through the hilum. Hollow structures at the hilum are vessels, not calyces — check them in the long axis.' },
{ id: 'lk-long', name: 'Left kidney, long axis', short: 'L kidney · long', window: 'luq', scoreDepth: 160,
target: { normal: P.LK_LONG_N, normBand: 20, pts: [P.LK_UP, P.LK_LO, P.LK_C], centre: P.LK_C, right: [P.LK_LO], left: [P.LK_UP] },
seed: { u: -42, v: -149, rot: -19, fan: 29, rock: -5 },
anchor: P.LK_C, req: ['LKID', 'LK_UP', 'LK_LO', 'SPLEEN'], bonus: ['LK_PYR', 'DIAPHRAGM'], excl: ['LV', 'RV'], unshadowed: ['LKID'], want: { LKID: 12, LK_UP: 2, LK_LO: 2, SPLEEN: 3, LK_PYR: 2, DIAPHRAGM: 0.8 }, ref: REF,
how: 'Probe on the left flank in the posterior axillary line — higher and further back than on the right, knuckles on the bed — indicator toward the head. Rotate until the kidney is longest: spleen and upper pole on the left of the screen.',
teach: 'Left kidney, long axis: pole to pole under the spleen. The left kidney sits higher and further back than the right; its window is the spleen, not the liver.' },
{ id: 'lk-short', name: 'Left kidney, short axis', short: 'L kidney · short', window: 'luq', scoreDepth: 160,
target: { normal: P.LK_SHORT_N, normBand: 20, pts: [P.LK_C, P.LK_HIL, P.LK_LAT], centre: P.LK_C, right: [P.LK_POST], left: [P.LK_ANT] },
anchor: P.LK_C, req: ['LKID', 'LK_HIL'], bonus: ['SPLEEN', 'LK_VEIN'], excl: ['LV', 'RV'], unshadowed: ['LKID'], want: { LKID: 8, LK_HIL: 0.4, SPLEEN: 3, LK_VEIN: 0.2 }, ref: REF,
how: 'From the long axis, rotate 90° clockwise so the indicator points anteriorly: the left kidney in cross-section with its hilum toward the midline.',
teach: 'Left kidney, short axis: the C-shaped section through the hilum; the spleen may sit at the upper edge of the picture.' },
{ id: 'bl-trans', name: 'Bladder, transverse', short: 'Bladder · transverse', window: 'pelvis', scoreDepth: 140,
target: { normal: _jE, normBand: 22, pts: [P.BL_C, P.BL_R, P.BL_L], centre: P.BL_C, right: [P.BL_L], left: [P.BL_R] },
anchor: P.BL_C, req: [['BLADDER', 'FOLEY'], ['POUCH', 'FF_PEL'], ['UTERUS', 'PROST', 'SEMV', 'RECTUM']], bonus: [], excl: [], caudal: 'fan', want: { BLADDER: 14, POUCH: 1.5, FF_PEL: 1.5, UTERUS: 2.5, PROST: 1, SEMV: 0.3, RECTUM: 0.5, FOLEY: 0.5 }, ref: REF,
how: 'Just above the pubic bone, indicator to the patient\'s right, beam aimed down into the pelvis behind the bone. The bladder fills the near field; its posterior wall and the tissue behind it lie deep.',
teach: 'Bladder, transverse: the bladder in cross-section — measure its width and its anteroposterior depth here. A Foley balloon is a round anechoic ball with a bright rim inside the lumen.' },
{ id: 'bl-sag', name: 'Bladder, sagittal', short: 'Bladder · sagittal', window: 'pelvis', scoreDepth: 140,
target: { normal: [1, 0, 0], normBand: 12, pts: [P.BL_C, P.BL_DOME, P.BL_BASE], centre: P.BL_C, right: [P.BL_BASE], left: [P.BL_DOME] },
anchor: P.BL_C, req: [['BLADDER', 'FOLEY'], ['BL_NECK', 'FOLEY'], ['UTERUS', 'RECTUM', 'PROST']], bonus: [['POUCH', 'FF_PEL'], 'CATH'], excl: [], caudal: 'rock', want: { BLADDER: 14, BL_NECK: 0.4, UTERUS: 3, RECTUM: 0.5, PROST: 1, POUCH: 1.5, FF_PEL: 1.5, FOLEY: 0.5, CATH: 0.1 }, ref: REF,
how: 'Rotate 90° from the transverse view so the indicator points to the head: the bladder in long axis, its dome on the left of the screen, its neck on the right, the uterus or rectum behind it.',
teach: 'Bladder, sagittal: the bladder in long axis — measure its cranio-caudal length here. The balloon sits at the neck; a balloon seen below the neck, in the urethra, is a misplaced Foley.' }
];
var BY = {}; LIST.forEach(function (v) { BY[v.id] = v; });
var BASIC = LIST.slice();
var GROUPS = [
{ id: 'ruq', name: 'Right flank', ids: ['rk-long', 'rk-short'], adv: [] },
{ id: 'luq', name: 'Left flank', ids: ['lk-long', 'lk-short'], adv: [] },
{ id: 'pelvis', name: 'Suprapubic', ids: ['bl-trans', 'bl-sag'], adv: [] }
];
var PLANES = ['rk-long', 'rk-short', 'lk-long', 'lk-short', 'bl-trans', 'bl-sag'];
function forCase(plane) { return BY[plane]; }
var TOL = { pass: { plane: 25, beam: 40, anchor: 14 }, two: { plane: 12, anchor: 6 }, three: { plane: 6, anchor: 3 } };
var WANT = { DIAPHRAGM: 0.8, LTIP: 1.2, POUCH: 1.5, FF_PEL: 1.5, RECTUM: 0.5, SEMV: 0.3, PROST: 1 }, WANT_DEFAULT = 5.0;
function want(v, s) { return (v.want && v.want[s] != null) ? v.want[s] : (WANT[s] != null ? WANT[s] : WANT_DEFAULT); }
 
function _i9(r) { return Array.isArray(r) ? r[0] : r; }
function reqArea(_m, r) { if (!Array.isArray(r)) return _m[r] || 0; var best = 0; r.forEach(function (s) { best = Math.max(best, _m[s] || 0); }); return best; }
function reqWant(v, r) { return want(v, _i9(r)); }
function reqKey(r) { return Array.isArray(r) ? r.join('|') : r; }
function reqSatisfied(v, c, _m, r) {
if (!Array.isArray(r)) { var key = r, need = c && c.req && c.req[key] != null ? c.req[key] : 0.3 * want(v, r); return (_m[r] || 0) >= need; }
for (var i = 0; i < r.length; i++) if ((_m[r[i]] || 0) >= 0.3 * want(v, r[i])) return true;
return false;
}
function canon(id) { return (Z$.CANON || {})[id]; }
 
function withRef(v, _G) {
var _M = R.getCase(), _H = Z$.TTE.position();
R.setCase(v.ref || REF); Z$.TTE.setPosition('supine');
try { return _G(); } finally { R.setCase(_M); Z$.TTE.setPosition(_H); }
}
var _bH = {};
function health(id) {
if (_bH[id]) return _bH[id];
var v = BY[id], c = canon(id);
if (!c) return (_bH[id] = { ok: false, missing: ['no canonical state'], unwanted: [] });
return (_bH[id] = withRef(v, function () {
var pose = Z$.TTE.pose(v.window, c.state);
var r = Z$.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4 }), _m = Z$.Echo.areas(r), _a3 = [], extra = [];
v.req.forEach(function (s) {
if (!reqSatisfied(v, null, _m, s)) _a3.push({ sid: reqKey(s), area: reqArea(_m, s), want: reqWant(v, s) });
});
v.excl.forEach(function (s) { var a = _m[s] || 0; if (a > 1.5) extra.push({ sid: s, area: a }); });
var self = score(id, c.state, false), selfOK = !!(self.pass && self.stars === 3);
var cb = Z$.TTE.centreBlock(pose, 80);
return { ok: !_a3.length && !extra.length && selfOK, selfOK: selfOK, self: self, missing: _a3, unwanted: extra, areas: _m, blocked: blockedFraction(r), centreBlocked: cb };
}));
}
function shown(v) { return v.tier !== 'advanced' || health(v.id).ok; }
function planeMatch(v, pose) {
var c = canon(v.id); if (!c) return null;
var plane = V.angle(pose.Nc || pose.N, c.N) / V.DEG, beam = V.angle(pose.n, c.n) / V.DEG;
var rel = V.sub(c.anchor, pose.apex || pose.tip), dist = Math.abs(V.dot(rel, pose.N));
var ax = V.dot(rel, pose.L), ay = V.dot(rel, pose.n), _bn = pose.R || 0, half = (pose.fov || 90) / 2 * V.DEG;
var rho = Math.sqrt(ax * ax + ay * ay);
var inSector = rho > _bn + 5 && Math.abs(Math.atan2(ax, ay)) < half * 0.95 && rho < _bn + v.scoreDepth;
return { plane: plane, beam: beam, anchor: dist, inSector: inSector };
}
function blockedFraction(r) {
var _F = A.SIDX.SHADOW, tot = 0, k;
for (k = 0; k < r.inS.length; k++) if (r.inS[k]) tot++;
return tot ? r.cnt[_F] / tot : 0;
}
function structureCheck(v, pose, _i6) {
var c = canon(v.id), r = Z$.Echo.raster(pose, v.scoreDepth, 1.2, _i6 || { bins: 121, step: 1.4 });
var _m = Z$.Echo.areas(r), _a3 = [], extra = [];
v.req.forEach(function (s) { if (!reqSatisfied(v, c, _m, s)) _a3.push(reqKey(s)); });
v.excl.forEach(function (s) { var max = c && c.excl && c.excl[s] != null ? c.excl[s] : 1.5; if ((_m[s] || 0) > max) extra.push(s); });
return { ok: !_a3.length && !extra.length, missing: _a3, unwanted: extra, areas: _m, blocked: blockedFraction(r), raster: r };
}
function score(id, state, _cw) {
var v = BY[id], pose = Z$.TTE.pose(v.window, state);
if (!pose) return { pass: false, stars: 0, offTorso: true };
var m = planeMatch(v, pose), s = structureCheck(v, pose);
var _cs = m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector;
var cb = Z$.TTE.centreBlock(pose, 80), _gd = cb != null && cb < 40;
var pass = _cs && s.ok && !_gd, stars = 0;
if (pass) {
stars = 1;
if (m.plane <= TOL.two.plane && m.anchor <= TOL.two.anchor) stars = 2;
if (m.plane <= TOL.three.plane && m.anchor <= TOL.three.anchor) stars = 3;
if (_cw && stars > 2) stars = 2;
}
var blockedWindow = false;
if (_cs && !s.ok && s.missing.length) {
var c = canon(id), _v = Z$.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4, noBlock: true }), _he = Z$.Echo.areas(_v);
blockedWindow = v.req.every(function (_gx) { var key = reqKey(_gx); if (s.missing.indexOf(key) < 0) return true; return reqSatisfied(v, c, _he, _gx); });
}
return {
pass: pass, stars: stars, match: m, structures: s, pose: pose, state: pose.state,
position: Z$.TTE.position(), mirrored: m.plane > 150, blockedWindow: blockedWindow, centreBlocked: _gd ? cb : null
};
}
function nearest(win, state) { var p = Z$.TTE.pose(win, state); return p ? nearestPose(p) : { view: null }; }
function nearestPose(pose) {
var best = [];
LIST.forEach(function (v) {
if (pose.win && v.window !== pose.win) return;
if (!shown(v)) return;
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
function sweepFor(id, state, need) {
var v = BY[id], key = v.caudal || 'rock', steps = [0, -8, 8, -16, 16, -24, 24, -32, 32, -40, 40], _dx = [0, -10, -20, 10];
var W = Z$.TTE.WINDOWS[v.window], presses = W.press ? [0, 15, 30] : [0];  
for (var k = 0; k < presses.length; k++) for (var i = 0; i < steps.length; i++) for (var j = 0; j < _dx.length; j++) {
var st = Object.assign({}, state); st[key] += steps[i]; st.v += _dx[j]; if (W.press) st.press = Math.max(st.press || 0, presses[k]);
var sc = score(id, st); if (!sc.pass) continue;
if (need && need.length) { var _m = sc.structures.areas, _iI = need.every(function (s) { return (_m[s] || 0) >= 0.3 * want(v, s); }); if (!_iI) continue; }
return { state: st, moved: steps[i], dv: _dx[j], press: st.press || 0, score: sc };
}
return null;
}
function kidneyLength(r, side) {
var pre = side === 'right' ? 'RK' : 'LK', _ar = {}, s;
for (s = 1; s < A.SIDS.length; s++) { var n = A.SIDS[s]; if (n === pre + 'ID' || n === pre + 'ID_S' || n === pre + 'ID_C' || n.indexOf(pre + '_') === 0 && ['UP', 'LO', 'HIL', 'PYR', 'CAV'].indexOf(n.slice(3)) >= 0) _ar[s] = 1; }
var pts = [], halfW = r.W * r.px / 2, W = r.W, i, j;
for (j = 0; j < r.H; j++) for (i = 0; i < W; i++) { if (_ar[r.codes[j * W + i] & 255]) pts.push([(i + 0.5) * r.px - halfW, r.yTop + (j + 0.5) * r.px]); }
if (pts.length < 2) return 0;
var step = Math.max(1, Math.floor(pts.length / 900)), sub = pts.filter(function (_, k) { return k % step === 0; }), best = 0;
for (i = 0; i < sub.length; i++) for (j = i + 1; j < sub.length; j++) { var _c = sub[i][0] - sub[j][0], dy = sub[i][1] - sub[j][1], d = _c * _c + dy * dy; if (d > best) best = d; }
return Math.sqrt(best);
}
Z$.Views = { LIST: LIST, BASIC: BASIC, ADVANCED: [], BY: BY, GROUPS: GROUPS, PLANES: PLANES, forCase: forCase, TOL: TOL, REF: REF, REF_M: REF_M, P: P,
WANT: WANT, WANT_DEFAULT: WANT_DEFAULT, want: want, reqKey: reqKey, reqArea: reqArea, reqWant: reqWant, reqSatisfied: reqSatisfied, health: health, shown: shown, withRef: withRef, blockedFraction: blockedFraction,
planeMatch: planeMatch, structureCheck: structureCheck, score: score, nearest: nearest, nearestPose: nearestPose, canon: canon, kidneyLength: kidneyLength, sweepFor: sweepFor,
resetHealth: function () { _bH = {}; } };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) { (_d.Z$ || (_d.Z$ = {})).CANON = JSON.parse(atob("eyJyay1sb25nIjp7IndpbmRvdyI6InJ1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTU1LCJ2IjotMTk0LCJyb3QiOjEzLCJmYW4iOi0yNCwicm9jayI6MTV9LCJOIjpbLTAuMTUyMiwwLjk2NjgsMC4yMDU1XSwibiI6WzAuOTc5MywwLjExOTMsMC4xNjM4XSwiYW5jaG9yIjpbLTk3LjksLTU4LjY2LC0xNzUuMTRdLCJyZXEiOnsiUktJRCI6Mi41LCJSS19VUCI6MC42NSwiUktfTE8iOjAuNiwiTElWRVIiOjEuMTd9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0IjoxMTIuOSwic2hhZG93IjowLjQ3NiwiY2VudHJlQmxvY2tlZCI6bnVsbH0sInJrLXNob3J0Ijp7IndpbmRvdyI6InJ1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTQyLjUsInYiOi0xNjUsInJvdCI6LTkwLCJmYW4iOjEwLCJyb2NrIjotMzAuNn0sIk4iOlstMC4xNTUyLC0wLjA3NzksLTAuOTg0OF0sIm4iOlswLjk4NiwtMC4wNzQyLC0wLjE0OTVdLCJhbmNob3IiOlstOTcuOTUsLTU3Ljk4LC0xNzQuNzFdLCJyZXEiOnsiUktJRCI6Mi41LCJSS19ISUwiOjAuMjksIkxJVkVSIjoyLjV9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0Ijo2LjQsInNoYWRvdyI6MC4yNDgsImNlbnRyZUJsb2NrZWQiOm51bGx9LCJsay1sb25nIjp7IndpbmRvdyI6Imx1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTQwLCJ2IjotMTUxLCJyb3QiOi0xOSwiZmFuIjoyOC42LCJyb2NrIjotMC41fSwiTiI6Wy0wLjM0MzUsLTAuODk0NiwtMC4yODU4XSwibiI6Wy0wLjkwMjIsMC4zOTg5LC0wLjE2NDJdLCJhbmNob3IiOls1Mi4wOCwtNjcuNzksLTE1OS45M10sInJlcSI6eyJMS0lEIjoyLjUsIkxLX1VQIjowLjUzLCJMS19MTyI6MC45OSwiU1BMRUVOIjowLjY5fSwiZXhjbCI6eyJMViI6MC44LCJSViI6MC44fSwiY29zdCI6MzMuNSwic2hhZG93IjowLjU5MSwiY2VudHJlQmxvY2tlZCI6bnVsbH0sImxrLXNob3J0Ijp7IndpbmRvdyI6Imx1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTMxLCJ2IjotMTUwLjMsInJvdCI6ODguOCwiZmFuIjotOS4xLCJyb2NrIjotMzAuMn0sIk4iOlstMC4xMjI4LDAuMTAxLDAuOTg3M10sIm4iOlstMC45NDY1LDAuMjg3MywtMC4xNDcxXSwiYW5jaG9yIjpbNTEuOTYsLTY3Ljk2LC0xNTkuNjVdLCJyZXEiOnsiTEtJRCI6Mi41LCJMS19ISUwiOjAuMjh9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0Ijo3LjgsInNoYWRvdyI6MC4yOTcsImNlbnRyZUJsb2NrZWQiOm51bGx9LCJibC10cmFucyI6eyJ3aW5kb3ciOiJwZWx2aXMiLCJzZXgiOm51bGwsInN0YXRlIjp7InUiOi0xMiwidiI6LTM1Ny44LCJyb3QiOjkwLCJmYW4iOi0yMCwicm9jayI6MCwicHJlc3MiOjIuNn0sIk4iOlswLC0wLjE3NDksMC45ODQ2XSwibiI6WzAsLTAuOTg0NiwtMC4xNzQ5XSwiYW5jaG9yIjpbLTEyLDE4LjA5LC0zNjguMTddLCJyZXEiOnsiQkxBRERFUiI6Mi41LCJQT1VDSHxGRl9QRUwiOjIuNSwiVVRFUlVTfFBST1NUfFNFTVZ8UkVDVFVNIjoyLjV9LCJleGNsIjp7fSwiY29zdCI6My42LCJzaGFkb3ciOjAuMDA5LCJjZW50cmVCbG9ja2VkIjpudWxsfSwiYmwtc2FnIjp7IndpbmRvdyI6InBlbHZpcyIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTEyLCJ2IjotMzMwLCJyb3QiOjAsImZhbiI6MCwicm9jayI6LTM4LjMsInByZXNzIjowfSwiTiI6WzEsMCwwXSwibiI6WzAsLTAuODc5OCwtMC40NzU0XSwiYW5jaG9yIjpbLTEyLDE4LjA5LC0zNjguMTNdLCJyZXEiOnsiQkxBRERFUiI6Mi41LCJCTF9ORUNLIjowLjU3LCJVVEVSVVN8UkVDVFVNfFBST1NUIjoyLjV9LCJleGNsIjp7fSwiY29zdCI6MTMuOSwic2hhZG93IjowLjI1MSwiY2VudHJlQmxvY2tlZCI6bnVsbH19")); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) { (_d.Z$ || (_d.Z$ = {})).FLUID = JSON.parse(atob("eyJnZW5lcmF0ZWQiOiIyMDI2LTA5LTEyVDA0OjM5OjA4LjE4MloiLCJweCI6MiwibGFkZGVyIjpbMiwzLDQsNSw2LDgsMTAsMTIsMTUsMTgsMjIsMjYsMzAsMzYsNDIsNTAsNjBdLCJ0YWJsZXMiOnsiTU9SIjpbWzAsMF0sWzIsOS45OF0sWzMsMTUuNl0sWzQsMjAuOTddLFs1LDI2Ljk5XSxbNiwzMi45XSxbOCw0NS43NF0sWzEwLDU5LjczXSxbMTIsNzQuNjFdLFsxNSw5OS4zOV0sWzE4LDEyNi42OF0sWzIyLDE2Ny44Nl0sWzI2LDIxMy44OV0sWzMwLDI2NC4xOV0sWzM2LDM0Ny4yM10sWzQyLDQzOC44XSxbNTAsNTY5Ljg0XSxbNjAsNzIwLjMzXV0sIlJTVUIiOltbMCwwXSxbMiwxNy40NF0sWzMsMjYuNTRdLFs0LDM1LjA3XSxbNSw0My40XSxbNiw1Mi4zN10sWzgsNjkuNzZdLFsxMCw4Ni45MV0sWzEyLDEwMy45MV0sWzE1LDEyOS44M10sWzE4LDE1Ni4wNV0sWzIyLDE5MC40NV0sWzI2LDIyNC45XSxbMzAsMjU5LjI1XSxbMzYsMzExLjJdLFs0MiwzNjIuOTRdLFs1MCw0MzIuMDRdLFs2MCw1MTguMzFdXSwiTFNVQiI6W1swLDBdLFsyLDQuNDVdLFszLDYuNjRdLFs0LDguOV0sWzUsMTEuMzldLFs2LDEzLjddLFs4LDE4LjU1XSxbMTAsMjMuMTRdLFsxMiwyOC4wOF0sWzE1LDM1LjQ2XSxbMTgsNDMuMDFdLFsyMiw1My41NV0sWzI2LDY0LjM0XSxbMzAsNzUuODhdLFszNiw5MS42XSxbNDIsMTA1LjRdLFs1MCwxMjEuMDZdLFs2MCwxMzcuNDJdXSwiU1BSIjpbWzAsMF0sWzIsMy45NF0sWzMsNS44XSxbNCw3LjkzXSxbNSwxMC40MV0sWzYsMTIuNjNdLFs4LDE3LjhdLFsxMCwyMy4yNl0sWzEyLDI5LjIzXSxbMTUsMzkuM10sWzE4LDUwLjY2XSxbMjIsNjcuNjddLFsyNiw4Ny4zNF0sWzMwLDEwOS4zMl0sWzM2LDE0NC45NV0sWzQyLDE4My45OF0sWzUwLDI0MC4yOV0sWzYwLDMxMy4xNF1dLCJQRUxfZW1wdHlfZiI6W1swLDBdLFsyLDMuMTldLFszLDQuNjZdLFs0LDYuNDZdLFs1LDguMjRdLFs2LDEwLjE1XSxbOCwxMy44Nl0sWzEwLDE4LjA5XSxbMTIsMjIuNzRdLFsxNSwzMC4xNF0sWzE4LDM3LjkxXSxbMjIsNDkuOTddLFsyNiw2My4zMV0sWzMwLDc4LjUxXSxbMzYsMTAzLjk0XSxbNDIsMTMxLjUzXSxbNTAsMTY4Ljk0XSxbNjAsMjE4Ljk4XV0sIlBFTF9lbXB0eV9tIjpbWzAsMF0sWzIsMi4wM10sWzMsMy4wN10sWzQsNC4zNF0sWzUsNS43Nl0sWzYsNi45Nl0sWzgsMTAuMThdLFsxMCwxNC4yNV0sWzEyLDE4LjQxXSxbMTUsMjYuMzhdLFsxOCwzNi4wM10sWzIyLDUxLjY3XSxbMjYsNzAuNjldLFszMCw5Mi45M10sWzM2LDEzMi41Ml0sWzQyLDE4MC4wNF0sWzUwLDI1NS40NV0sWzYwLDM3My42Nl1dLCJMT09QX2VtcHR5IjpbWzAsMF0sWzIsMC4wNl0sWzMsMC4xOV0sWzQsMC4zOF0sWzUsMC45XSxbNiwxLjQxXSxbOCwzLjUyXSxbMTAsNi42Nl0sWzEyLDExLjVdLFsxNSwyMS43NF0sWzE4LDM1LjkyXSxbMjIsNjMuMDJdLFsyNiwxMDIuMjhdLFszMCwxNTQuNzVdLFszNiwyNjQuOTldLFs0Miw0MzMuNzhdLFs1MCw3NDIuOV0sWzYwLDExNzEuMzZdXSwiUEVMX2hhbGZfZiI6W1swLDBdLFsyLDUuNTddLFszLDguNzRdLFs0LDExLjU2XSxbNSwxNC45Ml0sWzYsMTcuODFdLFs4LDI0LjA2XSxbMTAsMzAuN10sWzEyLDM3LjE5XSxbMTUsNDguMjVdLFsxOCw1OC42Nl0sWzIyLDc0LjM3XSxbMjYsOTMuMjhdLFszMCwxMTMuM10sWzM2LDE0My4wNl0sWzQyLDE2Ny42NV0sWzUwLDE5Ni43M10sWzYwLDIzMS40OF1dLCJQRUxfaGFsZl9tIjpbWzAsMF0sWzIsOC4wMl0sWzMsMTIuNTVdLFs0LDE3LjI2XSxbNSwyMi4xNF0sWzYsMjcuMTddLFs4LDM4LjAxXSxbMTAsNDkuNDddLFsxMiw2MS44OV0sWzE1LDgzLjIyXSxbMTgsMTA2XSxbMjIsMTQwLjk5XSxbMjYsMTgxLjExXSxbMzAsMjI2LjM5XSxbMzYsMzAxLjY0XSxbNDIsMzg0LjA1XSxbNTAsNDk2LjU4XSxbNjAsNjMyLjU4XV0sIkxPT1BfaGFsZiI6W1swLDBdLFsyLDAuMDZdLFszLDAuMTldLFs0LDAuMzhdLFs1LDAuOV0sWzYsMS40MV0sWzgsMy41Ml0sWzEwLDYuNjZdLFsxMiwxMS41XSxbMTUsMjEuNzRdLFsxOCwzNS45Ml0sWzIyLDYzLjAyXSxbMjYsMTAyLjI4XSxbMzAsMTU0Ljc1XSxbMzYsMjY0Ljk5XSxbNDIsNDMzLjc4XSxbNTAsNzQyLjldLFs2MCwxMTcxLjM2XV0sIlBFTF9mdWxsX2YiOltbMCwwXSxbMiw2LjE0XSxbMyw5LjQ2XSxbNCwxMy4xMV0sWzUsMTYuMjZdLFs2LDE5LjgzXSxbOCwyNi45OF0sWzEwLDM0LjQ2XSxbMTIsNDIuMjJdLFsxNSw1NC40Nl0sWzE4LDY3LjkxXSxbMjIsODcuMjhdLFsyNiwxMDcuNTZdLFszMCwxMjkuNTddLFszNiwxNjEuNzFdLFs0MiwxOTAuMjZdLFs1MCwyMjYuMjddLFs2MCwyNjguNTZdXSwiUEVMX2Z1bGxfbSI6W1swLDBdLFsyLDEzLjU0XSxbMywyMS4xNV0sWzQsMjguNzZdLFs1LDM2LjQyXSxbNiw0NC45NF0sWzgsNjIuMDFdLFsxMCw4MC4xOV0sWzEyLDk5Ljg3XSxbMTUsMTMxLjVdLFsxOCwxNjUuMDZdLFsyMiwyMTMuMzFdLFsyNiwyNjUuMTVdLFszMCwzMTcuNjVdLFszNiwzOTUuMDRdLFs0Miw0NzEuNDJdLFs1MCw1NzMuNjFdLFs2MCw2OTkuOTVdXSwiTE9PUF9mdWxsIjpbWzAsMF0sWzIsMC4wNl0sWzMsMC4xOV0sWzQsMC4zOF0sWzUsMC45XSxbNiwxLjQxXSxbOCwzLjUyXSxbMTAsNi42Nl0sWzEyLDExLjVdLFsxNSwyMS43NF0sWzE4LDM1LjkyXSxbMjIsNjMuMDJdLFsyNiwxMDIuMjhdLFszMCwxNTQuNzVdLFszNiwyNjQuOTldLFs0Miw0MzMuNzhdLFs1MCw3NDIuOV0sWzYwLDExNzEuMzZdXX19")); if (_d.Z$.Abdomen) _d.Z$.Abdomen.apply(); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, V = Z$.V, Views = Z$.Views, R = Z$.Renal, Echo = Z$.Echo, TTE = Z$.TTE;
var TOL = { kidney: 0.10, bladder: 0.20, lr: 15 };  
 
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
function _k(x, d) { var m = Math.pow(10, d || 0); return Math.round(x * m) / m; }
function _ay(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
function stars(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
 
function requirements(v) { return listOf(v.req.map(Views.reqKey)); }
function acquire(v, sc, _cw) {
var L = [], out = { pass: !!sc.pass, stars: sc.stars || 0, headline: '', lines: L };
function add(k, t) { L.push({ k: k, t: t }); }
if (sc.offTorso) { out.headline = 'The probe is off the body'; add('bad', 'Slide the probe back onto the ' + TTE.WINDOWS[v.window].name.toLowerCase() + ' window.'); return out; }
var m = sc.match, s = sc.structures, _m = s.areas;
if (sc.pass) {
var seen = v.req.map(Views.reqKey), extra = (v.bonus || []).filter(function (b) { return Views.reqSatisfied(v, null, _m, b); }).map(Views.reqKey);
out.headline = stars(sc.stars) + (sc.stars === 3 ? ' Textbook view' : sc.stars === 2 ? ' Good view' : ' Acceptable view');
add('ok', 'In the picture: ' + listOf(seen) + '.');
if (extra.length) add('ok', 'Bonus: ' + listOf(extra) + '.');
if (sc.stars < 3) {
var _jO = _cw && m.plane <= 6 && m.anchor <= 3;
if (_jO) add('warn', 'Your plane is ★★★ quality, but a hint was used, so the score is capped at ★★.');
else add('warn', 'To improve: the plane is ' + _k(m.plane) + '° from the standard one and the target is ' + _k(m.anchor) + ' mm off it (★★ needs ≤ 12° and ≤ 6 mm; ★★★ ≤ 6° and ≤ 3 mm).');
}
add('ok', v.teach);
return out;
}
var _cs = m.plane <= Views.TOL.pass.plane && m.beam <= Views.TOL.pass.beam && m.anchor <= Views.TOL.pass.anchor && m.inSector;
var near = Views.nearestPose(sc.pose);
if (sc.centreBlocked != null) {
out.headline = 'Footprint on a rib or gas';
add('bad', 'The middle of the beam is blocked ' + _k(sc.centreBlocked / 10, 1) + ' cm below the skin: the probe is sitting on a rib (or over gas). An image whose middle is shadow is not the view — slide the probe into the space between two ribs.');
}
if (sc.mirrored) {
out.headline = out.headline || 'Mirror image';
add('bad', 'This is the standard plane seen from the opposite side — the probe is turned half a turn (180°) from where it should be. Rotate it half a turn and the picture flips to the right way round.');
} else if (sc.blockedWindow) {
out.headline = out.headline || 'Right plane, blocked window';
add('bad', 'The angle is right, but ribs or gas hide the ' + listOf(s.missing) + '. Keep the angle and slide the probe up or down to the next rib space; every missing structure would show without the shadow.');
} else if (!_cs) {
out.headline = out.headline || 'Wrong plane';
if (m.plane > Views.TOL.pass.plane) {
if (near.view && near.view.id !== v.id) add('bad', 'This is the ' + near.view.name.toLowerCase() + ', not the ' + v.name.toLowerCase() + '. ' + (near.view.window === v.window && near.view.id.slice(0, 2) === v.id.slice(0, 2) ? 'Rotate the probe a quarter turn about its axis to change between the long and the short axis.' : 'Go to the ' + TTE.WINDOWS[v.window].name.toLowerCase() + ' window.'));
else add('bad', 'The picture plane is ' + _k(m.plane) + '° away from the standard plane (it must be within ' + Views.TOL.pass.plane + '°). ' + v.how);
}
if (m.beam > Views.TOL.pass.beam) add('bad', 'The beam is aimed ' + _k(m.beam) + '° off the standard direction — the probe is too tilted; put it more squarely on the skin.');
if (!m.inSector || m.anchor > Views.TOL.pass.anchor) add('bad', m.inSector
? 'The target is ' + _k(m.anchor) + ' mm out of the picture plane (it must be within ' + Views.TOL.pass.anchor + ' mm) — slide the probe, or fan it, until the organ sits in the middle of the beam.'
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
 
var have = v.req.filter(function (r) { return Views.reqSatisfied(v, null, _m, r); }).map(Views.reqKey);
if (have.length && have.length < v.req.length) add('ok', 'Already in view: ' + listOf(have) + '.');
if (!_cw) add('hint', 'Stuck? The Hint button describes the view (it caps the score at ★★).');
return out;
}
function hintHow(v) { return v.how; }
function hintMove(v, state) {
var c = Views.canon(v.id); if (!c) return '';
var _C = c.state, W = TTE.WINDOWS[v.window], P = [], flank = W.side && W.side !== 'front';
var _dv = _ay(_C.rot - state.rot), dv = _C.v - state.v, du = _C.u - state.u;
if (Math.abs(_dv) >= 4) P.push('rotate the probe ' + (_dv > 0 ? '↺ counter-clockwise' : '↻ clockwise') + ' about ' + _k(Math.abs(_dv)) + '°');
if (Math.abs(dv) >= 6) P.push('slide ' + (Math.abs(dv) >= 20 ? _k(Math.abs(dv) / 10, 1) + ' cm' : _k(Math.abs(dv)) + ' mm') + ' toward the ' + (dv > 0 ? 'head' : 'feet'));
if (Math.abs(du) >= 6) P.push('slide ' + (Math.abs(du) >= 20 ? _k(Math.abs(du) / 10, 1) + ' cm' : _k(Math.abs(du)) + ' mm') + ' toward the patient\'s ' + (flank ? (du > 0 ? 'front' : 'back') : (du > 0 ? 'left' : 'right')));
if (Math.abs(_C.fan - state.fan) >= 4) P.push('set the fan to about ' + (_C.fan > 0 ? '+' : _C.fan < 0 ? '−' : '') + _k(Math.abs(_C.fan)) + '° (you have ' + (state.fan > 0 ? '+' : state.fan < 0 ? '−' : '') + _k(Math.abs(state.fan)) + '°)');
if (Math.abs(_C.rock - state.rock) >= 4) P.push('rock ' + _k(Math.abs(_C.rock - state.rock)) + '° more toward the ' + (_C.rock > state.rock ? 'head' : 'feet'));
if (W.press && Math.abs((_C.press || 0) - (state.press || 0)) >= 3) P.push((_C.press || 0) > (state.press || 0) ? 'press in a little more' : 'ease the pressure');
if (!P.length) return 'You are already very close to the standard position. Press Check.';
return 'The standard position is about here — ' + P.join('; ') + '.';
}
 
function _ii(mm) { return mm < 90 ? 'small (below the normal 9–13 cm)' : mm > 130 ? 'large (above the normal 9–13 cm)' : 'in the normal 9–13 cm range'; }
function kidneyImage(frozen, side) {
var id = side === 'right' ? 'rk-long' : 'lk-long', v = Views.BY[id], pre = side === 'right' ? 'RK' : 'LK';
var out = { limit: Views.kidneyLength(frozen.raster, side), plane: null, poles: false, view: null };
var m = Views.planeMatch(v, frozen.pose); if (m) out.plane = m.plane;
var _m = Echo.areas(frozen.raster);
out.poles = (_m[pre + '_UP'] || 0) >= 0.3 * Views.want(v, pre + '_UP') && (_m[pre + '_LO'] || 0) >= 0.3 * Views.want(v, pre + '_LO');
var clear = Echo.raster(frozen.pose, frozen.depth, frozen.raster.px, { bins: 161, step: 1, noBlock: true });
out.clearLimit = Views.kidneyLength(clear, side);
var nv = Views.nearestPose(frozen.pose); out.view = nv.view ? nv.view.id : null;
return out;
}
function scoreKidney(side, design, measured, img) {
var err = (measured - design) / design, pass = Math.abs(err) <= TOL.kidney, L = [], _jM = side === 'right' ? 'right' : 'left';
function add(k, t) { L.push({ k: k, t: t }); }
add(pass ? 'ok' : 'bad', 'You measured ' + _k(measured) + ' mm. The ' + _jM + ' kidney in this case is ' + design + ' mm long — ' + (err >= 0 ? '+' : '−') + _k(Math.abs(err) * 100, 1) + ' % (pass within ±' + TOL.kidney * 100 + ' %).');
add('ok', 'That is ' + _ii(design) + '.');
if (img) {
if (!pass) {
if (img.limit < 0.92 * design) {
if (img.clearLimit >= 0.95 * design) add('warn', 'A pole is lost in rib shadow on this picture: the longest the kidney shows here is ' + _k(img.limit) + ' mm. Slide the probe to a clear rib space so both poles show before you measure.');
else add('warn', 'This plane does not run along the kidney\'s long axis — the longest the kidney shows here is ' + _k(img.limit) + ' mm. Rotate and fan until both poles are in the picture (the Acquire mode practises this view).');
} else if (err < 0) add('warn', 'The kidney on this picture is ' + _k(img.limit) + ' mm pole to pole — you have stopped short of the poles. Put the calipers on the outer edge of each pole (the capsule).');
else add('warn', 'The kidney on this picture is ' + _k(img.limit) + ' mm pole to pole — your calipers reach past its poles. Put them on the outer edge of each pole.');
} else if (!img.poles) add('warn', 'Right answer, but one pole was not clearly in this picture — check the long axis shows both poles before you trust a length.');
}
return { pass: pass, err: err, lines: L, design: design, measured: measured };
}
 
function lrCompare(r, l) {
var d = Math.abs(r - l);
return { diff: d, flag: d > TOL.lr, text: 'Right ' + _k(r) + ' mm, left ' + _k(l) + ' mm: a difference of ' + _k(d) + ' mm' + (d > TOL.lr ? ' — more than ' + TOL.lr + ' mm, which is flagged (a small kidney is a sign of chronic disease or renal artery disease; compare with the cortex and echogenicity).' : ' — within ' + TOL.lr + ' mm.') };
}
 
function shapeList() { var S = R.K.BLADDER.shapes; return ['cuboid', 'ellipsoid', 'prism', 'undefined'].filter(function (k) { return S[k]; }).map(function (k) { return { key: k, name: S[k].name, f: S[k].f }; }); }
function volumeBand(mL) {
return mL < 50 ? 'a small bladder' : mL < 150 ? 'below the first urge to void (about 150 mL)' : mL < 300 ? 'around the first urge (about 150 mL) up to fullness (about 300 mL)'
: mL < 400 ? 'full — past the usual 300 mL fullness' : mL <= 600 ? 'within the 400–600 mL capacity range' : 'above the usual 400–600 mL capacity — distended';
}
 
function scoreBladder(D, _bp, truth) {
var S = R.K.BLADDER.shapes, _bK = S[_bp] || S.ellipsoid, _bW = S[truth.shape], L = [];
function add(k, t) { L.push({ k: k, t: t }); }
var est = D.lat * D.ap * D.cc * _bK.f / 1000, err = (est - truth.mL) / truth.mL, pass = Math.abs(err) <= TOL.bladder;
add(pass ? 'ok' : 'bad', 'Your estimate: ' + _k(D.lat) + ' × ' + _k(D.ap) + ' × ' + _k(D.cc) + ' mm × ' + _bK.f + ' (' + _bK.name + ') = ' + _k(est) + ' mL. The counted volume in this case is ' + _k(truth.mL) + ' mL — ' + (err >= 0 ? '+' : '−') + _k(Math.abs(err) * 100, 1) + ' % (pass within ±' + TOL.bladder * 100 + ' %).');
var shapeOK = _bp === truth.shape, best = D.lat * D.ap * D.cc * _bW.f / 1000;
if (shapeOK) add('ok', 'You named the shape correctly: ' + _bW.name + ', factor ' + _bW.f + '.');
else add('warn', 'The bladder here is a ' + _bW.name + ' (factor ' + _bW.f + '), not a ' + _bK.name + ' (' + _bK.f + '). With the right factor your own diameters give ' + _k(best) + ' mL (' + (best >= truth.mL ? '+' : '−') + _k(Math.abs(best - truth.mL) / truth.mL * 100, 1) + ' %).');
 
var T = { lat: 2 * truth.ax[0], ap: 2 * truth.ax[1], cc: 2 * truth.ax[2] }, N = { lat: 'Width (transverse)', ap: 'Depth, front to back (transverse)', cc: 'Length, head to foot (sagittal)' };
['lat', 'ap', 'cc'].forEach(function (k) {
var e = (D[k] - T[k]) / T[k];
if (Math.abs(e) > 0.15) add('warn', N[k] + ': you measured ' + _k(D[k]) + ' mm, the bladder\'s true extent is ' + _k(T[k]) + ' mm (' + (e > 0 ? '+' : '−') + _k(Math.abs(e) * 100) + ' %). Measure inner wall to inner wall at the widest point' + (k === 'ap' ? '; the transverse plane is tilted down behind the pubis, so the depth reads a little off' : '') + '.' + (k === 'cc' && e < 0 ? ' A bladder hides partly behind the pubic bone: press the probe in and rock the beam down until both the dome and the neck are in the picture, then measure.' : ''));
});
if (truth.foley) add('ok', 'A Foley balloon sits in this bladder: about ' + R.K.FOLEY.mL + ' mL of the counted volume is the balloon\'s.');
add('ok', 'The counted volume is ' + volumeBand(truth.mL) + '. (Capacity 400–600 mL, first urge about 150 mL, fullness about 300 mL; the wall is 3–6 mm.)');
return { pass: pass, est: est, err: err, lines: L, shapeOK: shapeOK, best: best, truth: truth.mL };
}
function randomCase(_au) {
_au = _au || Math.random;
function pick(a) { return a[Math.floor(_au() * a.length)]; }
function between(a, b) { return Math.round(a + _au() * (b - a)); }
var rl = between(82, 128), _ah;
if (_au() < 0.34) { _ah = rl + (_au() < 0.5 ? -1 : 1) * between(17, 30); if (_ah < 80 || _ah > 130) _ah = rl + (rl > 105 ? -1 : 1) * between(17, 28); }
else _ah = rl + between(-9, 9);
_ah = Math.max(80, Math.min(130, _ah));
var _ft = function () { var r = _au(); return r < 0.7 ? 'none' : r < 0.85 ? 'mild' : 'moderate'; };
return {
right: { hydro: _ft(), length: rl, cortex: R.K.CORTEX.normal, echo: 'normal', extra: 'none' },
left: { hydro: _ft(), length: _ah, cortex: R.K.CORTEX.normal, echo: 'normal', extra: 'none' },
bladder: { volume: between(80, 520), shape: pick(['cuboid', 'ellipsoid', 'prism', 'undefined']), foley: _au() < 0.25 ? 'balloon' : 'none', contents: 'clear', wall: 'normal' },
sex: _au() < 0.5 ? 'f' : 'm', fluid: 0
};
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
Z$.Coach = { TOL: TOL, NAME: NAME, nameOf: nameOf, listOf: listOf, requirements: requirements, acquire: acquire, hintHow: hintHow, hintMove: hintMove,
kidneyImage: kidneyImage, scoreKidney: scoreKidney, lrCompare: lrCompare, shapeList: shapeList, scoreBladder: scoreBladder, volumeBand: volumeBand,
randomCase: randomCase, dist: dist, stars: stars };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
if (!_d.document) return;  
var Z$ = _d.Z$, V = Z$.V, B = Z$.Body, TTE = Z$.TTE, P = B.P, DEG = V.DEG;
var _iH = 'http://www.w3.org/2000/svg';
var WIN_LABEL = { ruq: 'Right flank', luq: 'Left flank', pelvis: 'Suprapubic' };
var WIN_SHORT = { ruq: 'RUQ', luq: 'LUQ', pelvis: 'Pelvis' };
var POS_LABEL = { supine: 'Supine', trend: 'Trendelenburg' };
function _e(tag, _bv, _gh) {
var e = document.createElementNS(_iH, tag);
for (var k in _bv) e.setAttribute(k, _bv[k]);
if (_gh) _gh.appendChild(e);
return e;
}
function pts(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + (-p[1]).toFixed(1); }).join(' '); }
function _ay(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
function _ae(x, a, b) { return x < a ? a : x > b ? b : x; }
function indicatorSay(i, short) {
var ax = [
{ k: Math.abs(i[2]), s: i[2] > 0 ? 'head' : 'feet' },
{ k: Math.abs(i[1]), s: i[1] > 0 ? 'anterior' : 'posterior' },
{ k: Math.abs(i[0]), s: i[0] > 0 ? (short ? 'pt. left' : "patient's left") : (short ? 'pt. right' : "patient's right") }
].sort(function (a, b) { return b.k - a.k; });
return ax[1].k > 0.45 ? ax[0].s + ' + ' + ax[1].s : ax[0].s;
}
 
function skin(w, u, v) { return B.surface(u, v, TTE.WINDOWS[w]); }
function uForPhi(w, phi, v) {
var W = TTE.WINDOWS[w], _j = W.u[0], hi = W.u[1];
function _d6(u) { var s = skin(w, u, v); return s ? s.phi : null; }
var pLo = _d6(_j), pHi = _d6(hi);
if (pLo == null || pHi == null) return null;
var _dJ = pHi > pLo;
if (_dJ ? phi <= pLo : phi >= pLo) return _j;
if (_dJ ? phi >= pHi : phi <= pHi) return hi;
for (var k = 0; k < 40; k++) {
var mid = (_j + hi) / 2, _d9 = _d6(mid);
if (_d9 == null) return null;
if (_dJ ? _d9 < phi : _d9 > phi) _j = mid; else hi = mid;
}
return (_j + hi) / 2;
}
var _hi = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function _gm(E, n) {
var ax = E.ax || _hi, r = E.r, c = E.c, out = [], k, i;
for (k = 0; k < (n || 40); k++) {
var a = 2 * Math.PI * k / (n || 40), _c = Math.cos(a), _i = Math.sin(a);
var w = [], h = 0;
for (i = 0; i < 3; i++) { w[i] = ax[i][0] * _c + ax[i][2] * _i; h += r[i] * r[i] * w[i] * w[i]; }
h = Math.sqrt(h) || 1e-9;
var px = c[0], _u = c[2];
for (i = 0; i < 3; i++) { var t = r[i] * r[i] * w[i] / h; px += ax[i][0] * t; _u += ax[i][2] * t; }
out.push([px, _u]);
}
return out;
}
function _jq(test, v, _gC) {
var b = B.by(v), cx = P.X0, cy = P.YC, seed = null, _ap, _aq;
if (_gC) { var _aR = _gC(v); if (_aR && test(_aR[0], _aR[1], v)) seed = _aR; }
for (_ap = -0.9; _ap <= 0.9 && !seed; _ap += 0.1) for (_aq = -0.9; _aq <= 0.9; _aq += 0.1) {
var x = cx + P.AX * _ap, y = cy + b * _aq;
if (test(x, y, v)) { seed = [x, y]; break; }
}
if (!seed) return null;
var out = [], n = 28;
for (var k = 0; k < n; k++) {
var a = 2 * Math.PI * k / n, _c = Math.cos(a), dy = Math.sin(a);
var _j = 0, hi = 4;
while (hi < 260 && test(seed[0] + _c * hi, seed[1] + dy * hi, v)) { _j = hi; hi *= 1.7; }
if (hi >= 260) hi = 260;
for (var s = 0; s < 14; s++) { var m = (_j + hi) / 2; if (test(seed[0] + _c * m, seed[1] + dy * m, v)) _j = m; else hi = m; }
out.push([seed[0] + _c * _j, seed[1] + dy * _j]);
}
return out;
}
function _er(names) {
var A = Z$.Anatomy, set = {};
names.forEach(function (n) { if (n != null && A.SIDX[n] != null) set[A.SIDX[n]] = 1; else if (typeof n === 'number') set[n] = 1; });
return set;
}
function _dp(set) { var R = Z$.Renal; return function (x, y, z) { return !!set[R.classify(x, y, z) & 255]; }; }
function _fL(side) {
var R = Z$.Renal, _a = R.kidney(side), _B = _a.sids, ids = [];
['K', 'C', 'SN', 'UP', 'LO', 'HIL', 'PYR', 'CAV', 'ERP', 'CYST', 'CYSTW', 'MASS', 'STONE'].forEach(function (k) { if (_B[k] != null) ids.push(_B[k]); });
var test = _dp(_er(ids));
return {
id: side === 'right' ? 'RKID' : 'LKID', name: side === 'right' ? 'R kidney' : 'L kidney', cls: 'kidney', dy: 30,
front: _gm({ c: _a.c, ax: [_a.eL, _a.eM, _a.eA], r: _a.r }, 40), anchor: _a.c, test: test,
seed: function (v) { var t = (v - _a.c[2]) / (_a.eL[2] || 1e-9); return [_a.c[0] + _a.eL[0] * t, _a.c[1] + _a.eL[1] * t]; }
};
}
function _ge() {
var _gb = Z$.Abdomen.organs(), R = Z$.Renal, b = R.bladder();
var _eM = _dp(_er(['BLADDER', 'BLADDER_W', 'BL_NECK', 'CLOT', 'FOLEY', 'FOLEY_W']));
var list = [
{ id: 'LIVER', name: 'liver', cls: 'liver ctx', ell: [P.liver, P.liverL, P.liverR2], test: function (x, y, z) { return B.insideLiver(x, y, z); } },
{ id: 'SPLEEN', name: 'spleen', cls: 'spleen ctx', dy: -26, ell: [_gb.SPL], test: function (x, y, z) { return B.inEll(_gb.SPL, x, y, z); } },
_fL('right'), _fL('left'),
{ id: 'BLADDER', name: 'bladder', cls: 'bladder', dy: b.balloon ? -24 : -4, anchor: b.c, test: _eM,
front: _ix(function (x, z) { return _eM(x, b.c[1], z); }, [b.c[0], b.c[2]], 32),
seed: function () { return [b.c[0], b.c[1]]; } }
];
if (b.balloon) {
var _ac = b.balloon, _hT = _dp(_er(['FOLEY', 'FOLEY_W']));
list.push({ id: 'FOLEY', name: '', cls: 'balloon', test: _hT,
front: circle(_ac.c[0], _ac.c[2], _ac.r, 24),
seed: function (v) { return Math.abs(v - _ac.c[2]) < _ac.r ? [_ac.c[0], _ac.c[1]] : null; } });
}
return list;
}
function circle(cx, _cg, r, n) { var out = []; for (var k = 0; k < n; k++) { var a = 2 * Math.PI * k / n; out.push([cx + r * Math.cos(a), _cg + r * Math.sin(a)]); } return out; }
 
function _ix(_ew, seed, n) {
if (!_ew(seed[0], seed[1])) return null;
var out = [];
for (var k = 0; k < n; k++) {
var a = 2 * Math.PI * k / n, _c = Math.cos(a), dy = Math.sin(a), _j = 0, hi = 4;
while (hi < 260 && _ew(seed[0] + _c * hi, seed[1] + dy * hi)) { _j = hi; hi *= 1.7; }
if (hi >= 260) hi = 260;
for (var s = 0; s < 14; s++) { var m = (_j + hi) / 2; if (_ew(seed[0] + _c * m, seed[1] + dy * m)) _j = m; else hi = m; }
out.push([seed[0] + _c * _j, seed[1] + dy * _j]);
}
return out;
}
function _eU() { return JSON.stringify(Z$.Renal.getCase()); }
 
function TorsoUI(host, app) {
this.app = app; this.host = host;
var X0 = P.X0, AX = P.AX;
var _g3 = -30, _jR = P.zPubis - 13;
var vb = [X0 - AX - 58, -_g3 - 16, 2 * AX + 116, (_g3 - _jR) + 32].map(function (n) { return Math.round(n); });
this.vb = vb;  
var svg = this.svg = _e('svg', { viewBox: vb.join(' '), class: 'torso-svg', role: 'img', 'aria-label': 'The torso from the front, with the three windows, the kidneys, the bladder and the probe' });
host.appendChild(svg);
var defs = _e('defs', {}, svg);
var m = _e('marker', { id: 'aimHead', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
_e('path', { d: 'M0 0 L10 5 L0 10 z', class: 'aim-head' }, m);
this.gBody = _e('g', { class: 'body' }, svg);
this.gOrgans = _e('g', { class: 'organs' }, svg);
this.gWins = _e('g', { class: 'windows' }, svg);
this.gProbe = _e('g', { class: 'probe' }, svg);
this.drawBody();
this.drawOrgans();
this.drawWindows();
this.drawProbe();
this.bindPointer();
}
TorsoUI.prototype.drawBody = function () {
var g = this.gBody, X0 = P.X0, AX = P.AX, k, side, d, z;
 
 
var outline = [[X0 - AX, -18], [X0 - AX, P.zPubis + 28], [X0 - AX * 0.72, P.zPubis], [X0 + AX * 0.72, P.zPubis], [X0 + AX, P.zPubis + 28], [X0 + AX, -18]];
_e('polygon', { points: pts(outline), class: 'skin' }, g);
 
var ribs = [];
for (k = 0; k < P.ribN; k++) for (side = -1; side <= 1; side += 2) {
var run = [];
for (d = P.sternHalf; d <= AX; d += 4) {
z = P.ribZ0 - k * P.ribPitch - P.ribSlope * d;
if (z < B.costalMargin(d) || z > -18) { if (run.length > 1) ribs.push(run); run = []; continue; }
run.push([X0 + side * d, z]);
}
if (run.length > 1) ribs.push(run);
}
ribs.forEach(function (run) { _e('polyline', { points: pts(run), class: 'rib-edge' }, g); });
ribs.forEach(function (run) { _e('polyline', { points: pts(run), class: 'bone rib' }, g); });
 
_e('rect', { x: X0 - P.sternHalf, y: 18, width: 2 * P.sternHalf, height: -18 - P.xiphoid, rx: 7, class: 'bone sternum' }, g);
_e('path', { d: 'M' + (X0 - 9) + ' ' + (-P.xiphoid) + ' L' + X0 + ' ' + (-P.xiphoid + 18) + ' L' + (X0 + 9) + ' ' + (-P.xiphoid) + ' z', class: 'bone sternum' }, g);
 
var cm = [];
for (d = 0; d <= AX; d += 6) cm.push([X0 - d, B.costalMargin(d)]);
_e('polyline', { points: pts(cm.slice().reverse().concat(cm.map(function (p) { return [2 * X0 - p[0], p[1]]; }).slice(1))), class: 'costal' }, g);
 
var _bS = P.pubis, _cA = P.ilium;
_e('rect', { x: X0 - 16, y: -_bS.z[1], width: 32, height: _bS.z[1] - _bS.z[0], rx: 5, class: 'bone sternum' }, g);
[-1, 1].forEach(function (s) {
 
 
var x0 = X0 + s * AX * Math.sin(_cA.deg[0] * DEG), x1 = X0 + s * AX;
_e('polyline', { points: pts([[x0, _cA.z[0]], [x1, _cA.z[1]]]), class: 'bone thin' }, g);
_e('polyline', { points: pts([[x0, _cA.z[0]], [X0 + s * 26, _bS.z[1] - 4]]), class: 'bone thin' }, g);
});
 
_e('line', { x1: X0, y1: -P.xiphoid + 18, x2: X0, y2: -(P.zPubis + 24), class: 'midline' }, g);
_e('circle', { cx: X0, cy: 200, r: 3.5, class: 'navel' }, g);
var _jB = _e('text', { x: X0 + 8, y: 203, class: 'tag' }, g); _jB.textContent = 'umbilicus';
var _br = _e('text', { x: X0 + 12, y: -P.xiphoid + 2, class: 'tag' }, g); _br.textContent = 'xiphoid';
var _eu = _e('text', { x: X0 + 22, y: -_bS.z[1] + 4, class: 'tag' }, g); _eu.textContent = 'pubis';
 
var rl = _e('text', { x: X0 - P.AX + 4, y: 12, class: 'tag side-tag' }, g); rl.textContent = "patient's right";
var _ah = _e('text', { x: X0 + P.AX - 4, y: 12, class: 'tag side-tag', 'text-anchor': 'end' }, g); _ah.textContent = "patient's left";
this.posTag = _e('text', { x: X0 - P.AX + 4, y: -P.zPubis + 24, class: 'tag' }, g);
this.posTag.textContent = '';
};
TorsoUI.prototype.drawOrgans = function () {
var g = this.gOrgans, _b0 = _eU();
if (this.organSig === _b0) return;
this.organSig = _b0;
while (g.firstChild) g.removeChild(g.firstChild);
_ge().forEach(function (_b) {
if (_b.front) { if (_b.front.length) _e('polygon', { points: pts(_b.front), class: 'organ ' + _b.cls }, g); }
else _b.ell.forEach(function (E) { if (E) _e('polygon', { points: pts(_gm(E, 40)), class: 'organ ' + _b.cls }, g); });
var c = _b.anchor || (_b.ell && _b.ell[0] && _b.ell[0].c);
if (c && _b.name) { var t = _e('text', { x: c[0], y: -c[2] + (_b.dy || 0), class: 'organ-lbl' + (/ctx/.test(_b.cls) ? ' ctx' : ''), 'text-anchor': 'middle' }, g); t.textContent = _b.name; }
});
};
TorsoUI.prototype.drawWindows = function () {
var self = this, g = this.gWins, X0 = P.X0, AX = P.AX;
this.winEls = {};
TTE.ORDER.forEach(function (w) {
var W = TTE.WINDOWS[w], r;
if (!W.side || W.side === 'front') {
r = _e('rect', { x: W.u[0] - 7, y: -W.v[1] - 7, width: W.u[1] - W.u[0] + 14, height: W.v[1] - W.v[0] + 14, rx: 9, class: 'win', 'data-win': w }, g);
var t = _e('text', { x: W.u[1] + 10, y: -W.v[0] + 18, class: 'win-lbl' }, g);
t.textContent = WIN_LABEL[w];
} else {
var s = W.side === 'right' ? -1 : 1, x = X0 + s * AX;
r = _e('rect', { x: x - (s < 0 ? 0 : 22), y: -W.v[1], width: 22, height: W.v[1] - W.v[0], rx: 7, class: 'win flank', 'data-win': w }, g);
var _br = _e('text', { x: x - s * 8, y: -W.v[1] - 8, class: 'win-lbl', 'text-anchor': s < 0 ? 'start' : 'end' }, g);
_br.textContent = WIN_LABEL[w];
}
r.setAttribute('tabindex', '0'); r.setAttribute('role', 'button');
r.setAttribute('aria-label', WIN_LABEL[w] + ' window: tap to put the probe there');
self.winEls[w] = r;
});
};
TorsoUI.prototype.drawProbe = function () {
var g = this.gProbe, R = TTE.PROBE.R, half = TTE.PROBE.fov / 2 * DEG, hl = R * Math.sin(half);
this.aim = _e('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'aim', 'marker-end': 'url(#aimHead)' }, g);
this.gRot = _e('g', {}, g);
this.ring = _e('circle', { cx: 0, cy: 0, r: hl + 9, class: 'ring' }, this.gRot);
this.gFoot = _e('g', {}, this.gRot);
 
 
_e('rect', { x: -hl - 4, y: -14, width: 2 * hl + 8, height: 28, rx: 8, fill: 'transparent', class: 'foot-grab' }, this.gFoot);
_e('rect', { x: -hl, y: -7.5, width: 2 * hl, height: 15, rx: 5, class: 'foot' }, this.gFoot);
_e('line', { x1: -hl + 6, y1: 0, x2: hl - 12, y2: 0, class: 'foot-line' }, this.gFoot);
this.indDot = _e('ellipse', { cx: hl - 6, cy: 0, rx: 2.8, ry: 2.8, class: 'indicator' }, this.gFoot);  
this.knob = _e('circle', { cx: hl + 9, cy: 0, r: 7, class: 'knob' }, this.gFoot);  
this.gFoot.setAttribute('tabindex', '0'); this.gFoot.setAttribute('role', 'img');
this.gFoot.setAttribute('aria-label', 'Probe footprint. Drag up and down to slide along the body; drag the knob to rotate.');
this.gOut = _e('g', { class: 'ind-out' }, this.gRot);
_e('circle', { cx: 0, cy: 0, r: 8.5, class: 'ind-ring' }, this.gOut);
this.outDot = _e('circle', { cx: 0, cy: 0, r: 3.4, class: 'ind-fill' }, this.gOut);
this.outX1 = _e('line', { x1: -5.6, y1: -5.6, x2: 5.6, y2: 5.6, class: 'ind-x' }, this.gOut);
this.outX2 = _e('line', { x1: -5.6, y1: 5.6, x2: 5.6, y2: -5.6, class: 'ind-x' }, this.gOut);
this.gOut.style.display = 'none';
this.indLbl = _e('text', { x: 0, y: 0, class: 'tag ind-lbl', 'text-anchor': 'middle' }, g);
this.indNote = _e('text', { x: 0, y: 0, class: 'tag ind-lbl ind-note', 'text-anchor': 'middle' }, g);
};
TorsoUI.prototype.place = function (t, cx, cy) {
var vb = this.vb, x0 = vb[0] + 8, x1 = vb[0] + vb[2] - 8, y1 = vb[1] + vb[3] - 4;
var w = 0;
try { w = t.getComputedTextLength(); } catch (e) { }
var half = w / 2;
t.setAttribute('x', _ae(cx, x0 + half, Math.max(x0 + half, x1 - half)).toFixed(1));
t.setAttribute('y', Math.min(cy, y1).toFixed(1));
};
TorsoUI.prototype.update = function (pose) {
var app = this.app, st = app.state, w = app.win, self = this, _c9 = TTE.WINDOWS[w];
if (!pose) pose = TTE.pose(w, st);
var pos = TTE.position();
this.drawOrgans();
Object.keys(this.winEls).forEach(function (k) { self.winEls[k].classList.toggle('active', k === w); });
var s = skin(w, st.u, st.v), x = s ? s.p[0] : st.u;
this.gRot.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + (-st.v).toFixed(1) + ')');
if (pose) {
var flank = !!(_c9.side && _c9.side !== 'front'), _eq = _c9.side === 'left' ? -1 : 1;
var px = flank ? _eq * pose.i[1] : pose.i[0], _u = pose.i[2], out = flank ? pose.i[0] : pose.i[1];
var _dM = Math.hypot(px, _u);
var ang = _dM >= 0.3 || this.lastAng == null ? Math.atan2(_u, px) / DEG : this.lastAng;  
this.lastAng = ang;
 
var sx = Math.max(0.3, Math.min(1, _dM / 0.7));
this.gFoot.setAttribute('transform', 'rotate(' + (-ang).toFixed(1) + ') scale(' + sx.toFixed(3) + ',1)');
this.indDot.setAttribute('rx', (2.8 / sx).toFixed(2));
var _co = !flank && Math.abs(out) > _dM;
this.gOut.style.display = _co ? '' : 'none';
this.indDot.style.opacity = _co ? 0 : 1;
if (_co) {
var toward = out > 0;  
this.outDot.style.display = toward ? '' : 'none';
this.outX1.style.display = this.outX2.style.display = toward ? 'none' : '';
this.gOut.setAttribute('aria-label', 'indicator pointing ' + (toward ? 'anteriorly, toward you' : 'posteriorly, away from you'));
}
this.indLbl.textContent = 'indicator → ' + indicatorSay(pose.i);
var _eA = document.getElementById('unrollNote');
if (_eA) { _eA.hidden = !flank; _eA.textContent = flank ? 'The flank is drawn unrolled: up is the head, and toward the middle of the body is the front — ' + (_c9.side === 'left' ? 'front is on the left of the drawing, back on the right.' : 'front is on the right of the drawing, back on the left.') : ''; }
this.indNote.textContent = _co ? (out > 0 ? '(toward you, out of this page)' : '(away from you, into this page)') : '';
this.place(this.indLbl, x, -st.v + 34);
this.place(this.indNote, x, -st.v + 47);
var k = 58, _bL = pose.n[0], _bM = pose.n[2];
this.aim.setAttribute('x1', x); this.aim.setAttribute('y1', -st.v);
this.aim.setAttribute('x2', x + _bL * k); this.aim.setAttribute('y2', -(st.v + _bM * k));
this.aim.style.opacity = Math.hypot(_bL, _bM) < 0.08 ? 0 : 1;
}
this.gProbe.classList.toggle('pressed', (st.press || 0) > 8);
this.posTag.textContent = pos === 'trend' ? 'head down (Trendelenburg)' : 'patient supine';
if (this.ringUI) this.ringUI.update(pose);
if (this.pad) this.pad.update();
if (this.gauge) this.gauge.update();
};
TorsoUI.prototype.mm = function (e) {
var pt = this.svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
var p = pt.matrixTransform(this.svg.getScreenCTM().inverse());
return { x: p.x, z: -p.y };
};
TorsoUI.prototype.bindPointer = function () {
var self = this, app = this.app, svg = this.svg, drag = null;
function anterior(w) { var W = TTE.WINDOWS[w]; return !W.side || W.side === 'front'; }
svg.addEventListener('pointerdown', function (e) {
if (app.locked) return;
var t = e.target, m = self.mm(e), st = app.state;
var _gk = app.pointerLocked && app.pointerLocked() && !app.locked;
if (t === self.knob || t === self.ring) {
if (_gk) return;
var s = skin(app.win, st.u, st.v), cx = s ? s.p[0] : st.u;
drag = { kind: 'rotate', rot0: st.rot, a0: Math.atan2(m.z - st.v, m.x - cx) / DEG, cx: cx };
} else if (self.gFoot.contains(t)) {
if (_gk) return;
drag = { kind: 'slide', dv: st.v - m.z, du: anterior(app.win) ? st.u - m.x : 0 };
} else if (t.classList && t.classList.contains('win')) {
drag = { kind: 'place', win: t.getAttribute('data-win'), moved: false, x0: e.clientX, y0: e.clientY };
} else return;
svg.setPointerCapture(e.pointerId); e.preventDefault();
app.beginInteraction();
});
svg.addEventListener('pointermove', function (e) {
if (!drag) return;
var m = self.mm(e), st = app.state;
if (drag.kind === 'slide') {
app.set(anterior(app.win) ? { u: m.x + drag.du, v: m.z + drag.dv } : { v: m.z + drag.dv });
} else if (drag.kind === 'rotate') {
var a = Math.atan2(m.z - st.v, m.x - drag.cx) / DEG, _ci = _ay(a - drag.a0);
drag.rot0 = _ay(drag.rot0 + _ci); drag.a0 = a;
app.set({ rot: drag.rot0 });
} else if (drag.kind === 'place') {
if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) drag.moved = true;
if (drag.moved && drag.win === app.win) app.set(anterior(app.win) ? { u: m.x, v: m.z } : { v: m.z });
}
});
function end(e) {
if (!drag) return;
if (drag.kind === 'place') {
var m = self.mm(e);
if (drag.win !== app.win) app.setWindow(drag.win, anterior(drag.win) ? { u: m.x, v: m.z } : { v: m.z });
else if (!drag.moved) app.set(anterior(app.win) ? { u: m.x, v: m.z } : { v: m.z });
}
drag = null; app.endInteraction();
}
svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
Object.keys(this.winEls).forEach(function (w) {
self.winEls[w].addEventListener('keydown', function (e) {
if (e.key === 'Enter' || e.key === ' ') { app.setWindow(w); e.preventDefault(); }
});
});
};
function RingUI(host, app) {
this.app = app; this.host = host;
var svg = this.svg = _e('svg', { viewBox: "-215 -165 430 330", class: "ring-svg", role: 'img', 'aria-label': 'Cross-section of the body at the probe, seen from above' });
host.appendChild(svg);
this.gBody = _e('g', { class: 'body' }, svg);
this.outline = _e('ellipse', { cx: 0, cy: 0, rx: P.AX, ry: P.BY, class: 'skin' }, this.gBody);
this.spine = _e('circle', { cx: 0, cy: 0, r: 20, class: 'bone' }, this.gBody);
var fr = _e('text', { x: 0, y: -P.BY - 14, class: 'tag', 'text-anchor': 'middle' }, this.gBody); fr.textContent = 'front';
var _hk = _e('text', { x: 0, y: P.BY + 26, class: 'tag', 'text-anchor': 'middle' }, this.gBody); _hk.textContent = 'back';
var _je = _e('text', { x: -P.AX - 36, y: 4, class: 'tag side-tag', 'text-anchor': 'middle' }, this.gBody); _je.textContent = 'right';
var lt = _e('text', { x: P.AX + 36, y: 4, class: 'tag side-tag', 'text-anchor': 'middle' }, this.gBody); lt.textContent = 'left';
var _b2 = _e('text', { x: 0, y: 0, class: 'tag', 'text-anchor': 'middle' }, this.gBody); _b2.textContent = 'spine'; this.spineLbl = _b2;
this.gOrgans = _e('g', { class: 'organs' }, svg);
this.gWins = _e('g', { class: 'windows' }, svg);
this.arcs = {};
var self = this;
TTE.ORDER.forEach(function (w) { self.arcs[w] = _e('path', { d: '', class: 'ring-win', 'data-win': w }, self.gWins); });
this.gProbe = _e('g', { class: 'probe' }, svg);
this.beam = _e('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'aim' }, this.gProbe);
this.ind = _e('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'ind-arm', 'marker-end': 'url(#indHead)' }, this.gProbe);
var defs = _e('defs', {}, svg);
var m = _e('marker', { id: 'indHead', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 4.5, markerHeight: 4.5, orient: 'auto-start-reverse' }, defs);
_e('path', { d: 'M0 0 L10 5 L0 10 z', class: 'ind-head' }, m);
this.dot = _e('circle', { cx: 0, cy: 0, r: 9, class: 'ring-dot' }, this.gProbe);
this.indLbl = _e('text', { x: 0, y: 0, class: 'tag ind-lbl', 'text-anchor': 'middle' }, this.gProbe);
this.bindPointer();
}
RingUI.prototype.pt = function (x, y) { return [x - P.X0, -(y - P.YC)]; };
RingUI.prototype.arcPath = function (w, v) {
var W = TTE.WINDOWS[w], n = 26, d = [], self = this;
if (v > W.v[1] || v < W.v[0]) return '';
for (var k = 0; k <= n; k++) {
var u = W.u[0] + (W.u[1] - W.u[0]) * k / n, s = skin(w, u, v);
if (!s) continue;
var p = self.pt(s.p[0], s.p[1]);
d.push((d.length ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1));
}
return d.join(' ');
};
RingUI.prototype.drawSliceOrgans = function (v) {
var _b0 = Math.round(v / 3) + '|' + _eU();
if (this.sliceSig === _b0) return;
this.sliceSig = _b0;
var g = this.gOrgans, self = this;
while (g.firstChild) g.removeChild(g.firstChild);
_ge().forEach(function (_b) {
var _bU = _jq(_b.test, v, _b.seed);
if (!_bU) return;
var d = _bU.map(function (q) { var p = self.pt(q[0], q[1]); return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
_e('polygon', { points: d, class: 'organ ' + _b.cls }, g);
var cx = 0, cy = 0;
_bU.forEach(function (q) { cx += q[0]; cy += q[1]; });
var _y = self.pt(cx / _bU.length, cy / _bU.length);
if (!_b.name) return;
var t = _e('text', { x: _y[0].toFixed(1), y: (_y[1] + 5).toFixed(1), class: 'organ-lbl' + (/ctx/.test(_b.cls) ? ' ctx' : ''), 'text-anchor': 'middle' }, g);
t.textContent = _b.name;
});
};
RingUI.prototype.update = function (pose) {
var app = this.app, st = app.state, w = app.win, self = this;
var v = st.v, _aR = skin(w, st.u, v);
 
var ry = B.by(v);
this.outline.setAttribute('ry', ry.toFixed(1));
 
var _L = v < P.sacrumTop ? B.sacrumFront(v) : B.spineFront(v);
var _gB = -(_L - 20 - P.YC);
this.spine.setAttribute('cy', _gB.toFixed(1));
this.spineLbl.setAttribute('y', (_gB + 38).toFixed(1));
this.drawSliceOrgans(v);
TTE.ORDER.forEach(function (k) { self.arcs[k].setAttribute('d', self.arcPath(k, v)); self.arcs[k].classList.toggle('active', k === w); });
if (_aR) {
var p = this.pt(_aR.p[0], _aR.p[1]);
this.dot.setAttribute('cx', p[0].toFixed(1)); this.dot.setAttribute('cy', p[1].toFixed(1));
if (pose) {
var L = 70;
this.beam.setAttribute('x1', p[0]); this.beam.setAttribute('y1', p[1]);
this.beam.setAttribute('x2', (p[0] + pose.n[0] * L).toFixed(1));
this.beam.setAttribute('y2', (p[1] - pose.n[1] * L).toFixed(1));
var _dN = pose.i[0], _dO = pose.i[1], _fC = Math.hypot(_dN, _dO);
var A = 52 * _fC;
this.ind.setAttribute('x1', p[0]); this.ind.setAttribute('y1', p[1]);
this.ind.setAttribute('x2', (p[0] + _dN * A).toFixed(1));
this.ind.setAttribute('y2', (p[1] - _dO * A).toFixed(1));
this.ind.style.opacity = _fC < 0.12 ? 0 : 1;
var say = 'indicator → ' + indicatorSay(pose.i);
this.indLbl.textContent = say;
var _iv = p[0] + _dN * (A + 30), _iw = p[1] - _dO * (A + 30) + 5, _cE = 0;
try { _cE = this.indLbl.getComputedTextLength(); } catch (e) { }
this.indLbl.setAttribute('text-anchor', 'middle');
this.indLbl.setAttribute('x', _ae(_iv, -207 + _cE / 2, Math.max(-207 + _cE / 2, 207 - _cE / 2)).toFixed(1));
this.indLbl.setAttribute('y', _ae(_iw, -150, 155).toFixed(1));
this.say = say;
}
}
this.svg.setAttribute('aria-label', 'Cross-section at the probe: ' + WIN_LABEL[w] + ', ' +
Math.round(st.u) + ' mm ' + (st.u >= 0 ? 'toward the front' : 'toward the back') + ' of the window centre line');
};
RingUI.prototype.bindPointer = function () {
var self = this, app = this.app, svg = this.svg, drag = false;
function from(e) {
var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
var q = pt.matrixTransform(svg.getScreenCTM().inverse());
var _c = q.x, dy = -q.y;  
var phi = Math.atan2(_c / P.AX, dy / B.by(app.state.v));
var W = TTE.WINDOWS[app.win];
if (!W.side || W.side === 'front') {
app.set({ u: _ae(P.X0 + P.AX * Math.sin(phi), W.u[0], W.u[1]) });
} else {
var u = uForPhi(app.win, phi, app.state.v);
if (u != null) app.set({ u: u });
}
}
svg.addEventListener('pointerdown', function (e) {
if (app.locked) return;
var t = e.target;
if (t.classList && t.classList.contains('ring-win')) {
var w = t.getAttribute('data-win');
if (w !== app.win) { app.setWindow(w); return; }
}
if (app.pointerLocked && app.pointerLocked()) return;  
drag = true; svg.setPointerCapture(e.pointerId); app.beginInteraction(); from(e); e.preventDefault();
});
svg.addEventListener('pointermove', function (e) { if (drag) from(e); });
function end() { if (drag) { drag = false; app.endInteraction(); } }
svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
};
 
function TiltPad(host, app) {
this.app = app;
var svg = this.svg = _e('svg', { viewBox: '0 0 100 100', class: 'pad-svg', role: 'slider', 'aria-label': 'Tilt pad: left-right rocks the beam toward the feet or the head, up-down fans the plane', tabindex: '0' });
host.appendChild(svg);
_e('rect', { x: 4, y: 4, width: 92, height: 92, rx: 10, class: 'pad-bg' }, svg);
_e('line', { x1: 50, y1: 8, x2: 50, y2: 92, class: 'pad-axis' }, svg);
_e('line', { x1: 8, y1: 50, x2: 92, y2: 50, class: 'pad-axis' }, svg);
[20, 35, 65, 80].forEach(function (p) {
_e('line', { x1: p, y1: 47, x2: p, y2: 53, class: 'pad-tick' }, svg);
_e('line', { x1: 47, y1: p, x2: 53, y2: p, class: 'pad-tick' }, svg);
});
var _c4 = _e('text', { x: 50, y: 15, class: 'pad-lbl', 'text-anchor': 'middle' }, svg); _c4.textContent = 'fan';
var tr = _e('text', { x: 90, y: 46, class: 'pad-lbl', 'text-anchor': 'end' }, svg); tr.textContent = 'rock ▶';
var tl = _e('text', { x: 10, y: 46, class: 'pad-lbl' }, svg); tl.textContent = '◀ rock';
this.dot = _e('circle', { cx: 50, cy: 50, r: 7, class: 'pad-dot' }, svg);
var drag = false;
function from(e) {
var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var p = pt.matrixTransform(svg.getScreenCTM().inverse());
var lim = TTE.WINDOWS[app.win].lim;
app.set({ rock: _ae((p.x - 50) / 42, -1, 1) * lim.rock, fan: _ae((50 - p.y) / 42, -1, 1) * lim.fan });
}
svg.addEventListener('pointerdown', function (e) { if (app.pointerLocked ? app.pointerLocked() : app.locked) return; drag = true; svg.setPointerCapture(e.pointerId); app.beginInteraction(); from(e); e.preventDefault(); });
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
 
function PressGauge(host, app) {
this.app = app; this.host = host;
var svg = this.svg = _e('svg', { viewBox: '0 0 36 100', class: 'gauge-svg', role: 'slider', 'aria-label': 'Press: how hard the probe is pushed in above the pubis', tabindex: '0' });
host.appendChild(svg);
_e('rect', { x: 12, y: 6, width: 12, height: 84, rx: 6, class: 'gauge-bg' }, svg);
this.fill = _e('rect', { x: 12, y: 90, width: 12, height: 0, rx: 6, class: 'gauge-fill' }, svg);
this.handle = _e('rect', { x: 6, y: 84, width: 24, height: 10, rx: 4, class: 'gauge-handle' }, svg);
var drag = false;
function from(e) {
var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var p = pt.matrixTransform(svg.getScreenCTM().inverse());
var W = TTE.WINDOWS[app.win]; if (!W.press) return;
app.set({ press: W.press[0] + _ae((90 - p.y) / 84, 0, 1) * (W.press[1] - W.press[0]) });
}
svg.addEventListener('pointerdown', function (e) { if (app.pointerLocked ? app.pointerLocked() : app.locked) return; drag = true; svg.setPointerCapture(e.pointerId); app.beginInteraction(); from(e); e.preventDefault(); });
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
function keys(app) {
document.addEventListener('keydown', function (e) {
var t = e.target, tag = t && t.tagName;
if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'BUTTON' && e.key === ' ') || (t && t.isContentEditable)) return;
if (e.metaKey || e.ctrlKey || e.altKey) return;
var f = e.shiftKey ? 0.5 : 2, k = e.key, _fn = true;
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
case '1': app.setWindow('ruq'); break;
case '2': app.setWindow('luq'); break;
case '3': app.setWindow('pelvis'); break;
case 'p': case 'P': if (app.togglePosition) app.togglePosition(); break;
case 'r': case 'R': app.resetProbe(); break;
case 'l': case 'L': if (app.toggleLabels) app.toggleLabels(); break;
case 'f': case 'F': if (app.keyFreeze) app.keyFreeze(); break;
case '[': case '-': if (app.nudgeDepth) app.nudgeDepth(-10); break;
case ']': case '=': if (app.nudgeDepth) app.nudgeDepth(10); break;
case ' ': if (app.keyFreeze) app.keyFreeze(); break;
default: _fn = false;
}
if (_fn) e.preventDefault();
});
}
Z$.TorsoUI = { TorsoUI: TorsoUI, RingUI: RingUI, TiltPad: TiltPad, PressGauge: PressGauge, keys: keys,
WIN_LABEL: WIN_LABEL, WIN_SHORT: WIN_SHORT, POS_LABEL: POS_LABEL, uForPhi: uForPhi,
indicatorSay: indicatorSay };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$;
var _fI = 'renalsim.profiles.v1', _e2 = 'renalsim.current.v1', GUEST = 'guest';
var _hL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
var _ar = null;  
function _dm() { return { created: new Date().toISOString(), acquire: {}, measure: { n: 0, passed: 0, best: null, last: null }, identify: {}, explored: {}, rounds: [] }; }
function _bV() {
try { var s = localStorage.getItem(_fI); return s ? JSON.parse(s) : {}; } catch (e) { return _ar || (_ar = {}); }
}
function _da(all) {
try { localStorage.setItem(_fI, JSON.stringify(all)); } catch (e) { _ar = all; }
}
function current() { try { return localStorage.getItem(_e2) || GUEST; } catch (e) { return GUEST; } }
function _eo(id) { try { localStorage.setItem(_e2, id); } catch (e) {   } }
var P = {
GUEST: GUEST,
valid: function (email) { return _hL.test(String(email || '').trim()); },
id: function () { return current(); },
isGuest: function () { return current() === GUEST; },
list: function () { return Object.keys(_bV()).filter(function (k) { return k !== GUEST; }).sort(); },
data: function () {
var all = _bV(), id = current();
if (!all[id]) { all[id] = _dm(); _da(all); }
if (!all[id].measure) all[id].measure = { n: 0, passed: 0, best: null, last: null };
return all[id];
},
update: function (_G) {
var all = _bV(), id = current();
if (!all[id]) all[id] = _dm();
_G(all[id]);
_da(all);
return all[id];
},
signIn: function (email) {
var id = String(email).trim().toLowerCase(), all = _bV();
if (!all[id]) {
all[id] = _dm();
 
if (all[GUEST] && current() === GUEST) { var g = all[GUEST]; all[id] = g; all[id].created = new Date().toISOString(); delete all[GUEST]; }
}
_da(all); _eo(id);
},
signOut: function () { _eo(GUEST); },
exportJSON: function () {
return JSON.stringify({ app: 'Renal-GU POCUS Simulator', exported: new Date().toISOString(), profile: current(), data: P.data() }, null, 2);
},
erase: function () {
var all = _bV(), id = current();
delete all[id]; _da(all); _eo(GUEST);
},
 
summary: function (views) {
var d = P.data(), stars = 0, passed = 0, idN = 0, idOK = 0;
views.forEach(function (v) {
var a = d.acquire[v.id]; if (a && a.best) { stars += a.best; passed++; }
var i = d.identify[v.id]; if (i) { idN += i.seen; idOK += i.correct; }
});
return { stars: stars, passed: passed, idN: idN, idOK: idOK };
}
};
Z$.Profile = P;
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$, FORM = 'view-feedback';
function isLocal() { return _d.location && _d.location.protocol === 'file:'; }
function _hM(p) {
var u = new URLSearchParams();
u.set('form-name', FORM);
u.set('viewId', p.viewId || '');
u.set('viewName', p.viewName || '');
u.set('mode', p.mode || '');
u.set('probeState', p.probeState || '');
u.set('result', p.result || '');
u.set('profile', p.profile || '');
u.set('comment', p.comment || '');
u.set('bot-field', '');
return u.toString();
}
function asText(p) {
return ['Renal-GU POCUS Simulator — view feedback', 'View:   ' + p.viewName + ' [' + p.viewId + ']', 'Mode:   ' + p.mode,
'Probe:  ' + p.probeState, p.result ? 'Result: ' + p.result : '', 'When:   ' + new Date().toISOString(), '', p.comment].filter(Boolean).join('\n');
}
function copy(text) {
if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
return new Promise(function (_g, _i7) {
try { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); _g(); } catch (e) { _i7(e); }
});
}
function submit(p) {
if (isLocal()) return Promise.reject({ reason: 'local', message: 'Sending needs the published site — this copy is running from a file on your computer.' });
return fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: _hM(p) })
.then(function (r) { if (!r.ok) throw 0; return true; })
.catch(function () { throw { reason: 'unavailable', message: 'Could not send right now.' }; });
}
Z$.Feedback = { submit: submit, asText: asText, copy: copy, isLocal: isLocal, FORM: FORM };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$ || (_d.Z$ = {});
var _ch = Math.PI / 180, _eg = 180 / Math.PI;
 
function quatFromEuler(alpha, beta, gamma) {
var a = (alpha || 0) * _ch / 2, b = (beta || 0) * _ch / 2, g = (gamma || 0) * _ch / 2;
var _aF = Math.cos(a), _aS = Math.sin(a), cb = Math.cos(b), _E = Math.sin(b), _ce = Math.cos(g), _cU = Math.sin(g);
return [  
_E * _aF * _ce - cb * _aS * _cU,
cb * _aF * _cU + _E * _aS * _ce,
cb * _aS * _ce + _E * _aF * _cU,
cb * _aF * _ce - _E * _aS * _cU
];
}
 
function adjustForScreen(q, _em) {
var h = -(_em || 0) * _ch / 2, c = Math.cos(h), s = Math.sin(h);
return [  
q[0] * c + q[1] * s,
q[1] * c - q[0] * s,
q[2] * c + q[3] * s,
q[3] * c - q[2] * s
];
}
function matFromQuat(q) {
var x = q[0], y = q[1], z = q[2], w = q[3];
return [
1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)
];
}
function matT(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
function matMul(a, b) {
var _b = new Array(9);
for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++)
_b[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
return _b;
}
function _hy(x) { return x < -1 ? -1 : x > 1 ? 1 : x; }
 
function decompose(M) {
 
var n = [-M[1], -M[4], -M[7]], i = [M[0], M[3], M[6]];
 
var _bl = [n[0], n[2], -n[1]], _Y = [i[0], i[2], -i[1]];
var _dz = [_bl[1] * _Y[2] - _bl[2] * _Y[1], _bl[2] * _Y[0] - _bl[0] * _Y[2], _bl[0] * _Y[1] - _bl[1] * _Y[0]];
var fan = Math.asin(_hy(_dz[2]));
var rot = Math.atan2(-_dz[0], _dz[1]);
var _bd = Math.cos(rot), sr = Math.sin(rot), _L = Math.sin(fan), _hw = Math.cos(fan);
var _bh = [_bd, sr, 0], n2 = [sr * _L, -_bd * _L, _hw];
var rock = Math.atan2(-(_Y[0] * n2[0] + _Y[1] * n2[1] + _Y[2] * n2[2]),
_Y[0] * _bh[0] + _Y[1] * _bh[1] + _Y[2] * _bh[2]);
return { rot: rot * _eg, fan: fan * _eg, rock: rock * _eg };
}
function Tracker() {
this.q = null; this.M0T = null;
}
Tracker.prototype.feed = function (alpha, beta, gamma, _em) {
if (alpha == null && beta == null && gamma == null) return;
this.q = adjustForScreen(quatFromEuler(alpha, beta, gamma), _em);
if (!this.M0T) this.zero();  
};
Tracker.prototype.zero = function () {
if (this.q) this.M0T = matT(matFromQuat(this.q));
};
Tracker.prototype.read = function () {
if (!this.q || !this.M0T) return null;
return decompose(matMul(this.M0T, matFromQuat(this.q)));
};
Z$.Motion = { quatFromEuler: quatFromEuler, adjustForScreen: adjustForScreen, matFromQuat: matFromQuat,
matT: matT, matMul: matMul, decompose: decompose, Tracker: Tracker };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$ || (_d.Z$ = {});
var _hq = [
'wss://broker.emqx.io:8084/mqtt',
'wss://broker.hivemq.com:8884/mqtt',
'wss://test.mosquitto.org:8081/mqtt'
];
var _de = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';  
function makeCode(n) {
var s = '', i, A = _de.length;
if (_d.crypto && _d.crypto.getRandomValues) {
var b = new Uint8Array(n); _d.crypto.getRandomValues(b);
for (i = 0; i < n; i++) s += _de[b[i] % A];
} else for (i = 0; i < n; i++) s += _de[Math.floor(Math.random() * A)];
return s;
}
 
function _gU(s) {
var out = [], i, c;
for (i = 0; i < s.length; i++) {
c = s.charCodeAt(i);
if (c < 128) out.push(c);
else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
else out.push(224 | c >> 12, 128 | (c >> 6) & 63, 128 | c & 63);
}
return out;
}
function _c1(s) { var b = _gU(s); return [b.length >> 8, b.length & 255].concat(b); }
function _i8(n) { var out = []; do { var d = n % 128; n = Math.floor(n / 128); out.push(n ? d | 128 : d); } while (n); return out; }
function _bQ(type, body) { return new Uint8Array([type].concat(_i8(body.length)).concat(body)); }
function _cF(url, _iL, _cJ, _iK) {
var self = this;
this.ok = false; this.closed = false; this.pid = 1;
var ws;
try { ws = new WebSocket(url, 'mqtt'); } catch (e) { setTimeout(_cJ, 0); return; }
this.ws = ws;
ws.binaryType = 'arraybuffer';
var _X = new Uint8Array(0);
var _e0 = setTimeout(function () { self.close(); _cJ(); }, 6000);
ws.onopen = function () {
var body = _c1('MQTT').concat([4, 2, 0, 60]).concat(_c1('pcs-' + makeCode(8).toLowerCase()));
ws.send(_bQ(0x10, body));
};
ws.onclose = ws.onerror = function () { if (self.closed) return; self.closed = true; clearTimeout(_e0); clearInterval(self.ping); _cJ(); };
ws.onmessage = function (_x) {
var _dZ = new Uint8Array(_X.length + _x.data.byteLength);
_dZ.set(_X); _dZ.set(new Uint8Array(_x.data), _X.length); _X = _dZ;
for (; ;) {  
if (_X.length < 2) return;
var _f5 = 1, len = 0, pos = 1, d;
do {
if (pos >= _X.length) return;
d = _X[pos++]; len += (d & 127) * _f5; _f5 *= 128;
} while (d & 128);
if (_X.length < pos + len) return;
var type = _X[0] >> 4, body = _X.subarray(pos, pos + len);
_X = _X.slice(pos + len);
if (type === 2) {  
clearTimeout(_e0);
if (body[1] === 0) { self.ok = true; self.ping = setInterval(function () { try { ws.send(_bQ(0xC0, [])); } catch (e) { } }, 25000); _iL(); }
else { self.close(); _cJ(); }
} else if (type === 3) {  
var tl = body[0] << 8 | body[1], _a7 = '', i;
for (i = 0; i < tl; i++) _a7 += String.fromCharCode(body[2 + i]);
var _gi = body.subarray(2 + tl), _ax = '';
try { _ax = decodeURIComponent(escape(String.fromCharCode.apply(null, _gi))); } catch (e) { _ax = String.fromCharCode.apply(null, _gi); }
_iK(_a7, _ax);
}
}
};
}
_cF.prototype.sub = function (_a7) {
var body = [this.pid >> 8, this.pid & 255].concat(_c1(_a7)).concat([0]); this.pid++;
try { this.ws.send(_bQ(0x82, body)); } catch (e) { }
};
_cF.prototype.pub = function (_a7, text) {
var body = _c1(_a7).concat(_gU(text));
try { this.ws.send(_bQ(0x30, body)); } catch (e) { }
};
_cF.prototype.close = function () {
this.closed = true; clearInterval(this.ping);
try { this.ws.send(_bQ(0xE0, [])); } catch (e) { }
try { this.ws.close(); } catch (e) { }
};
 
var _gy = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
function _U(role, code, _at) {
var self = this;
_at = _at || {};
this.code = code;
this.state = 'connecting';
this.onstatus = null; this.onmessage = null;
this._mine = role === 'host' ? '/c2h' : '/h2c';  
this._theirs = role === 'host' ? '/h2c' : '/c2h';
this._base = 'renal1/' + code;  
this._role = role;
this._peerSeen = 0; this._dc = null; this._pc = null; this._mq = null;
this._closed = false;
var brokers = (_at.brokers || _hq).slice(), _s = 0;
function _gQ() {
if (self._closed) return;
if (_s >= brokers.length) { self._set('failed', 'No pairing server reachable — check the internet connection.'); return; }
var url = brokers[_s++];
var _dV = new _cF(url,
function () {  
self._mq = _dV;
_dV.sub(self._base + self._mine);
self._set(role === 'host' ? 'waiting' : 'searching');
if (role === 'join') self._hello();
},
function () {  
if (self._closed) return;
if (self._mq === _dV) { self._mq = null; if (self.state !== 'direct') self._set('connecting'); }
_gQ();
},
function (_a7, _ax) { self._recv(_ax); });
}
_gQ();
this._hb = setInterval(function () {
if (self._closed) return;
self._raw({ t: 'hb' });
if (self._peerSeen && Date.now() - self._peerSeen > 15000 && (self.state === 'relay' || self.state === 'direct')) {
self._peerSeen = 0;
self._teardownRtc();
self._set(role === 'host' ? 'waiting' : 'searching', 'Connection to the other device lost.');
if (role === 'join') self._hello();
}
}, 5000);
}
_U.prototype._set = function (s, d) { this.state = s; if (this.onstatus) try { this.onstatus(s, d); } catch (e) { } };
_U.prototype._hello = function () {
var self = this;
self._raw({ t: 'hello' });
clearInterval(self._helloT);
self._helloT = setInterval(function () {
if (self._closed || self.state === 'relay' || self.state === 'direct') { clearInterval(self._helloT); return; }
self._raw({ t: 'hello' });
}, 2000);
};
_U.prototype._raw = function (_cI) {  
if (this._mq && this._mq.ok) this._mq.pub(this._base + this._theirs, JSON.stringify(_cI));
};
_U.prototype.send = function (_cI) {  
if (this._dc && this._dc.readyState === 'open') { try { this._dc.send(JSON.stringify(_cI)); return; } catch (e) { } }
this._raw(_cI);
};
_U.prototype._alive = function () {
var first = !this._peerSeen;
this._peerSeen = Date.now();
if (first || (this.state !== 'relay' && this.state !== 'direct')) {
this._set('relay');
if (this._role === 'host' && !this._pc) this._offer();
}
};
_U.prototype._recv = function (_ax) {
var m; try { m = JSON.parse(_ax); } catch (e) { return; }
if (!m || !m.t) return;
var self = this;
this._alive();
if (m.t === 'hb' || m.t === 'hi') return;
if (m.t === 'hello' && this._role === 'host') { this._raw({ t: 'hi' }); this._teardownRtc(); this._offer(); return; }
if (m.t === 'offer' && this._role === 'join') { this._answer(m.sdp); return; }
if (m.t === 'answer' && this._role === 'host' && this._pc) {
this._pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(function () { });
return;
}
if (this.onmessage) try { this.onmessage(m); } catch (e) { }
};
function _fi(_y) {  
return new Promise(function (_g) {
if (_y.iceGatheringState === 'complete') return _g();
var t = setTimeout(_g, 2500);
_y.addEventListener('icegatheringstatechange', function () {
if (_y.iceGatheringState === 'complete') { clearTimeout(t); _g(); }
});
});
}
_U.prototype._wireDc = function (_be) {
var self = this;
this._dc = _be;
_be.onopen = function () { self._set('direct'); };
_be.onmessage = function (_x) { self._recv(_x.data); };
_be.onclose = _be.onerror = function () {
if (self._closed) return;
if (self._dc === _be) { self._dc = null; if (self.state === 'direct') self._set(self._peerSeen ? 'relay' : (self._role === 'host' ? 'waiting' : 'searching')); }
};
};
_U.prototype._offer = function () {
var self = this;
if (!_d.RTCPeerConnection) return;  
try {
var _y = this._pc = new RTCPeerConnection(_gy);
this._wireDc(_y.createDataChannel('probe'));
_y.createOffer().then(function (_b) { return _y.setLocalDescription(_b); })
.then(function () { return _fi(_y); })
.then(function () { self._raw({ t: 'offer', sdp: _y.localDescription.sdp }); })
.catch(function () { });
} catch (e) { this._pc = null; }
};
_U.prototype._answer = function (sdp) {
var self = this;
if (!_d.RTCPeerConnection) return;
this._teardownRtc();
try {
var _y = this._pc = new RTCPeerConnection(_gy);
_y.ondatachannel = function (_x) { self._wireDc(_x.channel); };
_y.setRemoteDescription({ type: 'offer', sdp: sdp })
.then(function () { return _y.createAnswer(); })
.then(function (a) { return _y.setLocalDescription(a); })
.then(function () { return _fi(_y); })
.then(function () { self._raw({ t: 'answer', sdp: _y.localDescription.sdp }); })
.catch(function () { });
} catch (e) { this._pc = null; }
};
_U.prototype._teardownRtc = function () {
if (this._dc) { try { this._dc.close(); } catch (e) { } this._dc = null; }
if (this._pc) { try { this._pc.close(); } catch (e) { } this._pc = null; }
};
_U.prototype.close = function () {
this._closed = true;
clearInterval(this._hb); clearInterval(this._helloT);
this._teardownRtc();
if (this._mq) this._mq.close();
this._set('closed');
};
Z$.Link = {
host: function (_at) { return new _U('host', (_at && _at.code) || makeCode(5), _at); },
join: function (code, _at) { return new _U('join', String(code || '').toUpperCase().replace(/[^A-Z2-9]/g, ''), _at); },
makeCode: makeCode
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
var Z$ = _d.Z$ || (_d.Z$ = {});
 
var _b3 = [null,
[26, 7, 1, 19, 0, 0], [44, 10, 1, 34, 0, 0], [70, 15, 1, 55, 0, 0], [100, 20, 1, 80, 0, 0], [134, 26, 1, 108, 0, 0],
[172, 18, 2, 68, 0, 0], [196, 20, 2, 78, 0, 0], [242, 24, 2, 97, 0, 0], [292, 30, 2, 116, 0, 0], [346, 18, 2, 68, 2, 69]];
var _eG = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
 
var _bB = new Uint8Array(512), _dS = new Uint8Array(256);
(function () {
var x = 1;
for (var i = 0; i < 255; i++) { _bB[i] = x; _dS[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
for (i = 255; i < 512; i++) _bB[i] = _bB[i - 255];
})();
function _fl(a, b) { return a && b ? _bB[_dS[a] + _dS[b]] : 0; }
function _hU(n) {
var p = [1];
for (var i = 0; i < n; i++) {
var q = new Array(p.length + 1).fill(0);
for (var j = 0; j < p.length; j++) { q[j] ^= _fl(p[j], _bB[i]); q[j + 1] ^= p[j]; }
p = q;
}
return p;
}
function rs(data, n) {
var g = _hU(n), _av = new Array(n).fill(0);
for (var i = 0; i < data.length; i++) {
var f = data[i] ^ _av[0];
_av.shift(); _av.push(0);
if (f) for (var j = 0; j < n; j++) _av[j] ^= _fl(g[n - 1 - j], f);
}
return _av;
}
function _hu(text) {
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
var data = _hu(text), v;
for (v = 1; v <= 10; v++) {
var cap = _b3[v][2] * _b3[v][3] + _b3[v][4] * _b3[v][5];
if (cap - 2 >= data.length + (v > 9 ? 1 : 0)) break;  
}
if (v > 10) return null;
var T = _b3[v], _e3 = T[2] * T[3] + T[4] * T[5];
 
var _z = [], push = function (_a8, n) { for (var b = n - 1; b >= 0; b--) _z.push((_a8 >> b) & 1); };
push(4, 4); push(data.length, v <= 9 ? 8 : 16);
for (var i = 0; i < data.length; i++) push(data[i], 8);
for (i = 0; i < 4 && _z.length < _e3 * 8; i++) _z.push(0);
while (_z.length % 8) _z.push(0);
var _by = [];
for (i = 0; i < _z.length; i += 8) { var _dn = 0; for (var b = 0; b < 8; b++) _dn = _dn << 1 | _z[i + b]; _by.push(_dn); }
for (i = 0; _by.length < _e3; i++) _by.push(i % 2 ? 17 : 236);
 
var _cb = [], _e7 = [], p = 0, _s;
for (_s = 0; _s < T[2]; _s++) { _cb.push(_by.slice(p, p + T[3])); p += T[3]; }
for (_s = 0; _s < T[4]; _s++) { _cb.push(_by.slice(p, p + T[5])); p += T[5]; }
_cb.forEach(function (blk) { _e7.push(rs(blk, T[1])); });
var _en = [], _iz = Math.max(T[3], T[5]);
for (i = 0; i < _iz; i++) _cb.forEach(function (blk) { if (i < blk.length) _en.push(blk[i]); });
for (i = 0; i < T[1]; i++) _e7.forEach(function (_dy) { _en.push(_dy[i]); });
var N = 17 + 4 * v;
var m = [], _g = [];  
for (i = 0; i < N; i++) { m.push(new Uint8Array(N)); _g.push(new Uint8Array(N)); }
function set(x, y, _a8) { m[y][x] = _a8 ? 1 : 0; _g[y][x] = 1; }
function _dA(cx, cy) {
for (var dy = -1; dy <= 7; dy++) for (var _c = -1; _c <= 7; _c++) {
var x = cx + _c, y = cy + dy;
if (x < 0 || y < 0 || x >= N || y >= N) continue;
var on = _c >= 0 && _c <= 6 && dy >= 0 && dy <= 6 &&
(_c === 0 || _c === 6 || dy === 0 || dy === 6 || (_c >= 2 && _c <= 4 && dy >= 2 && dy <= 4));
set(x, y, on);
}
}
_dA(0, 0); _dA(N - 7, 0); _dA(0, N - 7);
_eG[v].forEach(function (cy) {
_eG[v].forEach(function (cx) {
if (_g[cy][cx]) return;  
for (var dy = -2; dy <= 2; dy++) for (var _c = -2; _c <= 2; _c++)
set(cx + _c, cy + dy, Math.max(Math.abs(_c), Math.abs(dy)) !== 1);
});
});
for (i = 8; i < N - 8; i++) { if (!_g[6][i]) set(i, 6, i % 2 === 0); if (!_g[i][6]) set(6, i, i % 2 === 0); }
set(8, N - 8, 1);  
 
for (i = 0; i < 9; i++) { if (!_g[8][i]) _g[8][i] = 1; if (!_g[i][8]) _g[i][8] = 1; }
for (i = 0; i < 8; i++) { _g[8][N - 1 - i] = 1; _g[N - 1 - i][8] = 1; }
if (v >= 7) for (i = 0; i < 6; i++) for (var j = 0; j < 3; j++) { _g[i][N - 11 + j] = 1; _g[N - 11 + j][i] = 1; }
 
var _dl = [];
_en.forEach(function (c) { for (var b = 7; b >= 0; b--) _dl.push((c >> b) & 1); });
var _bI = 0, col, row, up = true;
for (col = N - 1; col > 0; col -= 2) {
if (col === 6) col--;
for (var r0 = 0; r0 < N; r0++) {
row = up ? N - 1 - r0 : r0;
for (var _M = 0; _M < 2; _M++) {
var x = col - _M;
if (_g[row][x]) continue;
m[row][x] = _bI < _dl.length ? _dl[_bI++] : 0;
}
}
up = !up;
}
 
function _iy(k, x, y) {
switch (k) {
case 0: return (x + y) % 2 === 0; case 1: return y % 2 === 0; case 2: return x % 3 === 0;
case 3: return (x + y) % 3 === 0; case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
case 5: return (x * y) % 2 + (x * y) % 3 === 0; case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
}
}
function _hd(k) {
var out = [];
for (var y = 0; y < N; y++) { out.push(new Uint8Array(N)); for (var x = 0; x < N; x++) out[y][x] = _g[y][x] ? m[y][x] : (m[y][x] ^ (_iy(k, x, y) ? 1 : 0)); }
return out;
}
function _iQ(g) {
var s = 0, x, y, run, dark = 0;
for (y = 0; y < N; y++) {  
for (x = 0, run = 1; x < N; x++) { dark += g[y][x]; if (x && g[y][x] === g[y][x - 1]) { if (++run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
for (x = 0, run = 1; x < N; x++) { if (x && g[x][y] === g[x - 1][y]) { if (++run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
}
for (y = 0; y < N - 1; y++) for (x = 0; x < N - 1; x++)
if (g[y][x] === g[y][x + 1] && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 1][x + 1]) s += 3;
var _d3 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], _gv = _d3.slice().reverse();
for (y = 0; y < N; y++) for (x = 0; x + 11 <= N; x++) {
var a = true, b = true, c = true, d = true;
for (var _S = 0; _S < 11; _S++) {
if (g[y][x + _S] !== _d3[_S]) a = false; if (g[y][x + _S] !== _gv[_S]) b = false;
if (g[x + _S][y] !== _d3[_S]) c = false; if (g[x + _S][y] !== _gv[_S]) d = false;
}
s += 40 * ((a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) + (d ? 1 : 0));
}
var _iO = dark * 100 / (N * N), _hE = Math.floor(Math.abs(_iO - 50) / 5);
return s + _hE * 10;
}
var best = null, _eK = 1e9, _dk = 0;
for (var k = 0; k < 8; k++) { var g = _hd(k), sc = _iQ(g); if (sc < _eK) { _eK = sc; best = g; _dk = k; } }
 
var _cq = (1 << 3 | _dk) << 10, _hV = 0x537;
var r = _cq;
for (i = 14; i >= 10; i--) if (r >> i & 1) r ^= _hV << (i - 10);
_cq = ((_cq | r) ^ 0x5412) & 0x7fff;
function _a1(_bi) { return _cq >> _bi & 1; }
for (i = 0; i < 6; i++) best[8][i] = _a1(14 - i);  
best[8][7] = _a1(8); best[8][8] = _a1(7); best[7][8] = _a1(6);
for (i = 0; i < 6; i++) best[5 - i][8] = _a1(5 - i);
for (i = 0; i < 7; i++) best[N - 1 - i][8] = _a1(14 - i);  
for (i = 0; i < 8; i++) best[8][N - 8 + i] = _a1(7 - i);
best[N - 8][8] = 1;  
if (v >= 7) {  
var _aU = v << 12, _v = _aU;
for (i = 17; i >= 12; i--) if (_v >> i & 1) _v ^= 0x1f25 << (i - 12);
_aU |= _v;
for (i = 0; i < 18; i++) {
var _eL = _aU >> i & 1, _aW = Math.floor(i / 3), _eJ = N - 11 + i % 3;
best[_aW][_eJ] = _eL; best[_eJ][_aW] = _eL;
}
}
return { size: N, version: v, mask: _dk, get: function (x, y) { return best[y][x] === 1; } };
}
function draw(canvas, text, _i2) {
var q = matrix(text);
if (!q) return null;
var px = _i2 || 4, _ee = 4, S = (q.size + _ee * 2) * px;
canvas.width = S; canvas.height = S;
var ctx = canvas.getContext('2d');
ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, S, S);
ctx.fillStyle = '#000';
for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++)
if (q.get(x, y)) ctx.fillRect((x + _ee) * px, (y + _ee) * px, px, px);
return q;
}
Z$.QR = { matrix: matrix, draw: draw };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
if (!_d.document) return;  
var Z$ = _d.Z$, Views = Z$.Views, TTE = Z$.TTE, Echo = Z$.Echo, R = Z$.Renal,
Profile = Z$.Profile, Feedback = Z$.Feedback, V = Z$.V;
function $(id) { return document.getElementById(id); }
function _N(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function _c0(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
var POS_LABEL = Z$.TorsoUI.POS_LABEL, WIN_LABEL = Z$.TorsoUI.WIN_LABEL;
var _jn = { ruq: 'right', luq: 'left' };
 
var app = {
win: 'ruq', states: {}, mode: 'explore', imgDepth: TTE.WINDOWS.ruq.depth, labels: true,
interacting: 0, locked: false, anim: null, frozen: null, kside: 'right'
};
TTE.ORDER.forEach(function (w) { app.states[w] = TTE.clampState(w, TTE.WINDOWS[w].home); });
Object.defineProperty(app, 'state', { get: function () { return app.states[app.win]; }, set: function (s) { app.states[app.win] = s; } });
_d.RenalApp = app;
 
var _Q = $('echo'), _hK = _Q.getContext('2d');
var off = document.createElement('canvas'), _gc = off.getContext('2d');
var last = { raster: null, pose: null }, _eh = 0, _c8 = false, _gF = 0;
var geo = null;  
function _ep(D) { return Math.max(0.5, D / 300); }
function _aw(fine) {
_c8 = _c8 || !!fine;
if (_eh) return;
_eh = requestAnimationFrame(function () { _eh = 0; var f = _c8; _c8 = false; render(f); });
}
function paint(_t, cx, r) {
_t.width = r.W; _t.height = r.H;
cx.putImageData(new ImageData(Echo.shade(r), r.W, r.H), 0, 0);
}
function render(fine) {
_eS();
if (app.frozen) { _aG(); return; }
var pose = TTE.pose(app.win, app.state), D = app.imgDepth;
if (!pose) { $('offTorso').hidden = false; return; }
$('offTorso').hidden = true;
 
 
var r = fine ? Echo.raster(pose, D, _ep(D), { bins: 161, step: 1 })
: Echo.raster(pose, D, D / 130, { bins: 91, step: 1.6 });
paint(off, _gc, r);
last.raster = r; last.pose = pose;
_aG();
readouts(pose);
if (fine) { last.settled = r; _h9(); _jw(pose, D); }
}
var _O = { gen: 0, ms2: null };
app.detail = (function () { try { var d = localStorage.getItem('renalsim.detail'); if (d === 'auto' || d === '2' || d === '4' || d === 'off') return d; } catch (e) { } return 'auto'; })();
function _eS() { _O.gen++; }
function _jw(pose, D) {
if (app.detail === 'off' || app.frozen) return;
var gen = ++_O.gen;
var _in = app.detail === '2' ? [2] : [2, 4];
var _v = null;  
_gz(0);
function _gz(_bI) {
var F = _in[_bI];
if (!F || gen !== _O.gen) return;
 
if (F === 4 && app.detail === 'auto' && !(_O.ms2 != null && _O.ms2 < 500)) return;
var r = Echo.rasterBegin(pose, D, _ep(D) / F, { bins: 161 * F, step: 1, keepBins: true });
var img = new Uint8ClampedArray(r.W * r.H * 4);
var j = 0, _cL = 0, _hj = Math.max(4, Math.round(r.H / 48)), _c3 = performance.now();
(function slice() {
if (gen !== _O.gen) return;
var _jF = performance.now();
while (_cL < 2 && performance.now() - _jF < 12) {
var _K = Math.min(r.H, j + _hj);
if (_cL === 0) { if (F === 4 && _v) Echo.rasterRefineRows(r, _v, j, _K); else Echo.rasterRows(r, j, _K); }
else Echo.shadeRows(r, img, j, _K, 1, { noiseGrid: F });
j = _K;
if (j >= r.H) { _cL++; j = 0; }
}
if (_cL < 2) { setTimeout(slice, 0); return; }
if (gen !== _O.gen || app.frozen) return;
if (F === 2) { _O.ms2 = performance.now() - _c3; _v = r; }
app.hdLast = { W: r.W, H: r.H, F: F, ms: Math.round(performance.now() - _c3) };
off.width = r.W; off.height = r.H;
_gc.putImageData(new ImageData(img, r.W, r.H), 0, 0);
last.raster = r;
_aG();
_gz(_bI + 1);
})();
}
}
app.setDetail = function (d) {
if (d !== 'auto' && d !== '2' && d !== '4' && d !== 'off') return;
app.detail = d;
try { localStorage.setItem('renalsim.detail', d); } catch (e) {   }
var lbl = { auto: 'Auto', 2: 'High', 4: 'Max', off: 'Off' };
var b = $('btnDetail'); if (b) { b.textContent = 'Detail: ' + lbl[d]; b.setAttribute('aria-pressed', d !== 'off'); }
if (!app.frozen) _aw(true);
};
function _hP(_t) {
var dpr = _d.devicePixelRatio || 1, w = _t.clientWidth, h = _t.clientHeight;
if (_t.width !== Math.round(w * dpr) || _t.height !== Math.round(h * dpr)) { _t.width = Math.round(w * dpr); _t.height = Math.round(h * dpr); }
return { w: w, h: h, dpr: dpr };
}
 
function _iV(r, W, _P) {
var top = 22, bot = 28, _bn = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0;
var _jN = 2 * (_bn + r.D) * Math.sin(half), _h2 = _bn + r.D - yTop;
var s = Math.min((W - 66) / _jN, (_P - top - bot) / _h2);
return { ax: W / 2, ay: top - yTop * s, s: s, R: _bn, half: half, yTop: yTop, D: r.D, top: top };
}
function _e5(ctx, img, r, W, _P) {
var g = _iV(r, W, _P), ax = g.ax, ay = g.ay, s = g.s, halfW = r.W * r.px / 2;
geo = g;
ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
ctx.drawImage(img, ax - halfW * s, ay + g.yTop * s, r.W * r.px * s, r.H * r.px * s);
var _iJ = Echo.outline(r, 40);
ctx.strokeStyle = 'rgba(160,170,180,.28)'; ctx.lineWidth = 1;
ctx.beginPath(); _iJ.forEach(function (q, k) { if (k) ctx.lineTo(ax + q[0] * s, ay + q[1] * s); else ctx.moveTo(ax + q[0] * s, ay + q[1] * s); }); ctx.closePath(); ctx.stroke();
var sx = Math.min(W - 28, ax + (g.R + g.D) * Math.sin(g.half) * s + 10);
ctx.fillStyle = '#8a929c'; ctx.font = '10px ui-monospace, Menlo, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
for (var cm = 0; cm * 10 <= g.D; cm++) {
var y = ay + (g.R + cm * 10) * s, major = cm % 5 === 0;
ctx.fillRect(sx, y - 0.5, major ? 8 : 4, major ? 1.5 : 1);
if (major && cm) ctx.fillText(cm, sx + 10, y);
}
 
var side = TTE.convention() === 'cardiac' ? 1 : -1, an = g.half * 0.8, _A = g.R + g.D * 0.06;
ctx.fillStyle = '#f2ae2e';
ctx.beginPath(); ctx.arc(ax + side * (Math.sin(an) * _A * s + 8), ay + Math.cos(an) * _A * s + 4, 4.5, 0, Math.PI * 2); ctx.fill();
if (app.labels) {
var _im = Echo.labels(r, 0.8);
ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
_im.forEach(function (l) {
var x = ax + l.x * s, _bu = ay + l.y * s;
ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(l.name, x, _bu);
ctx.fillStyle = '#9fe3ff'; ctx.fillText(l.name, x, _bu);
});
}
}
function _aG() {
var r = app.frozen ? app.frozen.raster : last.raster; if (!r) return;
var img = app.frozen ? app.frozen.canvas : off;
var c = _hP(_Q), ctx = _hK;
if (c.w < 80 || c.h < 90) return;  
ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, c.w, c.h);
_e5(ctx, img, r, c.w, c.h);
if (app.overlay) app.overlay(ctx, geo, r);  
}
function _hR(f) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? '↺ ' : '↻ ') + Math.abs(f).toFixed(0) + '°'; }
function _ib(i) { return Z$.TorsoUI.indicatorSay(i, true); }
function _ff(f, pos, _iF) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? pos : _iF) + ' ' + Math.abs(f).toFixed(0) + '°'; }
function readouts(pose) {
var s = app.state, W = TTE.WINDOWS[app.win];
var flank = W.side && W.side !== 'front';
$('roPos').textContent = flank
? (s.u >= 0 ? '+' : '') + Math.round(s.u) + ' fwd · ' + Math.round(-s.v - 62) + ' ↓xiph'
: Math.round(s.u - Z$.Body.P.X0) + ' · ' + Math.round(-s.v - 62) + ' ↓xiph';
$('roPos').title = flank
? Math.round(Math.abs(s.u)) + ' mm ' + (s.u >= 0 ? 'in front of' : 'behind') + ' the window centre line, ' + Math.round(-s.v - 62) + ' mm below the xiphoid'
: Math.round(s.u - Z$.Body.P.X0) + ' mm from the midline, ' + Math.round(-s.v - 62) + ' mm below the xiphoid';
$('roInd').textContent = pose ? _ib(pose.i) : '—';
$('roRot').textContent = _hR(s.rot);
$('roFan').textContent = _ff(s.fan, '+', '−');
$('roRock').textContent = _ff(s.rock, '▲ head', '▼ feet');
$('roPress').textContent = Math.round(s.press || 0) + ' mm';
$('roPressWrap').hidden = !W.press;
$('scrPos').textContent = POS_LABEL[TTE.position()] + ' · ' + WIN_LABEL[app.win];
$('scrImgDepth').textContent = (app.imgDepth / 10).toFixed(0) + ' cm';
$('scrConv').textContent = TTE.convention() === 'cardiac' ? 'indicator right ▶' : '◀ indicator left';
$('scrCase').textContent = app.hideCase ? '' : _hv();  
torso.update(pose);
}
 
var _ip = function (mm) { var L = R.K.LENGTH; for (var k in L) if (L[k] === mm) return k; return null; };
var _hB = function (mm) { var C = R.K.CORTEX; for (var k in C) if (C[k] === mm) return k; return null; };
var _fb = { none: '', cyst: 'simple cyst', complex: 'complex cyst', parapelvic: 'parapelvic cyst', mass: 'mass', erp: 'extra-renal pelvis',
stone: 'stone', vessels: 'dilated hilar vessels', prominent: 'prominent pyramids' };
function _fN(k) {
var _z = [];
_z.push(k.hydro === 'none' ? 'no hydronephrosis' : k.hydro + ' hydronephrosis');
_z.push(k.length + ' mm');
_z.push('cortex ' + k.cortex + ' mm');
if (k.echo === 'increased') _z.push('bright cortex');
if (k.extra && k.extra !== 'none') _z.push(_fb[k.extra] || k.extra);
return _z.join(', ');
}
function _fM(k) {
var n = k.hydro === 'none' ? '' : k.hydro + ' hydro';
var chronic = (k.length < R.K.LENGTH.normal || k.cortex < R.K.CORTEX.normal || k.echo === 'increased') ? 'chronic' : '';
var x = k.extra && k.extra !== 'none' ? (_fb[k.extra] || k.extra) : '';
return [n, chronic, x].filter(Boolean).join(', ') || 'normal';
}
function _hm() {
var c = R.getCase(), b = R.bladder(), _F = R.K.BLADDER.shapes[b.shape];
return 'bladder ' + b.mL + ' mL (' + c.bladder.volume + '), ' + _F.name + ' shape, ' + (b.foley ? 'Foley balloon in place' : 'no Foley') +
(b.contents === 'clot' ? ', echodensity in the lumen' : '') + ', wall ' + b.wall + ' mm';
}
function caseLong() {
var c = R.getCase();
return 'Right kidney: ' + _fN(c.right) + '. Left kidney: ' + _fN(c.left) + '. ' +
_hm().replace(/^b/, 'B') + '. ' + (c.sex === 'm' ? 'Male.' : 'Female.');
}
function _hv() {
var c = R.getCase(), b = R.bladder();
return 'R ' + _fM(c.right) + ' · L ' + _fM(c.left) + ' · bladder ' + b.mL + ' mL' + (b.foley ? ' + Foley' : '') + ' · ' + (c.sex === 'm' ? 'male' : 'female');
}
app.caseLine = caseLong;
 
var torso = new Z$.TorsoUI.TorsoUI($('torsoHost'), app);
torso.ringUI = new Z$.TorsoUI.RingUI($('ringHost'), app);
torso.pad = new Z$.TorsoUI.TiltPad($('padHost'), app);
torso.gauge = new Z$.TorsoUI.PressGauge($('gaugeHost'), app);
function _ay(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
app.nudge = function (k, dv) {
if (app.locked) return;
var _b = {}; _b[k] = (app.state[k] || 0) + dv; app.set(_b);
};
app.set = function (_bR, _jj) {
if (app.locked) return;
cancelAnim();
var s = Object.assign({}, app.state, _bR);
if (_bR.rot != null) s.rot = _ay(s.rot);
app.state = TTE.clampState(app.win, s);
_a0();
if (_jj) app.settleSoon();
};
app.setWindow = function (w, _bR) {
if (app.locked || !TTE.WINDOWS[w]) return;
var _hx = w !== app.win;
app.win = w;
if (_bR) app.states[w] = TTE.clampState(w, Object.assign({}, app.states[w], _bR));
app.imgDepth = TTE.WINDOWS[w].depth;
windowButtons();
_fh();
if (_hx && phone.session) _d7();
_a0(); app.settleSoon();
};
function windowButtons() {
document.querySelectorAll('#winSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-win') === app.win); });
$('winHint').textContent = TTE.WINDOWS[app.win].hint;
}
app.setConvention = function (c) {
TTE.setConvention(c);
try { localStorage.setItem('renalsim.convention', TTE.convention()); } catch (e) {   }
document.querySelectorAll('#convSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-conv') === TTE.convention()); });
if (app.frozen) unfreeze();
_aw(true);
};
app.beginInteraction = function () { app.interacting++; };
app.endInteraction = function () { app.interacting = Math.max(0, app.interacting - 1); app.settleSoon(); };
app.settleSoon = function () { clearTimeout(_gF); _gF = setTimeout(settled, 150); };
app.resetProbe = function () { if (app.locked) return; app.set(Object.assign({}, TTE.WINDOWS[app.win].home), true); };
app.toggleLabels = function () { _gE(!app.labels); _aG(); };
function _a0() {
_aw(false);
app.settleSoon();
}
function settled() {
if (app.interacting || app.anim) return;
_aw(true);
setTimeout(updateNearest, 0);
}
function cancelAnim() { if (app.anim) { cancelAnimationFrame(app.anim.raf); app.anim = null; $('sweepCaption').textContent = ''; } }
function animateTo(target, ms, _cm, tick) {
cancelAnim();
var from = Object.assign({}, app.state), _c3 = performance.now(), a = { raf: 0 }, w = app.win;
if (target.rot != null) { var d = _ay(target.rot - from.rot); target = Object.assign({}, target, { rot: from.rot + d }); }
app.anim = a;
function step(now) {
if (app.anim !== a) return;
var f = Math.min(1, (now - _c3) / ms), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, s = {};
for (var k in from) s[k] = from[k] + ((target[k] == null ? from[k] : target[k]) - from[k]) * e;
s.rot = _ay(s.rot);
app.states[w] = TTE.clampState(w, s);
render(false);
if (tick) tick(f);
if (f < 1) a.raf = requestAnimationFrame(step);
else { app.anim = null; _aw(true); updateNearest(); if (_cm) _cm(); }
}
a.raf = requestAnimationFrame(step);
}
 
function goToView(id, ms, _cm) {
var v = Views.BY[id], c = Views.canon(id); if (!c) return;
if (app.frozen) unfreeze();
if (v.window !== app.win) { app.win = v.window; windowButtons(); _fh(); if (phone.session) _d7(); }
app.imgDepth = v.scoreDepth;
animateTo(c.state, ms || 1500, _cm);
}
app.goToView = goToView;
 
document.querySelectorAll('#winSeg button').forEach(function (b) { b.onclick = function () { app.setWindow(b.getAttribute('data-win')); }; });
document.querySelectorAll('#convSeg button').forEach(function (b) { b.onclick = function () { app.setConvention(b.getAttribute('data-conv')); }; });
app.nudgeDepth = function (dv) {
if (app.frozen) unfreeze();
var _e4 = TTE.WINDOWS[app.win].depthRange || [80, 240];
var d = Math.max(_e4[0], Math.min(_e4[1], app.imgDepth + dv));
if (d === app.imgDepth) return;
app.imgDepth = d; $('scrImgDepth').textContent = (d / 10).toFixed(0) + ' cm';
_aw(true);
};
$('btnDepthMinus').onclick = function () { app.nudgeDepth(-10); };
$('btnDepthPlus').onclick = function () { app.nudgeDepth(10); };
$('btnFreezeAny').onclick = function () { _gN(); };
$('btnSave').onclick = function () { saveImage(); };
$('btnLabels').onclick = function () { app.toggleLabels(); };
$('btnDetail').onclick = function () {
var next = { auto: '2', 2: '4', 4: 'off', off: 'auto' };
app.setDetail(next[app.detail] || 'auto');
};
app.setDetail(app.detail);  
$('btnResetProbe').onclick = function () { app.resetProbe(); };
function _gE(on) { app.labels = on; $('btnLabels').setAttribute('aria-pressed', on); }
function _fh() { var s = _jn[app.win]; if (s && s !== app.kside) { app.kside = s; _cS(); } }
app.setKidneySide = function (s) { if (s !== 'right' && s !== 'left') return; app.kside = s; _cS(); };
function press(_bZ, _dj, _a8) {
document.querySelectorAll(_bZ + ' button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute(_dj) === String(_a8)); });
}
function _cS() {
var c = R.getCase(), k = c[app.kside];
press('#kSideSeg', 'data-kside', app.kside);
$('kidneyHead').textContent = app.kside === 'right' ? 'Right kidney' : 'Left kidney';
press('#hydroSeg', 'data-hydro', k.hydro);
press('#sizeSeg', 'data-size', _ip(k.length));
press('#cortexSeg', 'data-cortex', _hB(k.cortex));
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
_cS();
if (app.frozen) unfreeze();
_a0();
}
function setKidney(_b) { R.kidneyPreset(app.kside, _b); afterCase(); }
function setBladder(_b) { R.setCase({ bladder: _b }); afterCase(); }
app.setKidney = setKidney; app.setBladder = setBladder;
app.setSex = function (s) { R.setCase({ sex: s }); afterCase(); };
function _V(_bZ, _dj, _G) { document.querySelectorAll(_bZ + ' button').forEach(function (b) { b.onclick = function () { _G(b.getAttribute(_dj)); }; }); }
_V('#kSideSeg', 'data-kside', app.setKidneySide);
_V('#hydroSeg', 'data-hydro', function (v) { setKidney({ hydro: v }); });
_V('#sizeSeg', 'data-size', function (v) { setKidney({ length: v }); });
_V('#cortexSeg', 'data-cortex', function (v) { setKidney({ cortex: v }); });
_V('#echoSeg', 'data-echo', function (v) { setKidney({ echo: v }); });
_V('#extraSeg', 'data-extra', function (v) { setKidney({ extra: v }); });
_V('#volSeg', 'data-vol', function (v) { setBladder({ volume: v }); });
_V('#shapeSeg', 'data-shape', function (v) { setBladder({ shape: v }); });
_V('#foleySeg', 'data-foley', function (v) { setBladder({ foley: v }); });
_V('#contentsSeg', 'data-contents', function (v) { setBladder({ contents: v }); });
_V('#wallSeg', 'data-wall', function (v) { setBladder({ wall: v }); });
_V('#sexSeg', 'data-sex', app.setSex);
$('btnCaseReset').onclick = function () {
var N = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
R.kidneyPreset('right', N); R.kidneyPreset('left', N);
R.setCase({ bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' } });
afterCase();
};
 
function updateNearest() {
var _g = Views.nearest(app.win, app.state), v = _g.view, name, teach, stars = '';
if (v) { name = v.name; teach = v.teach; stars = _c0(_g.quality); }
else { name = 'No standard view'; teach = _g.closest ? 'Closest: ' + _g.closest.name + ' — ' + _g.closest.how : ''; }
$('nearName').textContent = name;
$('nearStars').textContent = stars;
$('nearTeach').textContent = teach;
$('scrNearest').innerHTML = v ? '<span class="nv">≈ ' + _N(v.short) + ' ' + stars + '</span>' : '<span class="nv none">no standard view</span>';
if (v && app.mode === 'explore') Profile.update(function (d) { d.explored[v.id] = true; });
_gD(v);
}
function _h9() {
var r = last.settled || last.raster; if (!r) return;
var _m = Echo.areas(r), W = TTE.WINDOWS[app.win], tot = 0, k;
for (k in _m) tot += _m[k];
var _F = tot ? Math.round(100 * (_m.SHADOW || 0) / tot) : 0, parts = [];
if (W.side === 'right' || W.side === 'left') {
var pre = W.side === 'right' ? 'RK' : 'LK', _fJ = 0;
for (k in _m) if ((k === pre + 'ID' || k.indexOf(pre + '_') === 0) && k !== pre + '_VEIN') _fJ += _m[k];
parts.push((W.side === 'right' ? 'right' : 'left') + ' kidney ' + _fJ.toFixed(1) + ' cm²');
if (_m[pre + '_CAV']) parts.push('collecting system ' + _m[pre + '_CAV'].toFixed(1) + ' cm²');
} else {
var bl = (_m.BLADDER || 0) + (_m.BL_NECK || 0);
parts.push(bl ? 'bladder ' + bl.toFixed(1) + ' cm²' : 'no bladder in this image');
if (R.bladder().foley) parts.push(_m.FOLEY ? 'Foley balloon ' + _m.FOLEY.toFixed(1) + ' cm²' : 'the balloon is not in this plane — sweep to find it');
}
parts.push(_F + ' % of the frame in shadow');
$('imgLine').innerHTML = '<b>In this image:</b> ' + _N(parts.join(' · '));
}
(function () {
var _bZ = $('gotoSelect');
Views.PLANES.forEach(function (p) {
var v = Views.forCase(p); if (!v) return;
var _b = document.createElement('option'); _b.value = p; _b.textContent = v.name; _bZ.appendChild(_b);
});
})();
$('btnGoto').onclick = function () {
var v = Views.forCase($('gotoSelect').value);
if (v) goToView(v.id, 1500);
};
function caption(t) { $('sweepCaption').textContent = t; }
function _eW(ids, _ig, _iM, gap) {
caption(_ig);
(function next(i) {
if (i >= ids.length) { caption(_iM); return; }
goToView(ids[i], i ? (gap || 2200) : 900, function () { setTimeout(function () { next(i + 1); }, 550); });
})(0);
}
function _ir(id, st) {
var v = Views.BY[id], key = v.caudal || 'rock', best = null, d;
for (d = -4; d >= -44; d -= 4) {  
var _el = Object.assign({}, st); _el[key] += d;
if (Views.score(id, _el).pass) best = { state: _el, moved: d };
}
return best;
}
var _jy = {
exam: function () { _eW(Views.PLANES.slice(), 'The six views, in order: each kidney in long and short axis, then the bladder in two planes…', 'That is the exam: right kidney, left kidney, then the bladder in two planes.'); },
turn: function () { _eW(['rk-long', 'rk-short'], 'Right kidney, long axis — now rotating a quarter turn to the short axis…', 'From the long axis a quarter turn gives the short axis through the hilum.', 2600); },
balloon: function () {
var foley = R.bladder().foley, st = Views.canon('bl-trans').state;
caption(foley ? 'Bladder, transverse — now sweeping down through the bladder to its floor, where the balloon sits…' : 'Bladder, transverse — now sweeping down through the bladder to its floor. This case has no Foley, so there is no balloon to find.');
goToView('bl-trans', 900, function () {
var sw = foley ? Views.sweepFor('bl-trans', st, ['FOLEY']) : _ir('bl-trans', st);
if (!sw) { caption(foley ? 'No sweep from the transverse view reaches the balloon in this case.' : 'No sweep from the transverse view reaches the bladder floor in this case.'); return; }
animateTo(Object.assign({}, app.state, sw.state), 2600, function () {
caption(foley ? 'The balloon: the plane now catches it, at the bladder floor.' : 'The bladder floor and neck: the sweep ends here. With a Foley in place, the balloon would sit at this spot.');
});
});
}
};
document.querySelectorAll('[data-sweep]').forEach(function (b) { b.onclick = function () { var f = _jy[b.getAttribute('data-sweep')]; if (f) f(); }; });
app.keyFreeze = function () { _gN(); };
function _gN() { if (app.frozen) unfreeze(); else freeze(); }
function _jg(a, b) {
return Math.abs(a.tip[0] - b.tip[0]) + Math.abs(a.tip[1] - b.tip[1]) + Math.abs(a.tip[2] - b.tip[2]) < 1e-6 &&
Math.abs(a.n[0] - b.n[0]) + Math.abs(a.n[1] - b.n[1]) + Math.abs(a.n[2] - b.n[2]) +
Math.abs(a.L[0] - b.L[0]) + Math.abs(a.L[1] - b.L[1]) + Math.abs(a.L[2] - b.L[2]) < 1e-9;
}
var _hS = 0;  
function freeze() {
if (!last.raster) return;
cancelAnim(); _eS();
var pose = TTE.pose(app.win, app.state), D = app.imgDepth, _go = _ep(D), r, _t;
if (!pose) return;
if (last.raster.px <= _go + 1e-9 && last.raster.D === D && last.pose && _jg(last.pose, pose)) {
r = last.raster; _t = document.createElement('canvas'); _t.width = off.width; _t.height = off.height; _t.getContext('2d').drawImage(off, 0, 0);
} else {
r = Echo.raster(pose, D, _go, { bins: 161, step: 1 });
_t = document.createElement('canvas'); paint(_t, _t.getContext('2d'), r);
}
app.frozen = { id: ++_hS, raster: r, canvas: _t, pose: pose, position: TTE.position(), state: Object.assign({}, app.state), depth: D, win: app.win, mode: app.mode };
app.locked = true;
$('freezeTag').hidden = false;
$('btnFreezeAny').textContent = 'Unfreeze'; $('btnFreezeAny').setAttribute('aria-pressed', 'true');
_aG();
}
function unfreeze() {
app.frozen = null; app.locked = false;
$('freezeTag').hidden = true;
$('btnFreezeAny').textContent = 'Freeze'; $('btnFreezeAny').setAttribute('aria-pressed', 'false');
_aw(true);
}
app.freeze = freeze; app.unfreeze = unfreeze;
function saveImage() {
var r = app.frozen ? app.frozen.raster : last.raster; if (!r) return;
var W = 1200, _P = 900, top = 34, bot = 30, S = 2;
var _t = document.createElement('canvas'); _t.width = W * S; _t.height = (_P + top + bot) * S;
var ctx = _t.getContext('2d'); ctx.setTransform(S, 0, 0, S, 0, 0);
ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, _P + top + bot);
ctx.save(); ctx.translate(0, top);
var keep = geo;
_e5(ctx, app.frozen ? app.frozen.canvas : off, r, W, _P);
geo = keep;  
ctx.restore();
var _f1 = '600 15px ui-monospace, Menlo, monospace';
ctx.font = _f1; ctx.textBaseline = 'middle';
ctx.fillStyle = '#f2ae2e'; ctx.textAlign = 'left'; ctx.fillText($('scrPos').textContent, 14, 12);
ctx.fillStyle = '#9aa3ad'; ctx.font = '13px ui-monospace, Menlo, monospace'; ctx.fillText($('scrCase').textContent, 14, 26);
ctx.textAlign = 'right'; ctx.fillStyle = '#e6e8eb'; ctx.font = _f1; ctx.fillText($('scrConv').textContent, W - 14, 12);
ctx.font = '13px ui-monospace, Menlo, monospace'; ctx.fillStyle = '#9aa3ad';
ctx.fillText('depth ' + $('scrImgDepth').textContent + (app.frozen ? ' · frozen' : ''), W - 14, 26);
var y = _P + top + bot / 2, near = $('scrNearest').textContent.trim();
ctx.textAlign = 'left'; ctx.fillStyle = '#9fe3ff'; ctx.fillText(near, 14, y);
ctx.textAlign = 'right'; ctx.fillStyle = '#6f7780'; ctx.font = '12px system-ui, sans-serif';
ctx.fillText('Renal-GU POCUS Simulator · teaching model, not a diagnostic image · © 2026 POCUS Bedside Simulator contributors', W - 14, y);
var _bq = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
var name = 'renal-sim-' + app.mode + '-' + app.win + '-' + _bq.getFullYear() + pad(_bq.getMonth() + 1) + pad(_bq.getDate()) +
'-' + pad(_bq.getHours()) + pad(_bq.getMinutes()) + pad(_bq.getSeconds()) + '.png';
app.lastSaved = name;  
_t.toBlob(function (blob) {
if (!blob) return;
var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}, 'image/png');
}
app.saveImage = saveImage;
 
var _bC = null, _fQ = '';
function _gD(v) { _bC = v; $('fbView').textContent = v ? v.short : 'this image'; }
function _hD(st) {
var W = TTE.WINDOWS[app.win], _z = [];
_z.push(W.side && W.side !== 'front'
? 'footprint ' + Math.round(st.u) + ' mm ' + (st.u >= 0 ? 'in front of' : 'behind') + ' the ' + WIN_LABEL[app.win].toLowerCase() + ' centre line, ' + Math.round(-st.v - 62) + ' mm below the xiphoid'
: 'footprint ' + Math.round(st.u - Z$.Body.P.X0) + ' mm from the midline, ' + Math.round(-st.v - 62) + ' mm below the xiphoid');
_z.push('rotated ' + Math.round(st.rot) + '°');
_z.push(Math.abs(st.fan) < 3 ? 'no fan' : 'fanned ' + Math.round(st.fan) + '°');
_z.push(Math.abs(st.rock) < 3 ? 'no rock' : 'rocked ' + Math.round(st.rock) + '° toward the ' + (st.rock > 0 ? 'head' : 'feet'));
if (W.press) _z.push('pressed ' + Math.round(st.press || 0) + ' mm');
return _z.join(', ');
}
$('btnFb').onclick = function () {
var f = $('fbForm'), open = f.hidden; f.hidden = !open; this.setAttribute('aria-expanded', open);
if (open) { $('fbStatus').hidden = true; $('btnFbCopy').hidden = true; $('fbText').focus(); }
};
function _fc() {
return { viewId: _bC ? _bC.id : 'free-explore', viewName: _bC ? _bC.name : 'Free explore', mode: app.mode,
probeState: TTE.position() + ', ' + WIN_LABEL[app.win] + ', ' + _hD(app.state) + ', image depth ' + app.imgDepth + ' mm, ' +
TTE.convention() + ' orientation, case: ' + caseLong(),
result: _fQ, profile: Profile.isGuest() ? 'guest' : 'signed-in', comment: $('fbText').value.trim() };
}
$('fbForm').onsubmit = function (e) {
e.preventDefault();
var p = _fc(), st = $('fbStatus');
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
Feedback.copy(Feedback.asText(_fc())).then(
function () { $('fbStatus').textContent = 'Copied to the clipboard with the view reference.'; },
function () { $('fbStatus').textContent = 'Copy failed — select the text and copy it manually.'; });
};
 
function _b6() {
var b = $('btnUser'), d = Profile.data();
$('userLabel').textContent = Profile.isGuest() ? 'Guest · sign in' : Profile.id();
b.classList.toggle('signed', !Profile.isGuest());
var seen = Views.LIST.filter(function (v) { return d.explored[v.id]; }).length;
b.title = 'Seen ' + seen + ' of ' + Views.LIST.length + ' standard views';
}
function _d0(id) { var m = $(id); m.hidden = false; var f = m.querySelector('input, button'); if (f) f.focus(); }
function _dq() { document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; }); }
document.querySelectorAll('.modal').forEach(function (m) {
m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) _dq(); });
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') _dq(); });
$('btnHelp').onclick = function () { _d0('helpModal'); };
$('btnUser').onclick = function () { _bX(); _d0('userModal'); };
function _bX() {
$('eraseConfirm').hidden = true;
$('signinMsg').textContent = Profile.isGuest() ? 'You are working as a guest.' : 'Signed in as ' + Profile.id() + '.';
var list = Profile.list(), h = '';
if (list.length) h = '<span class="small muted">Profiles on this device:</span> ' + list.map(function (p) { return '<button data-p="' + _N(p) + '" class="' + (p === Profile.id() ? 'on' : '') + '">' + _N(p) + '</button>'; }).join('');
$('profileList').innerHTML = h;
$('profileList').querySelectorAll('button').forEach(function (b) { b.onclick = function () { Profile.signIn(b.getAttribute('data-p')); _bX(); _b6(); }; });
var d = Profile.data(), rows = Views.LIST.map(function (v) {
var a = d.acquire[v.id], _q = a && a.tries ? (a.best ? _c0(a.best) + ' · ' : 'not yet · ') + a.tries + (a.tries === 1 ? ' try' : ' tries') : '—';
return '<tr><td>' + _N(v.name) + '</td><td>' + (d.explored[v.id] ? '✓ seen' : '—') + '</td><td>' + _N(_q) + '</td></tr>';
}).join(''), m = d.measure || {}, mk = m.kidney || {}, mb = m.bladder || {};
function _f4(label, _b) { return '<tr><td>' + label + '</td><td colspan="2">' + (_b && _b.n ? _b.passed + ' of ' + _b.n + ' within tolerance' + (_b.last != null ? ' · last error ' + (_b.last >= 0 ? '+' : '−') + Math.abs(_b.last).toFixed(0) + ' %' : '') : '—') + '</td></tr>'; }
$('progressTable').innerHTML = '<table><thead><tr><th>Standard view</th><th>Explored</th><th>Acquire</th></tr></thead><tbody>' + rows + '</tbody>' +
'<thead><tr><th colspan="3">Measure</th></tr></thead><tbody>' + _f4('Kidney length (±10 %)', mk) + _f4('Bladder volume (±20 %)', mb) + '</tbody></table>';
$('btnErase').disabled = false;
}
$('signinForm').onsubmit = function (e) {
e.preventDefault();
var v = $('emailInput').value;
if (!Profile.valid(v)) { $('signinMsg').textContent = 'That does not look like an email address.'; return; }
Profile.signIn(v); $('emailInput').value = ''; _bX(); _b6();
};
$('btnSignOut').onclick = function () { Profile.signOut(); _bX(); _b6(); };
$('btnExport').onclick = function () {
var blob = new Blob([Profile.exportJSON()], { type: 'application/json' }), a = document.createElement('a');
a.href = URL.createObjectURL(blob); a.download = 'renal-simulator-progress-' + Profile.id().replace(/[^a-z0-9]+/gi, '_') + '.json';
document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
$('btnErase').onclick = function () { $('eraseWho').textContent = Profile.isGuest() ? 'the guest profile' : Profile.id(); $('eraseConfirm').hidden = false; };
$('btnEraseNo').onclick = function () { $('eraseConfirm').hidden = true; };
$('btnEraseYes').onclick = function () { Profile.erase(); _bX(); _b6(); };
var phone = { session: null, base: null, unseen: true };
function phoneRebase(_js) {
var st = app.state, W = TTE.WINDOWS[app.win];
var _H = TTE.pose(app.win, { u: st.u, v: st.v, rot: 0, fan: 0, rock: 0, press: st.press || 0 });
var _ek = 0;
if (_H) {
var flank = !!(W.side && W.side !== 'front');
var X = flank ? [0, W.side === 'left' ? -1 : 1, 0] : [1, 0, 0], n = _H.n;
var _T = V.sub(X, V.mul(n, V.dot(X, n)));  
if (Math.hypot(_T[0], _T[1], _T[2]) > 0.15) {
var T = V.norm(_T);
_ek = Math.atan2(V.dot(V.cross(_H.i, T), n), V.dot(_H.i, T)) / V.DEG;
}
}
phone.base = { rot: _ek, fan: 0, rock: 0 };
if (_js !== false) app.set({ rot: _ek, fan: 0, rock: 0 }, true);
}
app.phoneRebase = phoneRebase;  
function phoneLinked() { return !!(phone.session && (phone.session.state === 'direct' || phone.session.state === 'relay')); }
app.pointerLocked = function () { return !!app.locked || phoneLinked(); };
function _iT(linked) {
document.body.classList.toggle('phone-drives', linked);
var n = $('phoneDriveNote'); if (n) n.hidden = !linked;
var n2 = $('phoneDriveNote2'); if (n2) n2.hidden = !linked;
}
function _d7() {
if (!phone.session) return;
phoneRebase();
phone.session.send({ t: 'win', name: WIN_LABEL[app.win] || 'Right flank', press: !!TTE.WINDOWS[app.win].press });
}
function _cM(s, d) {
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
_iT(linked);
}
function _iU() {
if (phone.session && phone.session.state !== 'failed' && phone.session.state !== 'closed') return;
var brokers;
try { var m = location.search.match(/[?&]relay=([^&]+)/); if (m) brokers = [decodeURIComponent(m[1])]; } catch (e) { }
phone.unseen = true;  
var s = phone.session = Z$.Link.host({ brokers: brokers });
$('phoneCode').textContent = s.code;
var _fE = /^https?:$/.test(location.protocol);
$('phoneWhere').innerHTML = _fE
? 'On the phone, scan the code or open <b>' + _N(location.host) + '/probe.html</b> and enter:'
: 'This offline copy can still pair: on the phone, open the <b>online simulator</b>, add <b>/probe.html</b>, and enter:';
var _ed = $('phoneQR');
if (_fE && Z$.QR) {
var url = new URL('probe.html#' + s.code, location.href).toString();
Z$.QR.draw(_ed, url, 4); _ed.hidden = false;
} else _ed.hidden = true;
s.onstatus = function (st, d) {
_cM(st, d);
 
 
 
if (st === 'relay' || st === 'direct') { if (phone.unseen) { phone.unseen = false; _d7(); } }
};
s.onmessage = function (m) {
if (m.t === 'z') { phoneRebase(); return; }
if (m.t !== 'p' || app.locked) return;
if (!phone.base) phoneRebase();
var st = app.state, _b = {};
if (m.m) {  
_b.rot = _ay(phone.base.rot + m.rot);
_b.fan = phone.base.fan + m.fan;
_b.rock = phone.base.rock + m.rock;
}
if (m.du) _b.u = st.u + m.du;
if (m.dv) _b.v = st.v + m.dv;
if (m.press != null && TTE.WINDOWS[app.win].press) _b.press = m.press * TTE.WINDOWS[app.win].press[1];
app.set(_b, true);
};
_cM(s.state);
}
$('btnPhone').onclick = function () {
_d0('phoneModal');
if (!Z$.Link) return;
if (phoneLinked()) _cM(phone.session.state);
else _iU();
};
$('btnPhoneUnlink').onclick = function () {
if (phone.session) { phone.session.close(); phone.session = null; }
_cM('closed');
$('phonePairing').hidden = false; $('phoneLinked').hidden = true;
_dq();
};
app.hooks = {
redraw: function () { _aG(); }, render: _aw, animateTo: animateTo, goToView: goToView,
geo: function () { return geo; }, last: function () { return last; },
applyCase: function (c) { R.setCase(c); afterCase(); },
afterCase: afterCase, updateNearest: updateNearest, settleSoon: function () { app.settleSoon(); },
setFeedbackView: function (v) { _gD(v); }, setResult: function (t) { _fQ = t || ''; },
caseLong: caseLong, windowButtons: windowButtons, cancelAnim: cancelAnim
};
 
$('btnTheme').onclick = function () {
var cur = document.documentElement.getAttribute('data-theme');
var dark = cur ? cur === 'dark' : _d.matchMedia('(prefers-color-scheme: dark)').matches;
var next = dark ? 'light' : 'dark';
document.documentElement.setAttribute('data-theme', next);
try { localStorage.setItem('renalsim.theme', next); } catch (e) {   }
};
 
Z$.TorsoUI.keys(app);
if (_d.ResizeObserver) new ResizeObserver(function () { _aG(); }).observe($('screen'));
else _d.addEventListener('resize', function () { _aG(); });
try { var conv = localStorage.getItem('renalsim.convention'); if (conv) TTE.setConvention(conv); } catch (e) {   }
document.querySelectorAll('#convSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-conv') === TTE.convention()); });
_b6();
TTE.setPosition('supine');
_gE(true);
_cS();
windowButtons();
 
app.states.ruq = TTE.clampState('ruq', Views.canon('rk-long').state);
app.imgDepth = Views.BY['rk-long'].scoreDepth;
 
(function _jL(i) {
if (i >= Views.LIST.length) return;
Views.health(Views.LIST[i].id);
setTimeout(function () { _jL(i + 1); }, 30);
})(0);
_aw(true);
app.settleSoon();  
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_d) {
'use strict';
if (!_d.document) return;  
var Z$ = _d.Z$, app = _d.RenalApp, Views = Z$.Views, TTE = Z$.TTE, R = Z$.Renal, C = Z$.Coach, Profile = Z$.Profile, H = app.hooks;
function $(id) { return document.getElementById(id); }
function _N(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function _c0(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
function _k(x, d) { var m = Math.pow(10, d || 0); return Math.round(x * m) / m; }
var _Q = $('echo');
var saved = null;  
var _f0 = ['explore', 'acquire', 'measure'];
 
function setMode(m) {
if (_f0.indexOf(m) < 0 || m === app.mode) return;
if (app.frozen) app.unfreeze();
if (app.anim) H.cancelAnim();
var from = app.mode;
if (from === 'explore') saved = R.getCase();
if (from === 'measure') { app.hideCase = false; cal.active = null; _Q.style.cursor = ''; _Q.style.touchAction = ''; }
app.mode = m;
if (m === 'explore') { if (saved) { H.applyCase(saved); saved = null; } H.setFeedbackView(null); H.setResult(''); }
_f0.forEach(function (k) {
var b = $(k + 'Body'); if (b) b.hidden = k !== m;
document.body.classList.toggle('mode-' + k, k === m);
});
document.querySelectorAll('#modeTabs button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-mode') === m); });
if (m === 'acquire') _es(_q.id || _f8());
if (m === 'measure') _f7();
if (m === 'explore') { H.updateNearest(); H.redraw(); }
}
app.setMode = setMode;
document.querySelectorAll('#modeTabs button').forEach(function (b) { b.onclick = function () { setMode(b.getAttribute('data-mode')); }; });
 
var _q = { id: null, hints: 0, shown: false, last: null };
function _eF(id) { var d = Profile.data(); return d.acquire[id] || { best: 0, tries: 0, passes: 0 }; }
function _f8(_dd) {
var ids = Views.PLANES, i = _dd ? ids.indexOf(_dd) : -1, k;
for (k = 1; k <= ids.length; k++) {  
var id = ids[(i + k) % ids.length]; if (!_dd || true) { if (!_eF(id).best) return id; }
}
return ids[(i + 1) % ids.length];
}
function _ei() {
var box = $('acqList'); box.innerHTML = '';
Views.PLANES.forEach(function (id) {
var v = Views.BY[id], a = _eF(id), b = document.createElement('button');
b.type = 'button'; b.className = 'tgt' + (id === _q.id ? ' on' : ''); b.setAttribute('data-target', id); b.setAttribute('aria-pressed', id === _q.id);
b.innerHTML = '<span class="tn">' + _N(v.short) + '</span><span class="ts" title="' + (a.tries ? a.tries + ' tries, best ' + a.best + ' stars' : 'not tried') + '">' + (a.best ? _c0(a.best) : a.tries ? '☆☆☆' : '') + '</span>';
b.onclick = function () { _es(id); };
box.appendChild(b);
});
}
function _es(id) {
var v = Views.BY[id]; if (!v) return;
_q.id = id; _q.hints = 0; _q.shown = false; _q.last = null;
if (app.frozen) app.unfreeze();
if (app.anim) H.cancelAnim();
H.applyCase(v.ref);  
app.setWindow(v.window, TTE.WINDOWS[v.window].home);
$('acqName').textContent = v.name;
$('acqReq').innerHTML = '<b>What counts:</b> ' + _N(C.requirements(v)) + ', all clear of rib and gas shadow.';
$('acqHint').hidden = true; $('acqHint').textContent = '';
$('acqResult').hidden = true; $('acqResult').innerHTML = '';
$('btnAcqHint').textContent = 'Hint';
H.setFeedbackView(v); H.setResult('');
_ei();
}
function _cW(box, headline, lines, cls) {
box.hidden = false; box.className = 'result-box ' + (cls || '');
box.innerHTML = '<div class="rh">' + _N(headline) + '</div>' + lines.map(function (l) { return '<p class="rl ' + l.k + '">' + _N(l.t) + '</p>'; }).join('');
}
function _eE() {
if (app.mode !== 'acquire' || !_q.id) return;
var v = Views.BY[_q.id], st = Object.assign({}, app.state), _cv = _q.hints > 0;
if (_q.shown) {
_cW($('acqResult'), 'You were shown this view', [{ k: 'warn', t: 'A view you were shown does not count. Press the view\'s name above to start it again from the window\'s home position and find it yourself.' }], 'warn');
return;
}
var sc = Views.score(_q.id, st, _cv), _g = C.acquire(v, sc, _cv);
_q.last = { pass: _g.pass, stars: _g.stars };
Profile.update(function (d) {
var a = d.acquire[_q.id] || (d.acquire[_q.id] = { best: 0, tries: 0, passes: 0 });
a.tries++; a.last = _g.stars; if (_g.pass) { a.passes++; a.best = Math.max(a.best || 0, _g.stars); }
});
_cW($('acqResult'), _g.headline, _g.lines.filter(function (l) { return l.k !== 'hint' || !_cv; }).map(function (l) { return l.k === 'hint' ? { k: 'ok', t: l.t } : l; }), _g.pass ? 'pass' : 'fail');
H.setResult((_g.pass ? 'pass ' + _g.stars + ' stars' : 'not yet') + ' — ' + _g.headline + (_cv ? ' (hint used)' : ''));
_ei();
if (_g.pass) $('btnAcqNext').classList.add('primary'); else $('btnAcqNext').classList.remove('primary');
}
function acqHint() {
if (app.mode !== 'acquire') return;
var v = Views.BY[_q.id]; _q.hints++;
var t = C.hintHow(v);
if (_q.hints > 1) t += ' ' + C.hintMove(v, app.state);
$('acqHint').hidden = false; $('acqHint').textContent = t;
$('btnAcqHint').textContent = _q.hints > 1 ? 'Update the hint' : 'More specific hint';
$('acqResult').hidden = true;
}
function _g7() {
if (app.mode !== 'acquire') return;
_q.shown = true; var v = Views.BY[_q.id];
$('acqHint').hidden = false; $('acqHint').textContent = 'This is the standard view. A view you are shown does not count toward your score — press its name above to try it yourself.';
$('acqResult').hidden = true;
H.goToView(_q.id, 1600);
}
$('btnAcqCheck').onclick = _eE;
$('btnAcqHint').onclick = acqHint;
$('btnAcqShow').onclick = _g7;
$('btnAcqNext').onclick = function () { $('btnAcqNext').classList.remove('primary'); _es(_f8(_q.id)); };
document.addEventListener('keydown', function (e) {
if (e.key !== 'Enter' || app.mode !== 'acquire') return;
var tag = e.target && e.target.tagName;
if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'A') return;
e.preventDefault(); _eE();
});
 
var _p = { kind: 'kidney', side: 'right', shape: null, sub: {}, lr: {}, own: false };
var cal = { active: null, slots: {}, hover: null, drag: null };
var _aT = {
kR: { label: 'Right kidney, pole to pole', view: 'rk-long', where: 'long-axis view of the right kidney', verb: 'poles' },
kL: { label: 'Left kidney, pole to pole', view: 'lk-long', where: 'long-axis view of the left kidney', verb: 'poles' },
lat: { label: 'Width, side to side', view: 'bl-trans', where: 'transverse bladder view', verb: 'walls' },
ap: { label: 'Depth, front to back', view: 'bl-trans', where: 'transverse bladder view', verb: 'walls' },
cc: { label: 'Length, head to foot', view: 'bl-sag', where: 'sagittal bladder view', verb: 'ends' }
};
var _gI = ['kR', 'kL', 'lat', 'ap', 'cc'];
function _gu() {
cal.slots = {}; cal.active = null; cal.hover = null; _p.sub = {}; _p.lr = {};
_p.shape = null; _gt();
$('msrResult').hidden = true; $('msrLR').hidden = true;
H.setFeedbackView(null); H.setResult('');
_1();
H.updateNearest();
}
function _f7() { H.applyCase(C.randomCase()); app.hideCase = true; _p.own = false; _gu(); _eT(); }
function _iN() { if (!saved) return; H.applyCase(saved); app.hideCase = false; _p.own = true; _gu(); _eT(); H.redraw(); }
function _eT() {
$('msrCaseNote').textContent = _p.own ? 'You are measuring the case you built in Explore, so its summary is on the screen.' : 'The case is hidden.';
$('btnMsrOwn').setAttribute('aria-pressed', !!_p.own);
}
function _jh(k) {
_p.kind = k; cal.active = null;
$('msrKidney').hidden = k !== 'kidney'; $('msrBladder').hidden = k !== 'bladder';
document.querySelectorAll('#msrKind button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mk') === k); });
$('msrResult').hidden = true;
if (!app.frozen) app.setWindow(k === 'bladder' ? 'pelvis' : (_p.side === 'right' ? 'ruq' : 'luq'));
_1();
}
function _ji(s) {
_p.side = s; cal.active = null; $('msrResult').hidden = true;
document.querySelectorAll('#msrSide button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-ms') === s); });
if (!app.frozen) app.setWindow(s === 'right' ? 'ruq' : 'luq');
app.setKidneySide(s);
_1();
}
document.querySelectorAll('#msrKind button').forEach(function (b) { b.onclick = function () { _jh(b.getAttribute('data-mk')); }; });
document.querySelectorAll('#msrSide button').forEach(function (b) { b.onclick = function () { _ji(b.getAttribute('data-ms')); }; });
$('btnMsrNew').onclick = _f7;
$('btnMsrOwn').onclick = _iN;
document.querySelectorAll('[data-mgo]').forEach(function (b) { b.onclick = function () { if (app.frozen) app.unfreeze(); H.goToView(b.getAttribute('data-mgo'), 1500); }; });
 
(function () {
var box = $('msrShape'); box.innerHTML = '';
C.shapeList().forEach(function (s) {
var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-shape', s.key); b.setAttribute('aria-pressed', 'false');
b.innerHTML = _N(s.name.charAt(0).toUpperCase() + s.name.slice(1)) + '<br><small>' + s.f + '</small>';
b.onclick = function () { _p.shape = s.key; _gt(); _1(); };
box.appendChild(b);
});
})();
function _gt() { document.querySelectorAll('#msrShape button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-shape') === _p.shape); }); }
function _hs() {
[['msrSlotsK', ['kR', 'kL']], ['msrSlotsB', ['lat', 'ap', 'cc']]].forEach(function (g) {
var box = $(g[0]); box.innerHTML = '';
g[1].forEach(function (name) {
var row = document.createElement('div'); row.className = 'slot'; row.id = 'slot-' + name; row.setAttribute('data-slot', name);
row.innerHTML = '<span class="sl">' + _N(_aT[name].label) + '</span><span class="sv" id="msrVal-' + name + '">—</span>' +
'<button type="button" class="btn" id="msrBtn-' + name + '">Measure</button><button type="button" class="btn ghost" id="msrClr-' + name + '" aria-label="Clear this measurement" title="Clear">✕</button>' +
'<span class="sw" id="msrWarn-' + name + '" hidden></span>';
box.appendChild(row);
$('msrBtn-' + name).onclick = function () { arm(name); };
$('msrClr-' + name).onclick = function () { delete cal.slots[name]; if (cal.active === name) cal.hover = null; _1(); H.redraw(); };
});
});
}
_hs();
function arm(name) {
cal.active = name; cal.hover = null; cal.drag = null;
if (!app.frozen) app.freeze();
_1(); H.redraw();
}
function status() {
var s = cal.slots[cal.active], sl = cal.active && _aT[cal.active];
if (!cal.active) return 'Press Measure beside a measurement, then click on the frozen picture.';
if (!app.frozen) return 'Freeze the picture (F) to place the calipers.';
if (!s || s.img !== app.frozen.id || (!s.a && !s.b)) return 'Click one end of the ' + (sl.verb === 'poles' ? 'kidney (a pole)' : sl.verb === 'ends' ? 'bladder (the dome or the neck)' : 'bladder (a wall)') + '.';
if (s.a && !s.b) return 'Now click the other end.';
return 'Drag either end to adjust, or click away from the ends to start again.';
}
function _as(s) { return s && s.a && s.b ? C.dist(s.a, s.b) : null; }
function _1() {
_gI.forEach(function (name) {
var s = cal.slots[name], mm = _as(s), row = $('slot-' + name); if (!row) return;
$('msrVal-' + name).textContent = mm != null ? _k(mm) + ' mm' : '—';
row.classList.toggle('on', cal.active === name);
var w = $('msrWarn-' + name);
if (s && mm != null && s.view !== _aT[name].view) { w.hidden = false; w.textContent = 'This picture is ' + (s.view ? 'closer to the ' + Views.BY[s.view].name.toLowerCase() : 'not a standard view') + ' — measure on the ' + _aT[name].where + '.'; }
else { w.hidden = true; w.textContent = ''; }
});
$('msrStatus').textContent = status();
 
var lat = _as(cal.slots.lat), ap = _as(cal.slots.ap), cc = _as(cal.slots.cc), est = $('msrEst');
if (lat != null && ap != null && cc != null && _p.shape) {
var f = R.K.BLADDER.shapes[_p.shape].f; est.textContent = 'Estimate: ' + _k(lat) + ' × ' + _k(ap) + ' × ' + _k(cc) + ' mm × ' + f + ' = ' + _k(lat * ap * cc * f / 1000) + ' mL';
} else est.textContent = 'Estimate: measure all three diameters and choose the shape.';
$('btnMsrSubmitB').disabled = !(lat != null && ap != null && cc != null && _p.shape);
$('btnMsrSubmitK').disabled = _as(cal.slots[_p.side === 'right' ? 'kR' : 'kL']) == null;
_Q.style.cursor = cal.active && app.frozen && app.mode === 'measure' ? 'crosshair' : '';
_Q.style.touchAction = cal.active && app.frozen && app.mode === 'measure' ? 'none' : '';
}
app.measureState = function () { return { kind: _p.kind, side: _p.side, shape: _p.shape, active: cal.active, slots: JSON.parse(JSON.stringify(cal.slots, function (k, v) { return k === 'fr' ? undefined : v; })) }; };
 
function _gO(e) {
var g = H.geo(), _cR = _Q.getBoundingClientRect(); if (!g) return null;
return [(e.clientX - _cR.left - g.ax) / g.s, (e.clientY - _cR.top - g.ay) / g.s];
}
function _b4(p, g) { return [g.ax + p[0] * g.s, g.ay + p[1] * g.s]; }
function near(p, q, g) { var a = _b4(p, g), b = _b4(q, g); return Math.hypot(a[0] - b[0], a[1] - b[1]); }
function _fd(name) {
var s = cal.slots[name]; if (!s || !s.a || !s.b) return;
var nv = Views.nearestPose(app.frozen.pose); s.view = nv.view ? nv.view.id : null;
s.fr = app.frozen; s.mm = C.dist(s.a, s.b);
}
_Q.addEventListener('pointerdown', function (e) {
if (app.mode !== 'measure' || !app.frozen || !cal.active) return;
var p = _gO(e), g = H.geo(); if (!p || !g) return;
var s = cal.slots[cal.active];
if (s && s.img === app.frozen.id && s.a && s.b) {  
var _ci = near(p, s.a, g), _cj = near(p, s.b, g);
if (Math.min(_ci, _cj) <= 16) { cal.drag = _ci <= _cj ? 'a' : 'b'; _Q.setPointerCapture(e.pointerId); e.preventDefault(); return; }
cal.slots[cal.active] = s = { img: app.frozen.id, a: p, b: null }; cal.hover = p;
} else if (s && s.img === app.frozen.id && s.a && !s.b) { s.b = p; _fd(cal.active); cal.hover = null; }
else { cal.slots[cal.active] = { img: app.frozen.id, a: p, b: null }; cal.hover = p; }
e.preventDefault(); _1(); H.redraw();
});
_Q.addEventListener('pointermove', function (e) {
if (app.mode !== 'measure' || !app.frozen || !cal.active) return;
var s = cal.slots[cal.active], p = _gO(e); if (!p) return;
if (cal.drag && s) { s[cal.drag] = p; _fd(cal.active); _1(); H.redraw(); }
else if (s && s.img === app.frozen.id && s.a && !s.b) { cal.hover = p; H.redraw(); }
});
function _e9(e) { if (cal.drag) { cal.drag = null; try { _Q.releasePointerCapture(e.pointerId); } catch (x) {   } _1(); } }
_Q.addEventListener('pointerup', _e9); _Q.addEventListener('pointercancel', _e9);
app.overlay = function (ctx, g) {
if (app.mode !== 'measure' || !app.frozen || !g) return;
_gI.forEach(function (name) {
var s = cal.slots[name]; if (!s || s.img !== app.frozen.id || !s.a) return;
var on = name === cal.active, col = on ? '#f2ae2e' : '#7fe0ff', a = _b4(s.a, g), b = s.b ? _b4(s.b, g) : (on && cal.hover ? _b4(cal.hover, g) : null);
ctx.save(); ctx.lineWidth = 1.6; ctx.strokeStyle = col; ctx.fillStyle = col;
if (b) {
ctx.setLineDash(s.b ? [] : [5, 4]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
var mm = s.b ? C.dist(s.a, s.b) : C.dist(s.a, cal.hover), _aj = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
var _4 = _aj + Math.sin(ang) * 12, _gT = my - Math.cos(ang) * 12;
ctx.font = '600 12px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(_k(mm) + ' mm', _4, _gT); ctx.fillStyle = col; ctx.fillText(_k(mm) + ' mm', _4, _gT);
}
[a, s.b ? b : null].forEach(function (q) {
if (!q) return;
ctx.lineWidth = 1.6; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], 5, 0, Math.PI * 2); ctx.stroke();
ctx.beginPath(); ctx.moveTo(q[0] - 9, q[1]); ctx.lineTo(q[0] + 9, q[1]); ctx.moveTo(q[0], q[1] - 9); ctx.lineTo(q[0], q[1] + 9); ctx.stroke();
});
ctx.restore();
});
};
 
var _g5 = app.unfreeze;
app.unfreeze = function () { _g5(); if (app.mode === 'measure') _1(); };
var _g4 = app.freeze;
app.freeze = function () { _g4(); if (app.mode === 'measure') _1(); };
 
function _eR(key, passed, _hN) {
Profile.update(function (d) {
var m = d.measure || (d.measure = { n: 0, passed: 0, best: null, last: null }), _b = m[key] || (m[key] = { n: 0, passed: 0, last: null });
_b.n++; if (passed) _b.passed++; _b.last = _hN; m.n = (m.n || 0) + 1; if (passed) m.passed = (m.passed || 0) + 1;
});
}
$('btnMsrSubmitK').onclick = function () {
var side = _p.side, name = side === 'right' ? 'kR' : 'kL', s = cal.slots[name], mm = _as(s); if (mm == null) return;
var design = R.getCase()[side].length, img = C.kidneyImage(s.fr, side), _g = C.scoreKidney(side, design, mm, img);
if (s.view !== _aT[name].view) _g.lines.push({ k: 'warn', t: 'You measured on a picture that is not the standard long-axis view of this kidney (' + (s.view ? 'it is closer to the ' + Views.BY[s.view].name.toLowerCase() : 'it is not a standard view') + '), which is why the length can be wrong.' });
_p.sub[side] = { mm: mm, design: design };
_eR('kidney', _g.pass, _g.err * 100);
_cW($('msrResult'), (_g.pass ? 'Within ±10 %' : 'Outside ±10 %') + ' — ' + (side === 'right' ? 'right' : 'left') + ' kidney', _g.lines, _g.pass ? 'pass' : 'fail');
H.setResult('kidney length ' + side + ': measured ' + _k(mm) + ' mm, truth ' + design + ' mm, ' + (_g.pass ? 'pass' : 'outside tolerance'));
var both = _p.sub.right && _p.sub.left;
if (both) {
var lr = C.lrCompare(_p.sub.right.mm, _p.sub.left.mm), td = Math.abs(_p.sub.right.design - _p.sub.left.design);
$('msrLR').hidden = false; $('msrLR').className = 'result-box ' + (lr.flag ? 'warn' : '');
$('msrLR').innerHTML = '<div class="rh">Right against left</div><p class="rl ' + (lr.flag ? 'warn' : 'ok') + '">' + _N(lr.text) + '</p><p class="rl ok">In this case the true difference is ' + td + ' mm' + (td > C.TOL.lr ? ' — the flag was warranted.' : ' — no flag was warranted.') + '</p>';
} else { $('msrLR').hidden = false; $('msrLR').className = 'result-box'; $('msrLR').innerHTML = '<p class="rl ok">Measure the ' + (side === 'right' ? 'left' : 'right') + ' kidney too: a difference over ' + C.TOL.lr + ' mm between the two is flagged.</p>'; }
};
$('btnMsrSubmitB').onclick = function () {
var D = { lat: _as(cal.slots.lat), ap: _as(cal.slots.ap), cc: _as(cal.slots.cc) }; if (D.lat == null || D.ap == null || D.cc == null || !_p.shape) return;
var _g = C.scoreBladder(D, _p.shape, R.bladder());
['lat', 'ap', 'cc'].forEach(function (k) { var s = cal.slots[k]; if (s && s.view !== _aT[k].view) _g.lines.push({ k: 'warn', t: _aT[k].label + ' was measured on a picture that is not the ' + _aT[k].where + ' (' + (s.view ? 'it is closer to the ' + Views.BY[s.view].name.toLowerCase() : 'it is not a standard view') + ').' }); });
_eR('bladder', _g.pass, _g.err * 100);
_cW($('msrResult'), (_g.pass ? 'Within ±20 %' : 'Outside ±20 %') + ' — bladder volume', _g.lines, _g.pass ? 'pass' : 'fail');
H.setResult('bladder volume: estimate ' + _k(_g.est) + ' mL, counted ' + _k(_g.truth) + ' mL, shape ' + _p.shape + ', ' + (_g.pass ? 'pass' : 'outside tolerance'));
$('msrLR').hidden = true;
};
 
_ei();
_1();
})(typeof window !== 'undefined' ? window : globalThis);

