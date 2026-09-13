/* Renal-GU POCUS Simulator — © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
(function (_l) {
'use strict';
var Z$ = _l.Z$ || (_l.Z$ = {});
Z$.ENGINE = { version: '2026-09-12.3', files: ['vec', 'anatomy', 'body', 'echo', 'tte'], since: '' };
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
norm: function (a) { var _f = V.len(a) || 1; return [a[0] / _f, a[1] / _f, a[2] / _f]; },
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
var e1 = V.norm(a), e2 = V.perp(hint, e1), _eu = V.cross(e1, e2);
return [e1, e2, _eu];
},
DEG: Math.PI / 180
};
Z$.V = V;
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, V = Z$.V;
 
var U = V.norm([0.576, 0.754, -0.314]);  
var LH = V.norm(V.cross([0, 0, -1], U));  
var TH = V.cross(LH, U);  
function H(a, _f, h) { return [a * U[0] + _f * LH[0] + h * TH[0], a * U[1] + _f * LH[1] + h * TH[1], a * U[2] + _f * LH[2] + h * TH[2]]; }
function Hd(a, _f, h) { return V.norm(H(a, _f, h)); }
 
function _1(c, _et, e1, r) {  
var _G = V.norm(_et), _8 = V.perp(e1, _G), _a9 = V.cross(_G, _8);
return { t: 'E', c: c, ax: [_G, _8, _a9], r: r, br: Math.max(r[0], r[1], r[2]) };
}
function _aQ(E, w) { return _1(E.c, E.ax[0], E.ax[1], [E.r[0] + w, E.r[1] + w, E.r[2] + w]); }
function _M(pts, rads) {  
var segs = [], i, _r = [1e9, 1e9, 1e9], _y = [-1e9, -1e9, -1e9];
for (i = 0; i < pts.length - 1; i++) {
var a = pts[i], b = pts[i + 1], d = V.sub(b, a), L2 = V.dot(d, d);
var mid = V.lerp(a, b, 0.5), _A = Math.max(rads[i], rads[i + 1]);
segs.push({ a: a, d: d, L2: L2, r0: rads[i], r1: rads[i + 1], m: mid, br: Math.sqrt(L2) / 2 + _A });
}
pts.forEach(function (p, k) { for (var _e = 0; _e < 3; _e++) { _r[_e] = Math.min(_r[_e], p[_e] - rads[k]); _y[_e] = Math.max(_y[_e], p[_e] + rads[k]); } });
var c = V.lerp(_r, _y, 0.5);
return { t: 'T', pts: pts, rads: rads, segs: segs, c: c, br: V.len(V.sub(_y, _r)) / 2 };
}
function _fJ(T, w) { return _M(T.pts, T.rads.map(function (r) { return r + w; })); }
 
function spline(_P, n) {
var out = [], i, k;
for (i = 0; i < _P.length - 1; i++) {
var _J = _P[Math.max(0, i - 1)], _cj = _P[i], _ck = _P[i + 1], _a1 = _P[Math.min(_P.length - 1, i + 2)];
for (k = 0; k < n; k++) {
var t = k / n, _dT = t * t, _fB = _dT * t, _c = [];
for (var _e = 0; _e < 3; _e++) {
_c[_e] = 0.5 * ((2 * _cj[_e]) + (-_J[_e] + _ck[_e]) * t + (2 * _J[_e] - 5 * _cj[_e] + 4 * _ck[_e] - _a1[_e]) * _dT + (-_J[_e] + 3 * _cj[_e] - 3 * _ck[_e] + _a1[_e]) * _fB);
}
out.push(_c);
}
}
out.push(_P[_P.length - 1]);
return out;
}
function _aG(E, x, y, z) {
var _b = x - E.c[0], _d = y - E.c[1], _i = z - E.c[2], a = E.ax;
var _R = (_b * a[0][0] + _d * a[0][1] + _i * a[0][2]) / E.r[0];
var _S = (_b * a[1][0] + _d * a[1][1] + _i * a[1][2]) / E.r[1];
var _I = (_b * a[2][0] + _d * a[2][1] + _i * a[2][2]) / E.r[2];
return _R * _R + _S * _S + _I * _I <= 1;
}
function _eM(T, x, y, z) {
var s = T.segs;
for (var i = 0; i < s.length; i++) {
var g = s[i], _ag = x - g.m[0], _ah = y - g.m[1], _ai = z - g.m[2];
if (_ag * _ag + _ah * _ah + _ai * _ai > g.br * g.br) continue;
var px = x - g.a[0], _h = y - g.a[1], _C = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _C * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _q = px - g.d[0] * t, _w = _h - g.d[1] * t, _x = _C - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
if (_q * _q + _w * _w + _x * _x <= r * r) return true;
}
return false;
}
function inside(S, x, y, z) { return S.t === 'E' ? _aG(S, x, y, z) : _eM(S, x, y, z); }
function _fI(T, x, y, z) {
var s = T.segs, _k = 1e9;
for (var i = 0; i < s.length; i++) {
var g = s[i], _ag = x - g.m[0], _ah = y - g.m[1], _ai = z - g.m[2];
if (_ag * _ag + _ah * _ah + _ai * _ai > g.br * g.br) continue;
var px = x - g.a[0], _h = y - g.a[1], _C = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _C * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _q = px - g.d[0] * t, _w = _h - g.d[1] * t, _x = _C - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
var d = Math.sqrt(_q * _q + _w * _w + _x * _x) - r;
if (d < _k) _k = d;
}
return _k;
}
 
var M = [0, 0, 0];
var APEX = H(82, 0, 0);
var MV_RIDGE = Hd(0, 0.5, 0.866);  
var A0 = H(-3, -12, 19);  
var AR = Hd(-0.196, -0.63, 0.75);  
var TVC = H(6, -46, -2);  
var PVC = H(11, -2, 43);  
var LA_C = H(-26, -2, 14), RA_C = H(-8, -26, -2);
var SVC_J = H(-11, -28, 15), SVC_U = V.add(SVC_J, [-4, -5, 40]), _fR = V.add(SVC_J, [-6, -8, 80]);
var IVC_J = H(-8, -27, -19), IVC_D = V.add(IVC_J, [0, -14, -30]), _eN = V.add(IVC_J, [2, -30, -70]);
var _a2 = V.norm([0.3, -0.55, 0.78]);
var PA_BIF = V.add(PVC, V.mul(_a2, 34));
 
var parts = [];
function _n(_c) { _c.i = parts.length; parts.push(_c); return _c; }
 
 
var _el = V.lerp(TVC, IVC_J, 0.38);
_n({ sid: 'CS', cav: _M([H(4, 24, -4), H(1, 14, -14), H(-1, 2, -18), _el], [4, 4.2, 4.2, 4.5]), w: 1.3, conn: ['RA'] });
 
var _bM = [V.add(A0, V.mul(AR, -6)), A0, V.add(A0, V.mul(AR, 10)), V.add(A0, V.mul(AR, 23)),
[-27, 28, 62], [-22, 20, 86], [-8, 0, 99], [5, -25, 101], [7, -45, 88], [-1, -56, 64],
[-7, -58, 20], [-6, -57, -40], [-4, -46, -95], [-10, -29, -130], [-12, -28, -165], [-12, -28, -215]];
var _ba = [9.5, 11.5, 15.5, 12.8, 14, 13.5, 13, 12.5, 12, 11.5, 11, 11, 11, 10.5, 10, 9.5];
var _ap = spline(_bM, 6), _aw = [];
(function () {  
var n = 6;
for (var i = 0; i < _ap.length; i++) { var k = Math.min(_bM.length - 1, Math.floor(i / n)), f = (i % n) / n; _aw.push(k >= _bM.length - 1 ? _ba[k] : _ba[k] + (_ba[k + 1] - _ba[k]) * f); }
})();
 
function sub(pts, r, i0, _da) { return _M(pts.slice(i0, _da + 1), r.slice(i0, _da + 1)); }
var _eb = sub(_ap, _aw, 0, 18), _d9 = sub(_ap, _aw, 18, 30), _d8 = sub(_ap, _aw, 30, 54), _ea = sub(_ap, _aw, 54, _ap.length - 1);
_n({ sid: 'AOROOT', cav: _eb, w: 2.2, conn: ['LVOT', 'AOASC'] });
_n({ sid: 'AOASC', cav: _d9, w: 2.2, conn: ['AOROOT', 'ARCH'] });
_n({ sid: 'ARCH', cav: _d8, w: 2.2, conn: ['AOASC', 'DAO'] });
_n({ sid: 'DAO', cav: _ea, w: 2.4, conn: ['ARCH'] });
 
var _fQ = H(20, -24, 18);
_n({ sid: 'MPA', cav: _M([V.add(PVC, V.mul(_a2, -4)), PVC, V.add(PVC, V.mul(_a2, 18)), PA_BIF], [10.5, 11, 12.5, 12]), w: 2, conn: ['RVOT', 'RPA', 'LPA'] });
_n({ sid: 'RPA', cav: _M(spline([PA_BIF, [-4, -12, 64], [-28, -17, 61], [-52, -16, 57]], 4), [9, 8.5, 8, 7.5, 7.5, 7.5, 7.5, 7, 7, 7, 7, 7, 7]), w: 1.8, conn: ['MPA'] });
_n({ sid: 'LPA', cav: _M(spline([PA_BIF, [38, -12, 62], [52, -28, 52]], 4), [9, 8.5, 8, 8, 7.5, 7.5, 7, 7, 7]), w: 1.8, conn: ['MPA'] });
 
 
_n({ sid: 'IVC', cav: _M([V.add(IVC_J, [0, 0, 4]), IVC_J, IVC_D, _eN, [-36, -20, -120], [-38, -18, -165], [-38, -18, -215]], [9.5, 10, 10, 9.5, 9.5, 9, 9]), w: 1.6, conn: ['RA'] });
 
function vein(sid, a, _f, h, d, len) {
var dir = V.norm(d), _c = V.add(H(a, _f, h), V.mul(dir, 11)), e = V.add(_c, V.mul(dir, len));
return _n({ sid: sid, cav: _M([_c, V.add(_c, V.mul(dir, len * 0.5)), e], [7, 6.5, 6]), w: 1.4, conn: ['LA'] });
}
vein('LUPV', -30, 19, 16, V.add(V.mul(U, -0.3), V.add(V.mul(LH, 0.8), V.mul(TH, 0.5))), 32);
vein('LLPV', -32, 20, -6, V.add(V.mul(U, -0.35), V.add(V.mul(LH, 0.85), V.mul(TH, -0.3))), 30);
vein('RUPV', -34, -12, 16, V.add(V.mul(U, -0.7), V.add(V.mul(LH, -0.55), V.mul(TH, 0.35))), 32);
vein('RLPV', -36, -10, -6, V.add(V.mul(U, -0.75), V.add(V.mul(LH, -0.5), V.mul(TH, -0.3))), 30);
var _dh = Hd(0.8, 0.12, 0.6), _eP = V.add(H(-12, 6, 20), V.mul(_dh, 10));
 
 
 
var _dK = _1(H(28, -33, 6), U, LH, [46, 31, 29]);
 
_n({ sid: 'LVOT', cav: _M([H(15, -8, 10), H(7, -10, 14), V.add(A0, V.mul(AR, -5))], [9, 10, 10]), w: 2.5, conn: ['LV', 'AOROOT'] });
_n({ sid: 'RVOT', cav: _M(spline([H(18, -28, 10), H(16, -24, 20), H(14, -17, 30), V.add(PVC, V.mul(_a2, -4))], 5),
[30, 28, 26, 24, 22, 20.5, 19, 18, 17, 16, 15, 14.4, 13.8, 13.2, 12.6, 12]), w: 4.5, conn: ['RV', 'MPA'] });
 
_n({ sid: 'LAFUN', cav: _M([LA_C, H(-2, 1, 0)], [16, 14]), w: 2.5, conn: ['LA', 'LV'], clip: { p: [0, 0, 0], n: V.mul(U, -1) } });
_n({ sid: 'RAFUN', cav: _M([RA_C, TVC], [15, 14]), w: 2.5, conn: ['RA', 'RV'], clip: { p: TVC, n: V.mul(U, -1) } });
 
var _dl = _1(H(30, 0, 0), U, LH, [52, 24, 24]);
var _cd = _1(H(30, 0, 0), U, LH, [61, 33, 33]);
_n({ sid: 'LV', cav: _dl, out: _cd, conn: ['LAFUN', 'LVOT'], clip: { p: [0, 0, 0], n: U }, wallSid: 'LVMYO' });
_n({ sid: 'RV', cav: _dK, out: _aQ(_dK, 4.5), conn: ['RAFUN', 'RVOT'], clip: { p: TVC, n: U }, wallSid: 'RVMYO' });
 
var _eO = _1(LA_C, U, LH, [17, 22, 22]);
_n({ sid: 'LA', cav: _eO, w: 2.5, conn: ['LAFUN', 'LAA', 'LUPV', 'LLPV', 'RUPV', 'RLPV'] });
var _fg = _1(RA_C, U, LH, [14, 15, 19]);
_n({ sid: 'RA', cav: _fg, w: 2.5, conn: ['RAFUN', 'SVC', 'IVC'] });
 
var bySid = {};
parts.forEach(function (p) { bySid[p.sid] = p; });
parts.forEach(function (p) {
if (!p.out) { p.out = p.cav.t === 'E' ? _aQ(p.cav, p.w) : _fJ(p.cav, p.w); if (p.cav.t === 'T') p.tubeW = p.w; }
p.connMask = 0;
p.conn.forEach(function (s) { if (bySid[s]) p.connMask |= (1 << bySid[s].i); });
p.connMask |= (1 << p.i);
p.c = p.out.c; p.br = p.out.br;
});
 
var paps = [
{ sid: 'PAPAL', e: _1(H(52, 11, 11), U, LH, [13, 6.5, 6.5]) },  
{ sid: 'PAPPM', e: _1(H(50, -6, -14), U, LH, [13, 6.5, 6.5]) }  
];
 
function av(sid, c, ax, R, _em) {  
var a = V.norm(ax), e1 = V.perp(_em, a), e2 = V.cross(a, e1);
return { sid: sid, kind: 'semi', c: c, a: a, e1: e1, e2: e2, R: R, br: R + 8 };
}
function _cF(sid, c, n, _fk, Rv, Rw, dome) {  
var a = V.norm(n), e1 = V.perp(_fk, a), e2 = V.cross(a, e1);
return { sid: sid, kind: 'av', c: c, a: a, e1: e1, e2: e2, Rv: Rv, Rw: Rw, dome: dome, br: Math.max(Rv, Rw) + 8 };
}
var valves = [
_cF('MV', [0, 0, 0], U, MV_RIDGE, 17, 13, 9),
_cF('TV', TVC, Hd(1, 0.15, -0.1), Hd(0, 0.2, 1), 14, 12, 5),
av('AV', A0, AR, 11.5, Hd(0.8, -0.4, 0)),  
av('PV', PVC, _a2, 11, V.mul(U, -1))
];
 
var _fm = { RV: 1, RA: 1, RAFUN: 1, MPA: 1 };
var _fl = { RVOT: 1 };
var MAT = { BG: 0, BLOOD: 1, MYO: 2, WALL: 3, VALVE: 4, PERI: 5, PAP: 6, LIVER: 7 };
var _eU = _aQ(_dl, 6);
parts.forEach(function (p) { p.rs = !!_fm[p.sid]; p.ro = !!_fl[p.sid]; });
var LIVER = _1([-55, 15, -115], [1, 0, 0], [0, 1, 0], [85, 70, 55]);
var _e6 = _aQ(_cd, 3.5), _e7 = _aQ(parts[bySid.RV.i].out, 1.5);
function _fL(v, x, y, z) {
var _b = x - v.c[0], _d = y - v.c[1], _i = z - v.c[2];
var ax = _b * v.a[0] + _d * v.a[1] + _i * v.a[2];
if (ax < -4 || ax > 9) return false;
var p = _b * v.e1[0] + _d * v.e1[1] + _i * v.e1[2], _j = _b * v.e2[0] + _d * v.e2[1] + _i * v.e2[2];
if (v.kind === 'av') {
var _A = (p / v.Rv) * (p / v.Rv) + (_j / v.Rw) * (_j / v.Rw);
if (_A > 1.12) return false;
if (_A > 0.86 && ax > -2.5 && ax < 2.5) return true;  
if (_A > 1) return false;
var s = v.dome * (1 - Math.abs(_j) / v.Rw * 1.0);  
return Math.abs(ax - s * Math.sqrt(Math.max(0, 1 - (p / v.Rv) * (p / v.Rv)))) < 1.3;
}
var r = Math.sqrt(p * p + _j * _j), f = r / v.R;
if (f > 1.08) return false;
if (f > 0.94 && ax > -4 && ax < 3) return true;  
if (f > 1) return false;
var surf = 2 - 6 * f * f;
if (Math.abs(ax - surf) < 1.0) return true;  
if (ax >= -2.2 && ax <= 2.2) {  
var ang = Math.atan2(_j, p), k;
for (k = 0; k < 3; k++) {
var th = Math.PI / 3 + k * 2 * Math.PI / 3, _V = Math.abs(-Math.sin(th) * p + Math.cos(th) * _j);
if (_V < 1.1 && (Math.cos(th) * p + Math.sin(th) * _j) > 0) return true;
}
}
return false;
}
var SIDS = [], SIDX = {};
function _L(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
_L('BG');
parts.forEach(function (p) { p.sidI = _L(p.sid); p.wallI = _L(p.wallSid || 'WALL'); });
_L('IVS'); paps.forEach(function (p) { p.sidI = _L(p.sid); });
valves.forEach(function (v) { v.sidI = _L(v.sid); });
_L('PERI'); _L('LIVER');
var IVS_I = SIDX.IVS, _fp = parts[bySid.RV.i].out;
function near(_c, x, y, z) { var _b = x - _c.c[0], _d = y - _c.c[1], _i = z - _c.c[2]; return _b * _b + _d * _d + _i * _i <= _c.br * _c.br; }
function _cN(p, x, y, z) { var c = p.clip; return !c || ((x - c.p[0]) * c.n[0] + (y - c.p[1]) * c.n[1] + (z - c.p[2]) * c.n[2]) >= 0; }
function classify(x, y, z, _av) {
var i, n, v, p;
if (_aU) { var _aT = _aU(x, y, z); if (_aT) return _aT; }  
var _dY = _av ? _av.valves : valves;
for (i = 0; i < _dY.length; i++) { v = _dY[i]; if (near(v, x, y, z) && _fL(v, x, y, z)) return MAT.VALVE * 256 + v.sidI; }
var _cn = _av ? _av.parts : parts, _bz = 0, firstShell = -1;
for (i = 0, n = _cn.length; i < n; i++) {
p = _cn[i];
if (!near(p, x, y, z) || !_cN(p, x, y, z)) continue;  
if (p.rs && _aG(_cd, x, y, z)) continue;
if (p.ro && _aG(_eU, x, y, z)) continue;
var _b7;
if (p.cav.t === 'T' && p.tubeW != null) { var td = _fI(p.cav, x, y, z); if (td > p.tubeW) continue; _b7 = td <= 0; }
else { if (!inside(p.out, x, y, z)) continue; _b7 = inside(p.cav, x, y, z); }
if (_b7) {
if ((_bz & ~p.connMask) === 0) {
if (p.sid === 'LV') { for (var k = 0; k < paps.length; k++) if (_aG(paps[k].e, x, y, z)) return MAT.PAP * 256 + paps[k].sidI; }
return MAT.BLOOD * 256 + p.sidI;
}
break;
}
_bz |= (1 << p.i);
if (firstShell < 0) firstShell = i;
}
if (firstShell >= 0 || i < n) {
var _a0 = _cn[firstShell >= 0 ? firstShell : i];
if (_a0.sid === 'LV') return MAT.MYO * 256 + (inside(_fp, x, y, z) ? IVS_I : _a0.wallI);
if (_a0.sid === 'RV') return MAT.MYO * 256 + _a0.wallI;
return MAT.WALL * 256 + _a0.wallI;
}
if (_aG(_e6, x, y, z) && ((x) * U[0] + y * U[1] + z * U[2]) > -2) return MAT.PERI * 256 + SIDX.PERI;
if (inside(_e7, x, y, z) && _cN(parts[bySid.RV.i], x, y, z)) return MAT.PERI * 256 + SIDX.PERI;
if (_aN) return _aN(x, y, z, true);  
if (_aG(LIVER, x, y, z)) return MAT.LIVER * 256 + SIDX.LIVER;
return 0;
}
var _aN = null, _aU = null;
function setBackground(_H) { _aN = _H; }
function setForeground(_H) { _aU = _H; }
var _eB = -72;  
function blocking(x, y, z) {
if (_aU) { var _aT = _aU(x, y, z); if (_aT) return _aT >> 8; }
var m = z > _eB ? classify(x, y, z) >> 8 : (_aN ? _aN(x, y, z, true) >> 8 : 0);
return m === MAT.AIR || m === MAT.BONE ? m : 0;
}
 
function cull(_c, _cg, pad) {
pad = pad || 0;
function _cZ(s) { return Math.abs((s.c[0] - _c[0]) * _cg[0] + (s.c[1] - _c[1]) * _cg[1] + (s.c[2] - _c[2]) * _cg[2]) <= s.br + pad; }
return { parts: parts.filter(_cZ), valves: valves.filter(_cZ) };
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
SVC_J: SVC_J, SVC_U: SVC_U, IVC_J: IVC_J, IVC_D: IVC_D, LAA: V.add(_eP, V.mul(_dh, 14)), MV_RIDGE: MV_RIDGE },
aorta: { pts: _ap, r: _aw }
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, V = Z$.V, A = Z$.Anatomy, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
 
MAT.AIR = 8; MAT.BONE = 9; MAT.SOFT = 10; MAT.DIAPH = 11; MAT.SHADOW = 12;
MAT.FLUID = 13; MAT.FLUIDB = 14; MAT.SOLID = 15; MAT.PANC = 16; MAT.GBRIGHT = 17; MAT.GDARK = 18;
MAT.FATR = 19; MAT.MUSCLE = 20; MAT.FAT = 21;
MAT.RFAT = 22;  
MAT.KCORTEX = 23; MAT.KSINUS = 24; MAT.SPLEEN = 25; MAT.PFAT = 26; MAT.UTERUS = 27; MAT.PROST = 28;  
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var _eI = sid('SKIN'), _eF = sid('FAT'), _eG = sid('MUSCLE'), _bq = sid('RIB'),
_c9 = sid('STERNUM'), _c6 = sid('LUNG'), _c2 = sid('DIAPHRAGM'), _c3 = sid('HEPV'),
_eH = sid('SHADOW'), _b6 = sid('SOFT'), _c8 = sid('SPINE'),
_b5 = sid('RFAT'), I_LTIP = sid('LTIP'), _b4 = sid('PUBIS'), _c4 = sid('ILIUM'), _c7 = sid('SACRUM');
var _c5 = SIDX.LIVER;
 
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
var _X = [0, 0], _dz = 'supine';
function setPosition(p) { _dz = p || 'supine'; _X = [0, 0]; }
function position() { return _dz; }
 
function by(z) {  
if (z >= P.taperZ[0]) return P.BY;
if (z <= P.taperZ[1]) return P.taperBY;
return P.BY + (P.taperBY - P.BY) * (P.taperZ[0] - z) / (P.taperZ[0] - P.taperZ[1]);
}
function _ei(z) { return (z < P.taperZ[0] && z > P.taperZ[1]) ? (P.BY - P.taperBY) / (P.taperZ[0] - P.taperZ[1]) : 0; }
function skinY(x, z) {  
var _j = (x - P.X0) / P.AX; if (Math.abs(_j) >= 0.995) return null;
return P.YC + by(z == null ? 0 : z) * Math.sqrt(1 - _j * _j);
}
 
function _b8(_b, _d, z) {
var b = by(z), _bm = 2 * _b / (P.AX * P.AX), _bn = 2 * _d / (b * b), _bo = -2 * _d * _d / (b * b * b) * _ei(z);
return V.norm([-_bm, -_bn, -_bo]);
}
function inwardN(x) { return _b8(x - P.X0, skinY(x, 0) - P.YC, 0); }
function phiOf(_b, _d, z) { return Math.atan2(_b / P.AX, _d / by(z)); }  
function surfaceAt(phi, z) {  
var b = by(z), _b = P.AX * Math.sin(phi), _d = b * Math.cos(phi);
return { p: [P.X0 + _b - _X[0], P.YC + _d - _X[1], z], n: _b8(_b, _d, z), t: [0, 0, 1], phi: phi };
}
function surface(u, v, W) {
if (v < P.zPubis) return null;
if (!W || !W.side || W.side === 'front') {
var y = skinY(u, v); if (y == null) return null;
return { p: [u - _X[0], y - _X[1], v], n: _b8(u - P.X0, y - P.YC, v), t: [0, 0, 1], phi: phiOf(u - P.X0, y - P.YC, v) };
}
var phi = W.phi0 * V.DEG, _fs = W.side === 'left' ? -1 : 1, s = 0, step = 1, b = by(v);
var arc = Math.abs(u), dir = (u >= 0 ? 1 : -1) * _fs;
while (s < arc) {  
var r = Math.hypot(P.AX * Math.cos(phi), b * Math.sin(phi)), _cQ = Math.min(step, arc - s);
phi += dir * _cQ / r; s += _cQ;
}
return surfaceAt(phi, v);
}
function costalMargin(_b) { return P.xiphoid - P.costalSlope * Math.abs(_b); }
function _a6(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
function diaZ(_b) {  
var t = _b - P.diaPeak;
return P.diaBase + P.diaRise * Math.exp(-t * t / P.diaWidth);
}
 
function diaZ2(_b, _d) {
var lat = (Math.abs(_b) - P.diaLatFrom) / (P.AX - P.diaLatFrom);
var _e8 = (-_d / P.BY - P.diaPostFrom) / (1 - P.diaPostFrom);
var _er = Math.max(P.diaLatDrop * _a6(lat), P.diaPostDrop * _a6(_e8));
return diaZ(_b) - _er;
}
 
function spineFront(z) {
var _cA = P.lumbarZ[0], _d5 = P.lumbarZ[1];
if (z >= _cA) return P.spineFront; if (z <= _d5) return P.lumbarFront;
return P.spineFront + (P.lumbarFront - P.spineFront) * (_cA - z) / (_cA - _d5);
}
function _fx(z) { return z < P.lumbarZ[1] ? P.lumbarHalf : z > P.lumbarZ[0] ? P.spineHalf : P.spineHalf + (P.lumbarHalf - P.spineHalf) * (P.lumbarZ[0] - z) / (P.lumbarZ[0] - P.lumbarZ[1]); }
function sacrumFront(z) {  
var f = (P.sacrumTop - z) / (P.sacrumTop - P.zPubis); f = f < 0 ? 0 : f > 1 ? 1 : f;
return P.lumbarFront - P.sacrumDrop * Math.pow(f, 1.5);
}
function _db(b, x, y, z) { return x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1] && y >= b.y; }
function _cR(E, x, y) {
var c = E.c, r = E.r;
var t = 1 - ((x - c[0]) / r[0]) * ((x - c[0]) / r[0]) - ((y - c[1]) / r[1]) * ((y - c[1]) / r[1]);
return t <= 0 ? -1e9 : c[2] + r[2] * Math.sqrt(t);
}
function liverTopZ(x, y) { return Math.max(_cR(P.liver, x, y), _cR(P.liverR2, x, y)); }  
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
var _df = A.L.IVC_J, _de = A.L.IVC_D, _bp = V.lerp(_df, _de, 0.6);
var _c0 = V.norm(V.sub(_de, _df));
var _c1 = V.perp([1, 0, 0], _c0);  
var _eD = V.norm(V.cross(_c0, _c1));  
function _b2(a, b, len) {
return V.add(_bp, V.mul(V.norm(V.add(V.mul(_c1, a), V.mul(_eD, b))), len));
}
var _b3 = [[_bp, _b2(-1, 0.3, 66)],  
[_bp, _b2(-0.4, -0.92, 58)],  
[_bp, _b2(0.88, -0.45, 52)]];  
function _eL(x, y, z) {
for (var i = 0; i < _b3.length; i++) {
var a = _b3[i][0], b = _b3[i][1];
var _b = b[0] - a[0], _d = b[1] - a[1], _i = b[2] - a[2];
var px = x - a[0], _h = y - a[1], _C = z - a[2];
var t = (px * _b + _h * _d + _C * _i) / (_b * _b + _d * _d + _i * _i);
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _q = px - _b * t, _w = _h - _d * t, _x = _C - _i * t;
var r = 7.0 - 3.2 * t;
if (_q * _q + _w * _w + _x * _x <= r * r) return true;
}
return false;
}
var _ao = A.aorta, _bL = [];
(function () {
for (var i = 0; i < _ao.pts.length - 1; i++) {
if (_ao.pts[i][2] > P.aoClearZmax && _ao.pts[i + 1][2] > P.aoClearZmax) continue;
var a = _ao.pts[i], b = _ao.pts[i + 1], d = V.sub(b, a);
_bL.push({ a: a, d: d, L2: V.dot(d, d) || 1e-6, r: Math.max(_ao.r[i], _ao.r[i + 1]) + 2.4 + P.aoClear });
}
})();
function nearAorta(x, y, z) {
if (z > P.aoClearZmax + 30 || Math.abs(x + 10) > 60 || y > 20) return false;  
for (var i = 0; i < _bL.length; i++) {
var g = _bL[i], px = x - g.a[0], _h = y - g.a[1], _C = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _C * g.d[2]) / g.L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
var _q = px - g.d[0] * t, _w = _h - g.d[1] * t, _x = _C - g.d[2] * t;
if (_q * _q + _w * _w + _x * _x <= g.r * g.r) return true;
}
return false;
}
var _dy = Math.acos(-30 / P.BY) / V.DEG;  
function ribAt(k, _b, _a3) {
var _T = Math.abs(_a3);
if (k < P.ribN) {  
var _es = P.AX * Math.sin(_dy * V.DEG);
return P.ribZ0 - k * P.ribPitch - P.ribSlope * _es + P.ribTilt * (_T - _dy);
}
return P.ribZ0 - k * P.ribPitch - P.ribSlope * P.AX + P.ribTilt * (_T - 90);  
}
function boneAt(x, y, z, _b, depth) {
 
if (z < P.sacrumTop) {
var _dL = sacrumFront(z), _eE = P.sacrumHalf + (z > P.sacrumTop - 40 ? 15 * (1 - (P.sacrumTop - z) / 40) : 0);  
if (Math.abs(_b) <= _eE && y <= _dL && y >= _dL - P.sacrumThick) return MAT.BONE * 256 + _c7;
} else {
var _Y = spineFront(z);
if (Math.abs(_b) <= _fx(z) && y <= _Y && y >= _Y - (P.spineFront - P.spineBack) &&
((z % P.spinePitch) + P.spinePitch) % P.spinePitch > P.spineDisc) return MAT.BONE * 256 + _c8;
}
var _d = y - P.YC, _a3 = phiOf(_b, _d, z) / V.DEG, _T = Math.abs(_a3);
 
if (z <= P.pubis.z[1] && z >= P.pubis.z[0]) {
if (_d > 0 && Math.abs(_b) <= P.pubis.halfW && depth >= P.pubis.d0 && depth <= P.pubis.d1) return MAT.BONE * 256 + _b4;
if (_T >= P.pubis.ramiDeg[0] && _T <= P.pubis.ramiDeg[1] && z >= P.pubis.ramiZ[0] && z <= P.pubis.ramiZ[1] && depth >= P.dMusc && depth <= P.dMusc + 20) return MAT.BONE * 256 + _b4;
}
if (z <= P.ilium.z[1] && z >= P.ilium.z[0] && _T >= P.ilium.deg[0] && _T <= P.ilium.deg[1] && depth >= P.ilium.d0 && depth <= P.ilium.d1) return MAT.BONE * 256 + _c4;
if (depth >= P.dFat && depth <= P.sternDeep && Math.abs(_b) <= P.sternHalf && _d > -30 &&
z >= P.xiphoid && z <= P.sternTop) return MAT.BONE * 256 + _c9;
if (depth < P.dFat || depth > P.ribDeep) return 0;
var k;
if (_d > -30) {  
if (Math.abs(_b) > P.sternHalf && z >= costalMargin(_b)) {
var _fw = P.ribSlope * Math.abs(_b);
for (k = 0; k < P.ribN; k++) {
if (Math.abs(z - (P.ribZ0 - k * P.ribPitch - _fw)) <= P.ribHalf) return MAT.BONE * 256 + _bq;
}
}
} else if (_T <= 165) {  
for (k = 0; k < P.ribN; k++) if (Math.abs(z - ribAt(k, _b, _a3)) <= P.ribHalf) return MAT.BONE * 256 + _bq;
}
 
if (_T <= 165) {
for (k = 0; k < P.ribLowN; k++) {
if (_T < P.ribEndDeg[k]) continue;
if (Math.abs(z - ribAt(P.ribN + k, _b, _a3)) <= P.ribHalf) return MAT.BONE * 256 + _bq;
}
}
return 0;
}
 
function depthOf(_b, _d, z) {
var b = by(z == null ? 0 : z), _dD = _b / P.AX, _dE = _d / b, _I = _dD * _dD + _dE * _dE;
if (_I >= 1) return -1;
var _j = Math.sqrt(_I);
if (_j < 1e-3) return b;
return (1 / _j - 1) * Math.hypot(_b, _d);
}
function foreground(_ay, _bd, bz) {
var x = _ay + _X[0], y = _bd + _X[1], z = bz;
if (z < P.zPubis) return 0;
var _b = x - P.X0, _d = y - P.YC, depth = depthOf(_b, _d, z);
if (depth < 0) return 0;
return boneAt(x, y, z, _b, depth);
}
 
var _bH = null;
function setAbdomen(_H) { _bH = _H; }
 
var _bX = null;
function setDomeTop(_H) { _bX = _H; }
function floorZ(x, y) {  
var f = Math.max(diaZ2(x - P.X0, y - P.YC), liverTopZ(x, y));
if (_bX) { var d = _bX(x, y); if (d > f) f = d; }
return f;
}
 
function classify(_ay, _bd, bz, _eh) {
var x = _ay + _X[0], y = _bd + _X[1], z = bz;
if (z < P.zPubis) return 0;  
var _b = x - P.X0, _d = y - P.YC, depth = depthOf(_b, _d, z);
if (depth < 0) return 0;  
if (!_eh) { var _cH = boneAt(x, y, z, _b, depth); if (_cH) return _cH; }
if (depth <= P.dSkin) return MAT.SOFT * 256 + _eI;
if (depth <= P.dFat) return MAT.FAT * 256 + _eF;
if (depth <= P.dMusc) return MAT.MUSCLE * 256 + _eG;
var _ab = floorZ(x, y);  
if (Math.abs(z - _ab) <= P.diaHalf) return MAT.DIAPH * 256 + _c2;
if (z > _ab) {  
var _ce = Math.abs(_b) <= P.medHalf && z >= P.medZmin;
if (z < diaZ(_b) - P.lungRecess) return MAT.SOFT * 256 + _b6;  
if (!_ce && z < P.lungTop && !_db(P.notchPS, x, y, z) && !_db(P.notchAP, x, y, z))
return MAT.AIR * 256 + _c6;
if (nearAorta(x, y, z)) return MAT.RFAT * 256 + _b5;
return MAT.SOFT * 256 + _b6;
}
if (_bH) { var g = _bH(x, y, z); if (g) return g; }  
if (_eL(_ay, _bd, bz)) return MAT.BLOOD * 256 + _c3;  
if (nearAorta(x, y, z)) return MAT.RFAT * 256 + _b5;  
if (insideLiver(x, y, z)) return MAT.LIVER * 256 + (isLiverTip(x, y, z) ? I_LTIP : _c5);
return MAT.SOFT * 256 + _b6;
}
Z$.Body = {
P: P, classify: classify, foreground: foreground, boneAt: boneAt, surface: surface, surfaceAt: surfaceAt, skinY: skinY, inwardN: inwardN, by: by, phiOf: phiOf,
costalMargin: costalMargin, diaZ: diaZ, diaZ2: diaZ2, spineFront: spineFront, sacrumFront: sacrumFront, depthOf: depthOf, insideLiver: insideLiver, isLiverTip: isLiverTip, liverTopZ: liverTopZ, inEll: inEll, nearAorta: nearAorta, ribAt: ribAt,
setPosition: setPosition, position: position, setAbdomen: setAbdomen, setDomeTop: setDomeTop, floorZ: floorZ,
offset: function () { return _X; },
SID: { RIB: _bq, STERNUM: _c9, LUNG: _c6, DIAPHRAGM: _c2, HEPV: _c3, SHADOW: _eH, LIVER: _c5, SPINE: _c8, RFAT: _b5, LTIP: I_LTIP, PUBIS: _b4, ILIUM: _c4, SACRUM: _c7 }
};
 
A.NAMES.LUNG = 'Lung'; A.NAMES.RIB = 'Rib'; A.NAMES.STERNUM = 'Sternum';
A.NAMES.DIAPHRAGM = 'Diaphragm'; A.NAMES.HEPV = 'Hepatic v'; A.NAMES.LIVER = 'Liver'; A.NAMES.LTIP = 'Liver tip';
A.NAMES.SKIN = 'Skin'; A.NAMES.FAT = 'Fat'; A.NAMES.MUSCLE = 'Muscle'; A.NAMES.SOFT = 'Soft tissue';
A.NAMES.SHADOW = 'Shadow'; A.NAMES.SPINE = 'Vertebra'; A.NAMES.RFAT = 'Retroperitoneal fat';
A.NAMES.PUBIS = 'Pubis'; A.NAMES.ILIUM = 'Iliac bone'; A.NAMES.SACRUM = 'Sacrum';
})(typeof window !== 'undefined' ? window : globalThis);
 
(function (_l) { _l.Z$.Anatomy.setBackground(_l.Z$.Body.classify); _l.Z$.Anatomy.setForeground(_l.Z$.Body.foreground); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, V = Z$.V, A = Z$.Anatomy, _p = Z$.Body, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var S = {};
['ANTRUM', 'ANTRUM_W', 'GBODY', 'GBODY_W', 'FUNDUS', 'FUNDUS_W', 'PYLORUS', 'PYLORUS_W', 'DUOD', 'DUOD_W',
'PANC', 'SMA', 'FATRING', 'CELIAC', 'SPLV', 'GB', 'GB_W', 'COLON', 'COLON_W'].forEach(function (s) { S[s] = sid(s); });
var _g = A.NAMES;
_g.ANTRUM = 'Antrum'; _g.GBODY = 'Gastric body'; _g.FUNDUS = 'Fundus'; _g.PYLORUS = 'Pylorus'; _g.DUOD = 'Duodenum';
_g.PANC = 'Pancreas'; _g.SMA = 'SMA'; _g.CELIAC = 'Celiac'; _g.SPLV = 'Splenic v'; _g.GB = 'Gallbladder'; _g.COLON = 'Colon';
_g.DAO = 'Aorta'; _g.IVC = 'IVC';
 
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
function volumeFromCSA(_Z, age) { var f = K.FORMULA; return f.a + f.b * _Z - f.c * age; }
 
var CASE = { contents: 'fluid', volume: 100, size: 'moderate', age: 40, weight: 70, bubbles: false };
function getCase() { return Object.assign({}, CASE); }
function targets(c) {
c = c || CASE;
var t = { contents: c.contents, age: c.age, weight: c.weight };
if (c.contents === 'empty' || (c.contents === 'fluid' && !(c.volume > 0))) {
t.volume = 0; t.csaRLD = K.FLOOR; t.csaSup = K.FLOOR; t.grade = 0; t.floor = true;
} else if (c.contents === 'solid') {
var _dp = K.SOLID_ML[c.size] || K.SOLID_ML.moderate;
t.volume = null; t.size = c.size; t.csaRLD = csaFromVolume(_dp, c.age); t.csaSup = t.csaRLD; t.grade = 2; t.floor = false; t.solidML = _dp;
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
function deltaFor(_Z, pos) {
var T = Z$.CASES && Z$.CASES.table, _e = pos === 'supine' ? 2 : 1;
if (T && T.length > 1) {  
if (_Z <= T[0][_e]) return T[0][0];
for (var i = 1; i < T.length; i++) if (_Z <= T[i][_e]) {
var f = (_Z - T[i - 1][_e]) / (T[i][_e] - T[i - 1][_e]); return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f;
}
var a = T[T.length - 2], b = T[T.length - 1];
return b[0] + (_Z - b[_e]) / (b[_e] - a[_e]) * (b[0] - a[0]);
}
var _r = -3, _y = 60;  
for (var k = 0; k < 40; k++) { var m = (_r + _y) / 2; if (areaEstimate(m) < _Z) _r = m; else _y = m; }
return (_r + _y) / 2;
}
 
function _aB(_P, _cE, n) {
var pts = A.spline(_P, n), smp = [], i;
for (i = 0; i < pts.length; i++) {
var k = Math.min(_P.length - 2, Math.floor(i / n)), f = Math.min(1, (i - k * n) / n);
var _G = _cE[k], _8 = _cE[k + 1], _c = { c: pts[i] };
['rA', 'rC', 'w', 'kA'].forEach(function (key) { _c[key] = _G[key] + (_8[key] - _G[key]) * f; });
_c.seg = f < 0.5 ? _G.seg : _8.seg;
_c.cap = ((f < 0.5 ? _G.cap : _8.cap) || 0);
smp.push(_c);
}
var segs = [];
for (i = 0; i < smp.length - 1; i++) {
var a = smp[i].c, b = smp[i + 1].c, d = V.sub(b, a), L2 = V.dot(d, d) || 1e-6, _bh = V.norm(d);
var n1 = V.perp([0, 1, 0], _bh);  
if (Math.abs(V.dot(_bh, [0, 1, 0])) > 0.98) n1 = V.perp([0, 0, 1], _bh);
var n2 = V.cross(_bh, n1);
segs.push({ a: a, d: d, L2: L2, n1: n1, n2: n2, m: V.lerp(a, b, 0.5), hl: Math.sqrt(L2) / 2, i: i });
}
return { smp: smp, segs: segs, cur: null };
}
 
function _fa(T, _H) {
var cur = T.smp.map(function (s, i) { return _H ? _H(s, i) : { rA: s.rA, rC: s.rC, w: s.w }; });
T.cur = cur;
T.segs.forEach(function (g) {
var r0 = cur[g.i], r1 = cur[g.i + 1];
g.br = g.hl + Math.max(r0.rA + r0.w, r0.rC + r0.w, r1.rA + r1.w, r1.rC + r1.w) + 1;
});
}
 
function _aF(T, x, y, z) {
var s = T.segs, cur = T.cur;
for (var i = 0; i < s.length; i++) {
var g = s[i], _ag = x - g.m[0], _ah = y - g.m[1], _ai = z - g.m[2];
if (_ag * _ag + _ah * _ah + _ai * _ai > g.br * g.br) continue;
var px = x - g.a[0], _h = y - g.a[1], _C = z - g.a[2];
var t = (px * g.d[0] + _h * g.d[1] + _C * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _q = px - g.d[0] * t, _w = _h - g.d[1] * t, _x = _C - g.d[2] * t;
var e1 = _q * g.n1[0] + _w * g.n1[1] + _x * g.n1[2], e2 = _q * g.n2[0] + _w * g.n2[1] + _x * g.n2[2];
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
 
function _fM(h) {
var _dO = 1 / Math.sqrt(h.ql), so = 1 / Math.sqrt(h.qo);
return Math.max(0, Math.min(1, (1 - _dO) / Math.max(1e-6, so - _dO)));
}
function _eQ(k, _eZ) {  
if (k < 0.12) return _eZ ? MAT.GDARK : MAT.GBRIGHT;  
if (k < 0.36) return MAT.GDARK;  
if (k < 0.56) return MAT.GBRIGHT;  
if (k < 0.88) return MAT.GDARK;  
return MAT.GBRIGHT;  
}
 
var _bA = [
[76, 12, -58], [70, 26, -84], [58, 40, -110], [40, 50, -130],
[22, 55, -136], [0, 55, -132], [-24, 51, -126], [-40, 46, -121],
[-52, 40, -118], [-62, 32, -120], [-68, 18, -140], [-66, 8, -166]];
var _fz = [
{ seg: 'FUNDUS', rA: 24, rC: 26, w: 3, kA: 0 }, { seg: 'FUNDUS', rA: 24, rC: 27, w: 3, kA: 0 },
{ seg: 'GBODY', rA: 15, rC: 22, w: 4, kA: 0, cap: 1 }, { seg: 'GBODY', rA: 10, rC: 16, w: 4, kA: 0, cap: 1 },
{ seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 0.7 }, { seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 1 },
{ seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 1 }, { seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 0.6 },
{ seg: 'PYLORUS', rA: 1.5, rC: 3, w: 6, kA: 0 }, { seg: 'DUOD', rA: 7, rC: 9, w: 2.5, kA: 0 },
{ seg: 'DUOD', rA: 6, rC: 7, w: 2.5, kA: 0 }, { seg: 'DUOD', rA: 6, rC: 7, w: 2.5, kA: 0 }];
var STOMACH = _aB(_bA, _fz, 4);
 
function fixed(rA, rC, w, seg) { return { seg: seg, rA: rA, rC: rC, w: w, kA: 0 }; }
var PANC = _aB([[-50, 22, -142], [-26, 26, -132], [-8, 25, -127], [18, 21, -118], [52, 10, -102]],
[fixed(8.5, 13, 0, 'PANC'), fixed(7, 11, 0, 'PANC'), fixed(7, 11, 0, 'PANC'), fixed(6.5, 10, 0, 'PANC'), fixed(6, 9, 0, 'PANC')], 4);
var SMA = _aB([[-12, -18, -108], [-12, -6, -116], [-12, 0, -130], [-12, 2, -150], [-12, 2, -190]],
[fixed(3.5, 3.5, 3, 'SMA'), fixed(3.5, 3.5, 3, 'SMA'), fixed(3.5, 3.5, 3, 'SMA'), fixed(3.2, 3.2, 3, 'SMA'), fixed(3, 3, 3, 'SMA')], 3);
var CELIAC = _aB([[-12, -18, -96], [-12, -6, -92], [-12, 4, -90]],
[fixed(3.5, 3.5, 2, 'CELIAC'), fixed(3.5, 3.5, 2, 'CELIAC'), fixed(3, 3, 2, 'CELIAC')], 3);
var SPLV = _aB([[50, 4, -102], [20, 10, -118], [-4, 12, -127], [-22, 14, -132]],
[fixed(3.5, 3.5, 0, 'SPLV'), fixed(4, 4, 0, 'SPLV'), fixed(4, 4, 0, 'SPLV'), fixed(4.5, 4.5, 0, 'SPLV')], 4);
var COLON = _aB([[-78, 48, -168], [-40, 56, -176], [0, 58, -178], [40, 55, -174], [72, 42, -160]],
[fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(14, 16, 2, 'COLON')], 4);
var GB = { c: [-62, 46, -124], r: [12, 10, 28], w: 1.5 };
[PANC, SMA, CELIAC, SPLV, COLON].forEach(function (T) { _fa(T); });
 
var _bW = { supine: 0, rld: 0 }, _ak = { supine: null, rld: null, src: null }, _aP = { supine: 'empty', rld: 'empty' };
function _bw() {
var t = targets();
_ak.src = Z$.CASES && Z$.CASES.table ? 'table' : 'estimate';
_be = '';
['supine', 'rld'].forEach(function (pos) {
var _Z = pos === 'rld' ? t.csaRLD : t.csaSup, d = deltaFor(_Z, pos);
_bW[pos] = d;
var _cI = 1 + 0.5 * Math.max(0, d) / 25, w = wallFor(d);
_ak[pos] = STOMACH.smp.map(function (s) {
if (s.seg === 'ANTRUM') return { rA: s.rA + K.FA * d * s.kA, rC: s.rC + d * s.kA, w: s.w + (w - K.WALL_EMPTY) * s.kA };
if (s.seg === 'GBODY') return { rA: s.rA * _cI, rC: s.rC * _cI, w: s.w };
return { rA: s.rA, rC: s.rC, w: s.w };
});
 
if (t.contents === 'solid') _aP[pos] = 'solid';
else if (t.contents === 'empty' || t.volume === 0) _aP[pos] = 'empty';
else _aP[pos] = (pos === 'rld' || t.grade === 2) ? 'fluid' : 'empty';
});
}
function setCase(c) {
if (c) for (var k in c) if (c[k] !== undefined) CASE[k] = c[k];
if (CASE.contents === 'empty') CASE.volume = 0;
_bw();
}
function setDelta(pos, d) {  
_bw();
_bW[pos] = d; _be = '';
var w = wallFor(d);
_ak[pos] = STOMACH.smp.map(function (s) {
if (s.seg === 'ANTRUM') return { rA: s.rA + K.FA * d * s.kA, rC: s.rC + d * s.kA, w: s.w + (w - K.WALL_EMPTY) * s.kA };
return { rA: s.rA, rC: s.rC, w: s.w };
});
}
 
var _be = '';
function _fK(pos) {
if (pos === _be) return;
_be = pos;
STOMACH.cur = _ak[pos] || _ak.supine;
STOMACH.segs.forEach(function (g) {
var r0 = STOMACH.cur[g.i], r1 = STOMACH.cur[g.i + 1];
g.br = g.hl + Math.max(r0.rA + r0.w, r0.rC + r0.w, r1.rA + r1.w, r1.rC + r1.w) + 1;
});
}
function _eT(seg, h, pos, content, x, y, z) {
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
var pos = _p.position() === 'rld' ? 'rld' : 'supine';
if (!_ak.supine || (_ak.src === 'estimate' && Z$.CASES && Z$.CASES.table)) _bw();  
_fK(pos);
var _E = pos === 'rld' ? K.RLD_SHIFT : null;
var h = _aF(STOMACH, _E ? x - _E[0] : x, _E ? y - _E[1] : y, _E ? z - _E[2] : z);
if (h) {
var seg = h.seg, content = _aP[pos];
if (h.ql <= 1) return _eT(seg, h, pos, content, x, y, z) * 256 + S[seg];
var dark = (seg === 'ANTRUM' || seg === 'GBODY') && content === 'empty';
return _eQ(_fM(h), dark) * 256 + S[seg + '_W'];
}
 
var _bm = (x - GB.c[0]) / GB.r[0], _bn = (y - GB.c[1]) / GB.r[1], _bo = (z - GB.c[2]) / GB.r[2], _ey = _bm * _bm + _bn * _bn + _bo * _bo;
if (_ey <= 1) {
var _bk = (x - GB.c[0]) / (GB.r[0] - GB.w), _bl = (y - GB.c[1]) / (GB.r[1] - GB.w), _cX = (z - GB.c[2]) / (GB.r[2] - GB.w);
return (_bk * _bk + _bl * _bl + _cX * _cX <= 1 ? MAT.FLUID * 256 + S.GB : MAT.GBRIGHT * 256 + S.GB_W);
}
h = _aF(COLON, x, y, z);
if (h) return h.ql <= 1 ? MAT.AIR * 256 + S.COLON : MAT.GBRIGHT * 256 + S.COLON_W;
h = _aF(SMA, x, y, z);
if (h) return h.ql <= 1 ? MAT.BLOOD * 256 + S.SMA : MAT.FATR * 256 + S.FATRING;
h = _aF(CELIAC, x, y, z);
if (h) return h.ql <= 1 ? MAT.BLOOD * 256 + S.CELIAC : MAT.FATR * 256 + S.FATRING;
h = _aF(SPLV, x, y, z);
if (h) return MAT.BLOOD * 256 + S.SPLV;
h = _aF(PANC, x, y, z);
if (h) return MAT.PANC * 256 + S.PANC;
return 0;
}
_p.setAbdomen(classify);
 
function _bb(T, x) {  
var s = T.smp, _k = null, _aM = 1e9;
for (var i = 0; i < s.length - 1; i++) {
var a = s[i].c, b = s[i + 1].c;
if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { var f = (x - a[0]) / (b[0] - a[0]); return V.lerp(a, b, f); }
var d = Math.abs(a[0] - x); if (d < _aM) { _aM = d; _k = a; }
}
return _k;
}
function _bN(z) {
var p = A.aorta.pts, _k = p[0];
for (var i = 0; i < p.length; i++) if (Math.abs(p[i][2] - z) < Math.abs(_k[2] - z)) _k = p[i];
return _k;
}
var X0 = _p.P.X0;
var L = {
ANT_MID: _bb(STOMACH, X0), ANT_L: _bb(STOMACH, X0 + 22), ANT_R: _bb(STOMACH, X0 - 20),
PANC_MID: _bb(PANC, X0), SMA_MID: [X0, 0, -130], CELIAC_O: [X0, -10, -93],
AO_MID: _bN(-128), AO_CAUD: _bN(-170), AO_CRAN: _bN(-95),
LIVER_L: [X0, 66, -96], SPINE_MID: [X0, -46, -128], GB_C: GB.c.slice(), PYL: _bA[8].slice(),
BODY_C: _bA[3].slice(), FUNDUS_C: _bA[1].slice(), COLON_MID: [X0, 58, -178]
};
Z$.Gastric = {
K: K, S: S, L: L, csaFromVolume: csaFromVolume, volumeFromCSA: volumeFromCSA,
getCase: getCase, setCase: setCase, targets: targets, csaFor: csaFor, deltaFor: deltaFor, areaEstimate: areaEstimate,
delta: function (pos) { return _bW[pos === 'rld' ? 'rld' : 'supine']; }, setDelta: setDelta, wallFor: wallFor,
content: function (pos) { return _aP[pos === 'rld' ? 'rld' : 'supine']; },
classify: classify, STOMACH: STOMACH, PANC: PANC, SMA: SMA, COLON: COLON, GB: GB, prepared: function (pos) { return _ak[pos]; }
};
_bw();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, V = Z$.V, A = Z$.Anatomy, _p = Z$.Body, _cY = Z$.Gastric, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var S = {};
['RKID', 'RKID_S', 'RKID_C', 'RPFAT', 'LKID', 'LKID_S', 'LKID_C', 'LPFAT', 'SPLEEN', 'SPLEEN_C',
'BLADDER', 'BLADDER_W', 'UTERUS', 'UTERUS_S', 'PROST', 'SEMV', 'RECTUM', 'RECTUM_W', 'BOWEL', 'BOWEL_W',
'SIGMOID', 'SIGMOID_W', 'ASCCOL', 'ASCCOL_W', 'DESCCOL', 'DESCCOL_W', 'PSOAS', 'POUCH',
'FF_MOR', 'FF_RSUB', 'FF_LSUB', 'FF_SPR', 'FF_PEL', 'FF_LOOP'].forEach(function (s) { S[s] = sid(s); });
var _g = A.NAMES;
_g.RKID = 'R kidney'; _g.LKID = 'L kidney'; _g.RPFAT = 'Perinephric fat'; _g.LPFAT = 'Perinephric fat'; _g.SPLEEN = 'Spleen';
_g.BLADDER = 'Bladder'; _g.UTERUS = 'Uterus'; _g.PROST = 'Prostate'; _g.SEMV = 'Seminal vesicle'; _g.RECTUM = 'Rectum';
_g.BOWEL = 'Bowel'; _g.SIGMOID = 'Sigmoid'; _g.ASCCOL = 'Asc colon'; _g.DESCCOL = 'Desc colon'; _g.PSOAS = 'Psoas'; _g.POUCH = 'Pouch';
_g.FF_MOR = 'Free fluid'; _g.FF_RSUB = 'Free fluid'; _g.FF_LSUB = 'Free fluid'; _g.FF_SPR = 'Free fluid'; _g.FF_PEL = 'Free fluid'; _g.FF_LOOP = 'Free fluid';
var FF = { FF_MOR: 1, FF_RSUB: 1, FF_LSUB: 1, FF_SPR: 1, FF_PEL: 1, FF_LOOP: 1 };
var RECESS_NAMES = { MOR: "Morison's pouch (hepatorenal)", RSUB: 'right subphrenic', LSUB: 'left subphrenic (splenodiaphragmatic)', SPR: 'splenorenal', PEL: 'pelvis', LOOP: 'between bowel loops' };
var X0 = _p.P.X0, GBRIGHT = MAT.GBRIGHT, GDARK = MAT.GDARK;
function _a6(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
 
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
 
function frame(_G, hint) { _G = V.norm(_G); var _a9 = V.perp(hint, _G), _8 = V.cross(_a9, _G); return [_G, _8, _a9]; }
function E(c, ax, r) { return { c: c, ax: ax, r: r, br: Math.max(r[0], r[1], r[2]) }; }
 
function _z(e, x, y, z) {
var _b = x - e.c[0], _d = y - e.c[1], _i = z - e.c[2], a = e.ax;
var _R = (_b * a[0][0] + _d * a[0][1] + _i * a[0][2]) / e.r[0];
var _S = (_b * a[1][0] + _d * a[1][1] + _i * a[1][2]) / e.r[1];
var _I = (_b * a[2][0] + _d * a[2][1] + _i * a[2][2]) / e.r[2];
return Math.sqrt(_R * _R + _S * _S + _I * _I);
}
function near(e, x, y, z, pad) { var _b = x - e.c[0], _d = y - e.c[1], _i = z - e.c[2], b = e.br + (pad || 0); return _b * _b + _d * _d + _i * _i <= b * b; }
 
function _V(e, x, y, z, _j) { var d = Math.hypot(x - e.c[0], y - e.c[1], z - e.c[2]); return _j >= 1 ? d * (1 - 1 / _j) : -d * (1 / _j - 1); }
function _fG(e, x, y) {  
var _r = e.c[2] - e.br, _y = e.c[2] + e.br;
if (_z(e, x, y, e.c[2]) > 1) {  
var _k = -1e9; for (var z = _y; z >= _r; z -= 2) if (_z(e, x, y, z) <= 1) { _k = z; break; } return _k;
}
for (var k = 0; k < 20; k++) { var m = (_r + _y) / 2; if (_z(e, x, y, m) <= 1) _r = m; else _y = m; }
return _r;
}
 
var RKID = E([-98, -58, -175], frame([0.36, -0.15, 0.92], [0.45, 0.89, 0]), [55, 27, 15]);
var LKID = E([52, -68, -160], frame([-0.36, -0.15, 0.92], [-0.45, 0.89, 0]), [55, 27, 15]);
var _fo = E(RKID.c, RKID.ax, [36, 13, 7]), _eS = E(LKID.c, LKID.ax, [36, 13, 7]);
var RFAT = E(RKID.c, RKID.ax, [55 + K.PFAT, 27 + K.PFAT, 15 + K.PFAT]), _cc = E(LKID.c, LKID.ax, [55 + K.PFAT, 27 + K.PFAT, 15 + K.PFAT]);
var SPL = E([94, -56, -138], frame([-0.2, -0.25, 0.95], [-0.725, 0.689, 0]), [60, 35, 20]);
var _fc = { a: [X0 - 40, -58, -130], b: [X0 - 58, -44, -330], r: 20 }, _fb = { a: [X0 + 40, -58, -130], b: [X0 + 58, -44, -330], r: 20 };
 
var ASC = { pts: [[-112, 8, -300], [-110, 12, -240], [-104, 20, -190], [-90, 40, -172]], r: 15 };
var DESC = { pts: [[104, 18, -175], [108, 8, -220], [106, 2, -270], [98, 0, -305]], r: 14 };
var SIG = { pts: [[98, 0, -305], [78, -14, -318], [52, -36, -322], [X0 + 8, -50, -318]], r: 13 };
var RECT = { pts: [[X0, -54, -322], [X0, -58, -372], [X0, -60, -412]], r: 11 };
function _dW(T, x, y, z) {  
var p = T.pts, _k = 1e9;
for (var i = 0; i < p.length - 1; i++) {
var a = p[i], b = p[i + 1], _b = b[0] - a[0], _d = b[1] - a[1], _i = b[2] - a[2];
var px = x - a[0], _h = y - a[1], _C = z - a[2], t = (px * _b + _h * _d + _C * _i) / (_b * _b + _d * _d + _i * _i);
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _q = px - _b * t, _w = _h - _d * t, _x = _C - _i * t, d = Math.sqrt(_q * _q + _w * _w + _x * _x);
if (d < _k) _k = d;
}
return _k;
}
var LOOPS = [
E([X0 - 55, 38, -215], frame([1, 0.2, 0.3], [0, 1, 0]), [22, 14, 13]), E([X0 - 10, 44, -232], frame([0.7, 0, 1], [0, 1, 0]), [20, 12, 14]),
E([X0 + 40, 36, -218], frame([1, -0.2, 0.5], [0, 1, 0]), [21, 13, 13]), E([X0 - 62, 30, -262], frame([0.3, 0.1, 1], [0, 1, 0]), [19, 13, 12]),
E([X0 + 8, 40, -280], frame([1, 0, 0.2], [0, 1, 0]), [24, 13, 13]), E([X0 + 55, 32, -268], frame([0.4, 0, 1], [0, 1, 0]), [18, 12, 12]),
E([X0 - 28, 16, -250], frame([1, 0.3, 0], [0, 1, 0]), [20, 12, 12]), E([X0 + 30, 14, -246], frame([0.8, 0, 0.6], [0, 1, 0]), [19, 12, 12]),
E([X0 - 40, 46, -300], frame([1, 0, 0.4], [0, 1, 0]), [20, 12, 12]), E([X0 + 26, 48, -304], frame([1, 0, -0.4], [0, 1, 0]), [19, 12, 12])
];
var _e5 = [E([X0 - 20, 20, -340], frame([1, 0, 0.3], [0, 1, 0]), [22, 13, 13]), E([X0 + 24, 28, -352], frame([1, 0, -0.3], [0, 1, 0]), [20, 12, 12]), E([X0 + 2, 34, -376], frame([1, 0.2, 0], [0, 1, 0]), [18, 11, 11])];
var _eR = 2.5;
 
var BL = null, UT = null, _cx = null, PR = null, SV = null;
function _cK(c) {
var b = K.BLADDER[c.bladder] || K.BLADDER.full;
BL = E(b.c.slice(), frame([1, 0, 0], [0, 1, 0]), b.r.slice()); BL.w = b.w; BL.mL = b.mL;
if (c.sex === 'f') {
var ax = frame([0, 0.45, 0.89], [0, 1, 0]);  
 
var d = [0, -0.99, 0.15], rb = 1 / Math.sqrt((d[1] / BL.r[1]) * (d[1] / BL.r[1]) + (d[2] / BL.r[2]) * (d[2] / BL.r[2]));
var cy = BL.c[1] + d[1] * (rb + 16), _cP = BL.c[2] + d[2] * (rb + 16);
UT = E([X0, cy, _cP], ax, [40, 25, 15]); _cx = E([X0, cy, _cP], ax, [26, 7, 2.5]);
PR = null; SV = null;
} else {
UT = null; _cx = null;
PR = E([X0, BL.c[1] - 6, BL.c[2] - BL.r[2] + 4], frame([1, 0, 0], [0, 1, 0]), [20, 14, 11]);  
SV = [E([X0 - 16, BL.c[1] - BL.r[1] - 4, BL.c[2] - BL.r[2] + 14], frame([0.8, -0.3, 0.5], [0, 1, 0]), [16, 6, 7]),
E([X0 + 16, BL.c[1] - BL.r[1] - 4, BL.c[2] - BL.r[2] + 14], frame([-0.8, -0.3, 0.5], [0, 1, 0]), [16, 6, 7])];
}
}
 
var COATS = {
MOR: { sid: S.FF_MOR, parts: [{ kind: 'cap', e: RFAT, dir: V.norm([-0.3, 0.85, 0.4]), cosEdge: Math.cos(78 * V.DEG) },
{ kind: 'cap', e: { c: _p.P.liverR2.c, ax: frame([1, 0, 0], [0, 1, 0]), r: _p.P.liverR2.r, br: 80 }, dir: V.norm([-0.25, 0.15, -0.95]), cosEdge: Math.cos(48 * V.DEG), zMax: -190 }], t: 0 },
RSUB: { sid: S.FF_RSUB, parts: [{ kind: 'sheet', cx: -110, cy: -8, rho: 72 }], t: 0 },
LSUB: { sid: S.FF_LSUB, parts: [{ kind: 'cap', e: SPL, dir: V.norm([0.5, -0.4, 0.75]), cosEdge: Math.cos(88 * V.DEG) }], t: 0 },  
SPR: { sid: S.FF_SPR, parts: [{ kind: 'cap', e: _cc, dir: V.norm([0.75, 0.45, 0.45]), cosEdge: Math.cos(62 * V.DEG) }], t: 0 },
PEL: { sid: S.FF_PEL, parts: [{ kind: 'cap', e: null, which: 'bladder', dir: V.norm([0, -1, 0.35]), cosEdge: Math.cos(88 * V.DEG), tfFemale: 0.3 },
{ kind: 'cap', e: null, which: 'uterus', dir: V.norm([0, -0.9, -0.4]), cosEdge: Math.cos(75 * V.DEG) }], t: 0 },
LOOP: { sid: S.FF_LOOP, parts: [{ kind: 'blob' }], t: 0 }
};
var ORDER = ['PEL', 'MOR', 'RSUB', 'LSUB', 'SPR', 'LOOP'];
function _bR(_n, e, t, x, y, z) {
if (!e || t <= 0) return false;
if (_n.tfFemale != null && UT) t *= _n.tfFemale;  
if (_n.zMax != null && z > _n.zMax) return false;
if (!near(e, x, y, z, t + 2)) return false;
var _j = _z(e, x, y, z); if (_j <= 1) return false;
var d = _V(e, x, y, z, _j); if (d > t) return false;
var _dr = x - e.c[0], _ds = y - e.c[1], _dt = z - e.c[2], _e1 = Math.hypot(_dr, _ds, _dt) || 1;
var _ek = (_dr * _n.dir[0] + _ds * _n.dir[1] + _dt * _n.dir[2]) / _e1;
var w = _a6((_ek - _n.cosEdge) / (1 - _n.cosEdge));
return d <= t * Math.sqrt(w);
}
function _ft(_n, t, x, y, z) {
if (t <= 0) return false;
var _am = ((x - _n.cx) * (x - _n.cx) + (y - _n.cy) * (y - _n.cy)) / (_n.rho * _n.rho);
if (_am >= 1) return false;
var f = _p.floorZ(x, y) - _p.P.diaHalf;  
var tl = t * Math.sqrt(_a6(1 - _am));
return z < f && z >= f - tl;
}
var _ax = null;
function _ef(t, x, y, z) {
if (t <= 0) return false;
if (!_ax || _ax.t !== t) { var s = t / 40, b = K.LOOP_BLOB; _ax = E(b.c, frame([1, 0, 0], [0, 1, 0]), [b.r[0] * s, b.r[1] * s, b.r[2] * s]); _ax.t = t; }
if (!near(_ax, x, y, z)) return false;
if (BL && _z(BL, x, y, z) <= 1 + 6 / BL.br) return false;  
return _z(_ax, x, y, z) <= 1;
}
function coatHit(id, x, y, z) {
var c = COATS[id], t = c.t; if (t <= 0) return false;
for (var i = 0; i < c.parts.length; i++) {
var p = c.parts[i];
if (p.kind === 'cap') { var e = p.e || (p.which === 'bladder' ? BL : UT); if (_bR(p, e, t, x, y, z)) return true; }
else if (p.kind === 'sheet') { if (_ft(p, t, x, y, z)) return true; }
else if (_ef(t, x, y, z)) return true;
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
var _ew = { MOR: 90, RSUB: 110, LSUB: 75, SPR: 45, PEL: 120, LOOP: 60 };  
function volumeOfT(id, t) {
var T = tableFor(id);
if (T && T.length > 1) {
if (t <= T[0][0]) return T[0][1];
for (var i = 1; i < T.length; i++) if (t <= T[i][0]) { var f = (t - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * f; }
var a = T[T.length - 2], b = T[T.length - 1]; return b[1] + (t - b[0]) / (b[0] - a[0]) * (b[1] - a[1]);
}
return _ew[id] * 0.5 * t / 10;  
}
function tOfVolume(id, mL) {
var _r = 0, _y = 80;
for (var k = 0; k < 40; k++) { var m = (_r + _y) / 2; if (volumeOfT(id, m) < mL) _r = m; else _y = m; }
return (_r + _y) / 2;
}
function targets(c) {
c = c || CASE;
var _aL = c.volume || 0, H = Math.min(_aL, K.HIDDEN[c.source] != null ? K.HIDDEN[c.source] : K.HIDDEN.diffuse), D = _aL - H;
var T = thresholds(c), pos = ORDER.filter(function (id) { return _aL > 0 && _aL >= T[id]; });
var out = { volume: _aL, hidden: H, drawn: D, thresholds: T, recesses: {}, positive: pos.slice(), overflow: 0 };
ORDER.forEach(function (id) { out.recesses[id] = { id: id, name: RECESS_NAMES[id], threshold: T[id], positive: pos.indexOf(id) >= 0, share: 0, t: 0, mL: 0 }; });
if (!pos.length || D <= 0) return out;
 
 
 
 
var fixed = {}, _ez = 0, left, flexW;
function _bj(id) { return K.WEIGHT[id] * (_aL - T[id]); }
while (_ez++ < 12) {
var _bT = false; left = D; flexW = 0;
pos.forEach(function (id) { if (fixed[id] != null) left -= fixed[id]; else flexW += _bj(id); });
pos.forEach(function (id) {
if (fixed[id] != null) return;
var s = flexW > 0 ? Math.max(0, left) * _bj(id) / flexW : 0;
var _d0 = volumeOfT(id, K.TMIN[id] || K.MIN_STRIPE), _dZ = volumeOfT(id, K.TMAX[id]);
if (s < _d0) { fixed[id] = _d0; _bT = true; }
else if (s > _dZ) { fixed[id] = _dZ; _bT = true; }
});
if (!_bT) break;
}
left = D; flexW = 0;
pos.forEach(function (id) { if (fixed[id] != null) left -= fixed[id]; else flexW += _bj(id); });
var _aK = 0;
pos.forEach(function (id) {
var r = out.recesses[id];
r.share = fixed[id] != null ? fixed[id] : (flexW > 0 ? Math.max(0, left) * _bj(id) / flexW : 0);
r.t = Math.min(K.TMAX[id], Math.max(K.TMIN[id] || K.MIN_STRIPE, tOfVolume(id, r.share)));
r.mL = volumeOfT(id, r.t);
_aK += r.mL;
});
 
 
var _cq = D - _aK, _eA = 0;
while (_cq > 0.5 && _eA++ < 4) {
var _by = 0; pos.forEach(function (id) { _by += Math.max(0, volumeOfT(id, K.TMAX[id]) - out.recesses[id].mL); });
if (_by <= 0.5) break;
var _fC = Math.min(_cq, _by);
pos.forEach(function (id) {
var r = out.recesses[id], cap = volumeOfT(id, K.TMAX[id]), _cU = Math.max(0, cap - r.mL); if (_cU <= 0) return;
r.share = r.mL + _fC * _cU / _by;
r.t = Math.min(K.TMAX[id], Math.max(K.TMIN[id] || K.MIN_STRIPE, tOfVolume(id, r.share)));
r.mL = volumeOfT(id, r.t);
});
_aK = 0; pos.forEach(function (id) { _aK += out.recesses[id].mL; }); _cq = D - _aK;
}
out.overflow = Math.max(0, D - _aK);
return out;
}
function apply() {
var t = targets();
ORDER.forEach(function (id) { COATS[id].t = t.recesses[id].t; });
_cK(CASE);
return t;
}
function setCase(c) {
if (c) for (var k in c) if (c[k] !== undefined) CASE[k] = c[k];
if (!(CASE.volume > 0)) CASE.volume = 0;
_p.setPosition(CASE.position);
return apply();
}
function setCoat(id, t) { COATS[id].t = t; }  
function coatT(id) { return COATS[id].t; }
 
function _bz(e, x, y, z, wall, _aW, _e4, _fu, sOuter) {  
var _j = _z(e, x, y, z); if (_j > 1) return 0;
var d = -_V(e, x, y, z, _j);
return d <= wall ? _e4 * 256 + sOuter : _aW * 256 + _fu;
}
function kidney(e, sin, fat, x, y, z, _fv, _fy, sC, _fq) {
if (!near(e, x, y, z, K.PFAT + 1)) return 0;
var _j = _z(e, x, y, z);
if (_j <= 1) {
if (_z(sin, x, y, z) <= 1) return MAT.KSINUS * 256 + _fy;
return (-_V(e, x, y, z, _j) <= K.CAPSULE ? GBRIGHT * 256 + sC : MAT.KCORTEX * 256 + _fv);
}
if (_z(fat, x, y, z) <= 1) return MAT.PFAT * 256 + _fq;
return 0;
}
function _dk(e, x, y, z) {
if (!near(e, x, y, z)) return 0;
var _j = _z(e, x, y, z); if (_j > 1) return 0;
return -_V(e, x, y, z, _j) <= _eR ? GBRIGHT * 256 + S.BOWEL_W : MAT.AIR * 256 + S.BOWEL;
}
function _bC(T, x, y, z, _fr, sW, wall) {
var d = _dW(T, x, y, z); if (d > T.r) return 0;
return d > T.r - (wall || 2.5) ? GBRIGHT * 256 + sW : MAT.AIR * 256 + _fr;
}
function _dX(T, x, y, z) {
var d = _dW({ pts: [T.a, T.b] }, x, y, z); return d <= T.r;
}
var _e9 = 16;
function classify(x, y, z) {
if (z > -20 || y < -135 || x < -175 || x > 150) return 0;
if (!BL) _cK(CASE);
var g, i;
g = _cY.classify(x, y, z); if (g) return g;  
 
if (z < -150) {
if (x < -70) { g = _bC(ASC, x, y, z, S.ASCCOL, S.ASCCOL_W); if (g) return g; }
if (x > 70) { g = _bC(DESC, x, y, z, S.DESCCOL, S.DESCCOL_W); if (g) return g; }
if (z < -280 && y < 40) { g = _bC(SIG, x, y, z, S.SIGMOID, S.SIGMOID_W); if (g) return g; g = _bC(RECT, x, y, z, S.RECTUM, S.RECTUM_W, 3); if (g) return g; }
if (y > 0) {
for (i = 0; i < LOOPS.length; i++) { g = _dk(LOOPS[i], x, y, z); if (g) return g; }
if (CASE.bladder !== 'full' && z < -320) { var n = CASE.bladder === 'empty' ? 3 : 1; for (i = 0; i < n; i++) { g = _dk(_e5[i], x, y, z); if (g) return g; } }
}
}
 
if (coatHit('RSUB', x, y, z)) return MAT.FLUID * 256 + S.FF_RSUB;
if (coatHit('LSUB', x, y, z)) return MAT.FLUID * 256 + S.FF_LSUB;
if (coatHit('SPR', x, y, z)) return MAT.FLUID * 256 + S.FF_SPR;
 
g = kidney(RKID, _fo, RFAT, x, y, z, S.RKID, S.RKID_S, S.RKID_C, S.RPFAT); if (g) return g;
g = kidney(LKID, _eS, _cc, x, y, z, S.LKID, S.LKID_S, S.LKID_C, S.LPFAT); if (g) return g;
if (near(SPL, x, y, z)) { var _dC = _z(SPL, x, y, z); if (_dC <= 1) return (-_V(SPL, x, y, z, _dC) <= 1 ? GBRIGHT * 256 + S.SPLEEN_C : MAT.SPLEEN * 256 + S.SPLEEN); }
 
if (z < -280) {
g = _bz(BL, x, y, z, BL.w, MAT.FLUID, GBRIGHT, S.BLADDER, S.BLADDER_W); if (g) return g;
if (COATS.PEL.t > 0 && _bR(COATS.PEL.parts[0], BL, COATS.PEL.t, x, y, z)) return MAT.FLUID * 256 + S.FF_PEL;
if (UT) {
if (near(UT, x, y, z)) { if (_z(_cx, x, y, z) <= 1) return GBRIGHT * 256 + S.UTERUS_S; if (_z(UT, x, y, z) <= 1) return MAT.UTERUS * 256 + S.UTERUS; }
if (COATS.PEL.t > 0 && _bR(COATS.PEL.parts[1], UT, COATS.PEL.t, x, y, z)) return MAT.FLUID * 256 + S.FF_PEL;
} else {
if (PR && near(PR, x, y, z) && _z(PR, x, y, z) <= 1) return MAT.PROST * 256 + S.PROST;
if (SV) for (i = 0; i < 2; i++) if (near(SV[i], x, y, z) && _z(SV[i], x, y, z) <= 1) return GDARK * 256 + S.SEMV;
}
}
 
if (coatHit('MOR', x, y, z)) return MAT.FLUID * 256 + S.FF_MOR;
if (coatHit('LOOP', x, y, z)) return MAT.FLUID * 256 + S.FF_LOOP;
if (z < -120 && y < -20) { if (_dX(_fc, x, y, z) || _dX(_fb, x, y, z)) return MAT.MUSCLE * 256 + S.PSOAS; }
 
if (z < -280 && BL && _z(BL, x, y, z) > 1) {
var _fe = _z(BL, x, y, z), _en = _V(BL, x, y, z, _fe);
if (_en <= _e9 && (y - BL.c[1]) < 0) return MAT.SOFT * 256 + S.POUCH;
}
return 0;
}
_p.setAbdomen(classify);
_p.setDomeTop(function (x, y) { if (Math.abs(x - SPL.c[0]) > SPL.br || Math.abs(y - SPL.c[1]) > SPL.br) return -1e9; var _cw = _fG(SPL, x, y); return _cw > -1e8 ? _cw + COATS.LSUB.t : _cw; });  
_cY.setCase({ contents: 'empty', volume: 0, age: 40, weight: 70 });  
 
function along(e, dir, k) { return V.add(e.c, V.mul(V.norm(dir), k)); }
var L = {
RKID_C: RKID.c.slice(), RKID_UP: along(RKID, RKID.ax[0], 40), RKID_LO: along(RKID, RKID.ax[0], -40),
MOR: along(RFAT, [-0.3, 0.85, 0.4], 22 + 8),  
LTIP: [_p.P.liverR2.c[0] - 10, _p.P.liverR2.c[1] + 5, _p.P.liverR2.c[2] - _p.P.liverR2.r[2] + 12],
RDOME: [-118, -6, 0], RDIA_LAT: [-150, -10, 0],  
LKID_C: LKID.c.slice(), LKID_UP: along(LKID, LKID.ax[0], 40), LKID_LO: along(LKID, LKID.ax[0], -40),
SPL_C: SPL.c.slice(), SPL_UP: along(SPL, SPL.ax[0], 45), SPL_LO: along(SPL, SPL.ax[0], -45),
SPR: along(_cc, [0.6, 0.5, 0.6], 22 + 8), LDIA: [98, -50, 0],
BL_C: function () { return BL.c.slice(); }, BL_DOME: function () { return [BL.c[0], BL.c[1], BL.c[2] + BL.r[2]]; }, BL_BASE: function () { return [BL.c[0], BL.c[1], BL.c[2] - BL.r[2]]; },
BL_R: function () { return [BL.c[0] - BL.r[0], BL.c[1], BL.c[2]]; }, BL_L: function () { return [BL.c[0] + BL.r[0], BL.c[1], BL.c[2]]; },
POUCH: function () { return [BL.c[0], BL.c[1] - BL.r[1] - 8, BL.c[2]]; },
UT_C: function () { return UT ? UT.c.slice() : [X0, BL.c[1] - BL.r[1] - 10, BL.c[2] + 20]; },
RECT: [X0, -58, -372], PR_C: function () { return PR ? PR.c.slice() : [X0, -6, -412]; }
};
L.RDOME[2] = _p.floorZ(L.RDOME[0], L.RDOME[1]); L.RDIA_LAT[2] = _p.floorZ(L.RDIA_LAT[0], L.RDIA_LAT[1]); L.LDIA[2] = _p.floorZ(L.LDIA[0], L.LDIA[1]);
 
function traceRecesses(log) {
var name = function (c) { return SIDS[c & 255] || '?'; };
function ray(title, _J, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 1) { var m = name(A.classify(_J[0] + d[0] * s, _J[1] + d[1] * s, _J[2] + d[2] * s)); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('  ' + title.padEnd(34) + out.join(' '));
}
var t = targets();
log('\nRECESSES  case ' + JSON.stringify(CASE) + '  hidden ' + t.hidden + ' mL, drawn ' + t.drawn.toFixed(0) + ' mL');
ORDER.forEach(function (id) { var r = t.recesses[id]; log('  ' + id.padEnd(5) + (r.positive ? 'positive' : 'negative').padEnd(9) + 'threshold ' + String(r.threshold).padStart(5) + '  share ' + r.share.toFixed(0).padStart(5) + ' mL  coat t ' + r.t.toFixed(1) + ' mm  (table: ' + (tableFor(id) ? 'yes' : 'estimate') + ')'); });
log('  material sequences (mm from the start point):');
ray("Morison's: R kidney centre → liver", RKID.c, [-0.3, 0.85, 0.4], 90);
ray('liver tip: liver tip landmark → down', L.LTIP, [-0.2, 0.15, -0.97], 60);
ray('R subphrenic: lateral liver → up', [-110, -8, -120], [0, 0, 1], 120);
ray('L subphrenic: spleen centre → up-lat', SPL.c, [0.35, -0.2, 0.9], 90);
ray('splenorenal: L kidney centre → spleen', LKID.c, [0.6, 0.5, 0.6], 90);
ray('pelvis: bladder centre → back', BL.c, [0, -1, 0.35], 90);
ray('pelvis: bladder centre → down/back', BL.c, [0, -0.6, -0.8], 90);
ray('loops: blob centre → up', K.LOOP_BLOB.c, [0, 0, 1], 80);
ray('suprapubic: skin → bladder', [X0, _p.skinY(X0, -350), -350], [0, -1, 0], 160);
}
Z$.Abdomen = {
K: K, S: S, L: L, FF: FF, ORDER: ORDER, RECESS_NAMES: RECESS_NAMES, COATS: COATS,
getCase: getCase, setCase: setCase, targets: targets, thresholds: thresholds, setCoat: setCoat, coatT: coatT,
volumeOfT: volumeOfT, tOfVolume: tOfVolume, tableFor: tableFor, apply: apply,
classify: classify, coatHit: coatHit, traceRecesses: traceRecesses,
organs: function () { return { RKID: RKID, LKID: LKID, SPL: SPL, BL: BL, UT: UT, PR: PR, SV: SV, LOOPS: LOOPS, ASC: ASC, DESC: DESC, SIG: SIG, RECT: RECT }; },
isFluid: function (_L) { return !!FF[SIDS[_L]]; }
};
setCase();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, A = Z$.Anatomy, MAT = A.MAT;
function geom(pose, D) {
var R = pose.R || 0, half = ((pose.fov || 90) / 2) * Math.PI / 180;
return { R: R, half: half, yTop: R * Math.cos(half), yBot: R + D, xMax: (R + D) * Math.sin(half), apex: pose.apex || pose.tip };
}
function _eg(pose, D, nb, step, g) {
var _c = g.apex, n = pose.n, L = pose.L, R = g.R, half = g.half;
var d = new Float64Array(nb), k = new Uint8Array(nb), b, t;
for (b = 0; b < nb; b++) {
var ang = -half + (b / (nb - 1)) * 2 * half, _cr = Math.sin(ang), _bQ = Math.cos(ang);
d[b] = D + 1;
for (t = 1.5; t < D; t += step) {
var _A = R + t, _cz = _cr * _A, _6 = _bQ * _A;
var m = A.blocking(_c[0] + n[0] * _6 + L[0] * _cz, _c[1] + n[1] * _6 + L[1] * _cz, _c[2] + n[2] * _6 + L[2] * _cz);
if (m) { d[b] = t; k[b] = m === MAT.AIR ? 1 : 2; break; }
}
}
return { d: d, k: k, nb: nb };
}
var _ct = null;  
function raster(pose, _eo, px, _aZ) {
_aZ = _aZ || {};
var D = _eo, g = geom(pose, D), R = g.R, half = g.half;
var W = Math.ceil(2 * g.xMax / px) + 1, _3 = Math.ceil((g.yBot - g.yTop) / px) + 1;
var blk = _aZ.noBlock ? null : _eg(pose, D, _aZ.bins || 161, _aZ.step || 1, g);
var _dM = MAT.SHADOW * 256 + A.SIDX.SHADOW, _fA = 2.5;
if (_ct == null) _ct = MAT.SOFT * 256 + (A.SIDX.SKIN || 0);
var codes = new Uint16Array(W * _3), inS = new Uint8Array(W * _3);
var _ch = A.SIDS.length, cnt = new Float64Array(_ch), sx = new Float64Array(_ch), sy = new Float64Array(_ch);
var _c = g.apex, n = pose.n, L = pose.L;
var _av = A.cull(_c, pose.N, px);
var halfW = W * px / 2, _fn = g.yBot * g.yBot, _ff = R * R, _fD = Math.tan(half), i, _e;
for (_e = 0; _e < _3; _e++) {
var y = g.yTop + (_e + 0.5) * px;
var _ay = _c[0] + n[0] * y, by = _c[1] + n[1] * y, bz = _c[2] + n[2] * y;
for (i = 0; i < W; i++) {
var x = (i + 0.5) * px - halfW;
if (Math.abs(x) > y * _fD) continue;
var _am = x * x + y * y;
if (_am > _fn || _am < _ff) continue;
var k = _e * W + i;
inS[k] = 1;
var rho = Math.sqrt(_am), c;
if (blk) {
var _aO = Math.round((Math.atan2(x, y) + half) / (2 * half) * (blk.nb - 1));
if (_aO < 0) _aO = 0; else if (_aO >= blk.nb) _aO = blk.nb - 1;
if (rho - R > blk.d[_aO] + _fA) { codes[k] = _dM; cnt[_dM & 255]++; continue; }  
}
c = A.classify(_ay + L[0] * x, by + L[1] * x, bz + L[2] * x, _av);
 
 
if (!c && R > 0 && rho - R < 14) c = _ct;
codes[k] = c;
if (c) { var s = c & 255; cnt[s]++; sx[s] += x; sy[s] += y; }
}
}
return { W: W, H: _3, px: px, D: D, R: R, half: half, yTop: g.yTop, codes: codes, inS: inS, cnt: cnt, sx: sx, sy: sy, pose: pose, blk: blk };
}
var _cT = { LAFUN: 'LA', RAFUN: 'RA' };
var _bJ = { LTIP: 'LIVER' };
function foldName(sid) {
if (_cT[sid]) return _cT[sid];
if (sid.length > 2 && sid.charAt(sid.length - 2) === '_') { var t = sid.slice(-1); if (t === 'W' || t === 'S' || t === 'C') return sid.slice(0, -2); }
return sid;
}
function areas(r) {
var out = {}, a = r.px * r.px / 100;
for (var s = 1; s < A.SIDS.length; s++) {
if (!r.cnt[s]) continue;
var _bx = A.SIDS[s], name = foldName(_bx);
out[name] = (out[name] || 0) + r.cnt[s] * a;
if (_bJ[_bx]) out[_bJ[_bx]] = (out[_bJ[_bx]] || 0) + r.cnt[s] * a;
}
return out;
}
var LABELLED = ['LV', 'RV', 'LA', 'RA', 'AOROOT', 'AOASC', 'ARCH', 'DAO', 'MPA', 'RPA', 'LPA', 'IVC', 'HEPV', 'CS', 'SPINE',
'LUPV', 'LLPV', 'RUPV', 'RLPV', 'LVOT', 'RVOT', 'MV', 'TV', 'AV', 'PV', 'PAPAL', 'PAPPM', 'IVS', 'LIVER',
'ANTRUM', 'GBODY', 'FUNDUS', 'PYLORUS', 'DUOD', 'PANC', 'SMA', 'CELIAC', 'SPLV', 'GB', 'COLON', 'RECTUS',
 
'LTIP', 'DIAPHRAGM', 'RKID', 'LKID', 'SPLEEN', 'BLADDER', 'UTERUS', 'PROST', 'SEMV', 'RECTUM', 'BOWEL', 'SIGMOID', 'ASCCOL', 'DESCCOL', 'PSOAS',
'FF_MOR', 'FF_RSUB', 'FF_LSUB', 'FF_SPR', 'FF_PEL', 'FF_LOOP', 'PUBIS', 'ILIUM', 'SACRUM', 'LUNG'];
 
var _di = { DIAPHRAGM: 0.6, LUNG: 3, RIB: 1, PSOAS: 1.5, FF_MOR: 0.15, FF_RSUB: 0.15, FF_LSUB: 0.15, FF_SPR: 0.15, FF_PEL: 0.15, FF_LOOP: 0.3 };
function _eX(sid) {  
var out = [];
for (var s = 1; s < A.SIDS.length; s++) if (foldName(A.SIDS[s]) === sid) out.push(s);
return out;
}
function labels(r, _do) {
var _dG = [], a = r.px * r.px / 100, halfW = r.W * r.px / 2;
LABELLED.forEach(function (sid) {
var _aX = _eX(sid); if (!_aX.length) return;
var c = 0, _dR = 0, _dS = 0, _dd = {};
_aX.forEach(function (s) { c += r.cnt[s]; _dR += r.sx[s]; _dS += r.sy[s]; _dd[s] = 1; });
var min = (sid === 'MV' || sid === 'TV' || sid === 'AV' || sid === 'PV') ? 0.08 : (_di[sid] != null ? Math.max(_di[sid], _do || 0) : (_do || 0.5));
if (c * a < min) return;
var cx = _dR / c, cy = _dS / c;
 
var _bk = Math.round((cx + halfW) / r.px - 0.5), _bl = Math.round((cy - r.yTop) / r.px - 0.5), _k = null, _aM = 1e9;
for (var _an = 0; _an < 60 && !_k; _an += 2) {
for (var _aA = -_an; _aA <= _an; _aA += 1) for (var _az = -_an; _az <= _an; _az += 1) {
if (Math.max(Math.abs(_az), Math.abs(_aA)) !== _an && _an) continue;
var _br = _bk + _az, _bt = _bl + _aA; if (_br < 0 || _bt < 0 || _br >= r.W || _bt >= r.H) continue;
var _ej = r.codes[_bt * r.W + _br] & 255;
if (_dd[_ej]) { var d = _az * _az + _aA * _aA; if (d < _aM) { _aM = d; _k = [_br, _bt]; } }
}
}
if (!_k) return;
_dG.push({ sid: sid, name: A.NAMES[sid] || sid, x: (_k[0] + 0.5) * r.px - halfW, y: r.yTop + (_k[1] + 0.5) * r.px, area: c * a });
});
return _dG;
}
 
var BASE = [], TEX = [];
function _o(m, base, _cv) { if (m == null) return; BASE[m] = base; TEX[m] = _cv; }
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
var OPT = { enhance: false, enhanceGain: 0.55, enhanceLen: 40 };  
function setOptions(_c) { for (var k in _c) if (_c[k] !== undefined) OPT[k] = _c[k]; }
function _ac(x, y, z) {
var h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
h = (h ^ (h >>> 13)) * 1274126177 | 0;
return ((h ^ (h >>> 16)) & 1023) / 511.5 - 1;
}
 
function _bD(x, y, z) {
var _4 = Math.floor(x), _5 = Math.floor(y), _7 = Math.floor(z), _aa = x - _4, _aC = y - _5, _ab = z - _7;
_aa = _aa * _aa * (3 - 2 * _aa); _aC = _aC * _aC * (3 - 2 * _aC); _ab = _ab * _ab * (3 - 2 * _ab);
var a = _ac(_4, _5, _7), b = _ac(_4 + 1, _5, _7), c = _ac(_4, _5 + 1, _7), d = _ac(_4 + 1, _5 + 1, _7);
var e = _ac(_4, _5, _7 + 1), f = _ac(_4 + 1, _5, _7 + 1), g = _ac(_4, _5 + 1, _7 + 1), h = _ac(_4 + 1, _5 + 1, _7 + 1);
var _d2 = a + (b - a) * _aa, _fN = c + (d - c) * _aa, _d3 = e + (f - e) * _aa, _fO = g + (h - g) * _aa;
var _d4 = _d2 + (_fN - _d2) * _aC, _fP = _d3 + (_fO - _d3) * _aC;
return _d4 + (_fP - _d4) * _ab;
}
 
function _ex(r) {
var W = r.W, _3 = r.H, px = r.px, R = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0, halfW = W * px / 2;
var nb = Math.max(64, Math.round(W * 1.2)), nd = Math.ceil(r.D / px) + 1, f = new Float32Array(nb * nd);
for (var b = 0; b < nb; b++) {
var ang = -half + (b / (nb - 1)) * 2 * half, _cr = Math.sin(ang), _bQ = Math.cos(ang), _cB = 0;
for (var d = 0; d < nd; d++) {
var _A = R + d * px, i = Math.floor((_cr * _A + halfW) / px), _e = Math.floor((_bQ * _A - yTop) / px);
if (i >= 0 && _e >= 0 && i < W && _e < _3) { var m = r.codes[_e * W + i] >> 8; if (m === MAT.FLUID || m === MAT.FLUIDB) _cB += px; }
f[b * nd + d] = _cB;
}
}
return { f: f, nb: nb, nd: nd };
}
function shade(r, _cV) {
var W = r.W, _3 = r.H, _ad = new Uint8ClampedArray(W * _3 * 4), p = r.pose, _c = p.apex || p.tip, n = p.n, L = p.L;
var R = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0;
var halfW = W * r.px / 2, g = _cV == null ? 1 : _cV;
var _9 = OPT.enhance ? _ex(r) : null;
for (var _e = 0; _e < _3; _e++) {
var y = yTop + (_e + 0.5) * r.px;
for (var i = 0; i < W; i++) {
var k = _e * W + i, _j = k * 4;
if (!r.inS[k]) { _ad[_j + 3] = 0; continue; }
var x = (i + 0.5) * r.px - halfW, c = r.codes[k], m = c >> 8;
var rho = Math.sqrt(x * x + y * y), depth = rho - R, _cD = 1.05 - 0.4 * (depth / r.D);
if (_9) {
var fb = Math.round((Math.atan2(x, y) + half) / (2 * half) * (_9.nb - 1)), _aS = Math.floor(depth / r.px);
if (fb < 0) fb = 0; else if (fb >= _9.nb) fb = _9.nb - 1;
if (_aS < 0) _aS = 0; else if (_aS >= _9.nd) _aS = _9.nd - 1;
var _cS = _9.f[fb * _9.nd + _aS];
if (_cS > 0 && m !== MAT.FLUID && m !== MAT.FLUIDB && m !== MAT.SHADOW) _cD *= 1 + OPT.enhanceGain * Math.min(1, _cS / OPT.enhanceLen);
}
var _bF = _c[0] + n[0] * y + L[0] * x, _a7 = _c[1] + n[1] * y + L[1] * x, _bG = _c[2] + n[2] * y + L[2] * x;
var _au = _bD(_bF / 1.4, _a7 / 1.4, _bG / 1.4) * 0.7 + _bD(_bF / 3.7 + 17, _a7 / 3.7, _bG / 3.7) * 0.5;
var v = (BASE[m] || 0) * (1 + (TEX[m] || 0) * _au);
if (m === MAT.BLOOD || m === MAT.FLUID) v = 0.012 + 0.012 * _au;
else if (m === MAT.FLUIDB) { v = 0.012 + 0.012 * _au; var _cG = _bD(_bF / 1.1 + 31, _a7 / 1.1, _bG / 1.1); if (_cG > 0.62) v = 0.55 + (_cG - 0.62) * 2; }
else if (m === MAT.SOLID) { var _ar = _bD(_bF / 2.6 + 7, _a7 / 2.6, _bG / 2.6); v = 0.5 + 0.28 * _ar + 0.12 * _au; }
else if (m === MAT.MUSCLE) { v = 0.28 + 0.1 * _au + 0.08 * Math.sin((_a7) * 1.3 + _au * 2); }
if (m === MAT.SHADOW && r.blk) {  
var _aq = Math.round((Math.atan2(x, y) + half) / (2 * half) * (r.blk.nb - 1));
if (_aq < 0) _aq = 0; else if (_aq >= r.blk.nb) _aq = r.blk.nb - 1;
if (r.blk.k[_aq] === 1) {  
var _A = depth / r.blk.d[_aq], _cf = Math.round(_A);
if (_cf >= 2 && Math.abs(_A - _cf) * r.blk.d[_aq] < 1.3) v = 0.34 / _cf;
else v += 0.05 * Math.max(0, _au);  
}
}
if (depth < 2.5) v = Math.max(v, 0.5 - depth * 0.1);  
var edge = Math.abs(Math.atan2(x, y)) / half; if (edge > 0.92) v *= 1 - (edge - 0.92) * 5;
v = Math.max(0, v * _cD * g);
var _b0 = Math.pow(v, 0.85) * 255;
_ad[_j] = _b0; _ad[_j + 1] = _b0 * 0.985; _ad[_j + 2] = _b0 * 0.95; _ad[_j + 3] = 255;
}
}
return _ad;
}
function outline(r, _e0) {
var pts = [], R = r.R || 0, half = r.half || Math.PI / 4, D = r.D, k, ang, n = _e0 || 24;
for (k = 0; k <= n; k++) { ang = -half + (2 * half) * k / n; pts.push([Math.sin(ang) * (R + D), Math.cos(ang) * (R + D)]); }
if (R > 0) for (k = n; k >= 0; k--) { ang = -half + (2 * half) * k / n; pts.push([Math.sin(ang) * R, Math.cos(ang) * R]); }
else pts.push([0, 0]);
return pts;
}
Z$.Echo = { raster: raster, areas: areas, labels: labels, shade: shade, outline: outline, foldName: foldName, geom: geom, BASE: BASE, TEX: TEX, HALF: Math.PI / 4, setOptions: setOptions, OPT: OPT, LABELLED: LABELLED };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, V = Z$.V, _p = Z$.Body, DEG = V.DEG;
var _bU = 'abdominal';
function setConvention(c) { _bU = c === 'cardiac' ? 'cardiac' : 'abdominal'; }
function convention() { return _bU; }
var _at = 'supine';
function setPosition(p) { _at = p || 'supine'; _p.setPosition(_at); }
function positionFor() { return _at; }
function position() { return _at; }
var PROBE = { R: 60, fov: 65 };  
var WINDOWS = {}, ORDER = [];
function setWindows(table, order) {
WINDOWS = table; ORDER = order || Object.keys(table);
TTE.WINDOWS = WINDOWS; TTE.ORDER = ORDER;
}
function clampState(w, st) {
var W = WINDOWS[w], _c = {};
_c.u = Math.max(W.u[0], Math.min(W.u[1], st.u));
_c.v = Math.max(W.v[0], Math.min(W.v[1], st.v));
_c.rot = Math.max(-W.lim.rot, Math.min(W.lim.rot, st.rot || 0));
_c.fan = Math.max(-W.lim.fan, Math.min(W.lim.fan, st.fan || 0));
_c.rock = Math.max(-W.lim.rock, Math.min(W.lim.rock, st.rock || 0));
if (W.press) _c.press = Math.max(W.press[0], Math.min(W.press[1], st.press || 0));
return _c;
}
function pose(w, state) {
var W = WINDOWS[w]; if (!W) return null;
var st = clampState(w, state);
_p.setPosition(_at);
var S = _p.surface(st.u, st.v, W); if (!S) return null;
var _aj = S.n, base = S.p;
if (W.press && st.press) {
base = V.add(S.p, V.mul(_aj, st.press));  
var _dU = W.pressTilt ? (W.tiltV ? Math.max(0, Math.min(1, (st.v - W.tiltV[0]) / (W.tiltV[1] - W.tiltV[0]))) : 1) : 0;
if (_dU > 0) {
var ax = V.norm(V.cross(_aj, [0, 0, 1]));
_aj = V.norm(V.rot(_aj, ax, _dU * (st.press / W.press[1]) * W.pressTilt * DEG));
}
}
var i = V.perp(W.i0 || [0, 0, 1], _aj);  
i = V.rot(i, _aj, st.rot * DEG);  
var e = V.cross(_aj, i);  
var n = V.rot(_aj, i, st.fan * DEG);  
e = V.rot(e, i, st.fan * DEG);
n = V.rot(n, e, st.rock * DEG);  
i = V.rot(i, e, st.rock * DEG);
var L = _bU === 'cardiac' ? i : V.mul(i, -1);
var N = V.norm(V.cross(L, n)), Nc = V.norm(V.cross(i, n));
n = V.norm(n);
var tip = V.add(base, V.mul(n, 2)), _cp = W.probe || PROBE;
return { tip: tip, apex: V.sub(tip, V.mul(n, _cp.R)), R: _cp.R, fov: _cp.fov, n: n, L: V.norm(L), N: N, Nc: Nc, i: V.norm(i), t: V.norm(e),
state: st, win: w, surf: S.p, pos: _at };
}
 
function centreBlock(p, depth) {
var A = Z$.Anatomy, _c = p.tip, n = p.n;
for (var t = 1.5; t < depth; t += 1) {
if (A.blocking(_c[0] + n[0] * t, _c[1] + n[1] * t, _c[2] + n[2] * t)) return t;
}
return null;
}
var TTE = Z$.TTE = {
WINDOWS: WINDOWS, ORDER: ORDER, PROBE: PROBE, setWindows: setWindows, pose: pose, clampState: clampState, centreBlock: centreBlock,
setConvention: setConvention, convention: convention,
setPosition: setPosition, positionFor: positionFor, position: position, positionOverride: function () { return _at; }
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, PROBE = { R: 60, fov: 65 };
var WINDOWS = {
ruq: {
id: 'ruq', name: 'Right flank', pos: 'supine', side: 'right', phi0: -90,
home: { u: 0, v: -200, rot: 0, fan: 0, rock: 0, press: 0 },
u: [-55, 40], v: [-270, -150],
i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
depth: 160, depthRange: [120, 200], probe: PROBE,
hint: 'Right mid-axillary line, between the lower ribs, indicator toward the head.'
},
luq: {
id: 'luq', name: 'Left flank', pos: 'supine', side: 'left', phi0: 115,
home: { u: 0, v: -185, rot: 0, fan: 0, rock: 0, press: 0 },
u: [-40, 40], v: [-250, -130],
i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
depth: 160, depthRange: [120, 200], probe: PROBE,
hint: 'Left posterior axillary line — higher and further back than on the right — indicator toward the head, knuckles on the bed.'
},
pelvis: {
id: 'pelvis', name: 'Suprapubic', pos: 'supine', side: 'front',
home: { u: -12, v: -362, rot: 0, fan: 0, rock: 0, press: 4 },
u: [-62, 38], v: [-395, -330],
press: [0, 40], pressTilt: 0,
i0: [0, 0, 1], lim: { rot: 180, fan: 60, rock: 60 },
depth: 140, depthRange: [100, 180], probe: PROBE,
hint: 'Just above the pubic bone in the midline; aim down into the pelvis, behind the bone.'
}
};
Z$.TTE.setWindows(WINDOWS, ['ruq', 'luq', 'pelvis']);
Z$.Echo.setOptions({ enhance: true });  
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, V = Z$.V, A = Z$.Anatomy, _p = Z$.Body, _D = Z$.Abdomen, Echo = Z$.Echo, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var DEG = V.DEG, X0 = _p.P.X0, _N = _D.S, GBRIGHT = MAT.GBRIGHT;
 
MAT.KPYR = 40; MAT.KCORTB = 41; MAT.CLOT = 42; MAT.MASS = 43;
function _o(m, base, _cv) { Echo.BASE[m] = base; Echo.TEX[m] = _cv; }
_o(MAT.KPYR, 0.10, 0.35);  
_o(MAT.KCORTB, 0.40, 0.35);  
_o(MAT.CLOT, 0.36, 0.55);  
_o(MAT.MASS, 0.20, 0.45);  
 
var S = {};
['RK_UP', 'RK_LO', 'RK_HIL', 'RK_PYR', 'RK_CAV', 'RK_ERP', 'RK_CYST', 'RK_CYST_W', 'RK_MASS', 'RK_STONE', 'RK_VEIN',
'LK_UP', 'LK_LO', 'LK_HIL', 'LK_PYR', 'LK_CAV', 'LK_ERP', 'LK_CYST', 'LK_CYST_W', 'LK_MASS', 'LK_STONE', 'LK_VEIN',
'BL_NECK', 'FOLEY', 'FOLEY_W', 'CATH', 'CLOT'].forEach(function (s) { S[s] = sid(s); });
var _g = A.NAMES;
_g.RK_UP = 'Upper pole'; _g.RK_LO = 'Lower pole'; _g.RK_HIL = 'Hilum'; _g.RK_PYR = 'Pyramid'; _g.RK_CAV = 'Collecting system'; _g.RK_ERP = 'Extra-renal pelvis';
_g.RK_CYST = 'Cyst'; _g.RK_MASS = 'Mass'; _g.RK_STONE = 'Stone'; _g.RK_VEIN = 'Renal vein';
_g.LK_UP = 'Upper pole'; _g.LK_LO = 'Lower pole'; _g.LK_HIL = 'Hilum'; _g.LK_PYR = 'Pyramid'; _g.LK_CAV = 'Collecting system'; _g.LK_ERP = 'Extra-renal pelvis';
_g.LK_CYST = 'Cyst'; _g.LK_MASS = 'Mass'; _g.LK_STONE = 'Stone'; _g.LK_VEIN = 'Renal vein';
_g.BL_NECK = 'Bladder neck'; _g.FOLEY = 'Foley balloon'; _g.CATH = 'Catheter'; _g.CLOT = 'Echodensity';
['RK_CAV', 'LK_CAV', 'RK_ERP', 'LK_ERP', 'RK_CYST', 'LK_CYST', 'RK_MASS', 'LK_MASS', 'RK_STONE', 'LK_STONE', 'FOLEY', 'CLOT', 'CATH'].forEach(function (s) { if (Echo.LABELLED.indexOf(s) < 0) Echo.LABELLED.push(s); });
 
var K = {
PFAT: _D.K.PFAT, CAPSULE: _D.K.CAPSULE,  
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
 
function _cM(x, a, b) { return x < a ? a : x > b ? b : x; }
function _al(_f, c, r) { var a = (_f[0] - c[0]) / r[0], b = (_f[1] - c[1]) / r[1], d = (_f[2] - c[2]) / r[2]; return Math.sqrt(a * a + b * b + d * d); }
function _0(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
 
function _a5(_f, a, b) {
var _b = b[0] - a[0], _d = b[1] - a[1], _i = b[2] - a[2], L2 = _b * _b + _d * _d + _i * _i || 1e-9;
var t = ((_f[0] - a[0]) * _b + (_f[1] - a[1]) * _d + (_f[2] - a[2]) * _i) / L2; t = _cM(t, 0, 1);
return Math.hypot(_f[0] - a[0] - _b * t, _f[1] - a[1] - _d * t, _f[2] - a[2] - _i * t);
}
 
function _dF(_f, d, c, r) {
var _r = 0, _y = 200;
for (var k = 0; k < 30; k++) { var m = (_r + _y) / 2; if (_al([_f[0] + d[0] * m, _f[1] + d[1] * m, _f[2] + d[2] * m], c, r) <= 1) _r = m; else _y = m; }
return (_r + _y) / 2;
}
 
var _bv = _D.organs();
function _cJ(side, _Q) {
var base = side === 'right' ? _bv.RKID : _bv.LKID;
var eL = base.ax[0], _ce = side === 'right' ? K.FRAME.medial : [-K.FRAME.medial[0], K.FRAME.medial[1], K.FRAME.medial[2]];
var eM = V.perp(_ce, eL), eA = side === 'right' ? V.norm(V.cross(eL, eM)) : V.norm(V.cross(eM, eL));  
var s = _Q.length / K.LENGTH.normal, r = [K.OUTER[0] * s, K.OUTER[1] * s, K.OUTER[2] * s];
var _a = { side: side, c: base.c.slice(), eL: eL, eM: eM, eA: eA, r: r, rFat: [r[0] + K.PFAT, r[1] + K.PFAT, r[2] + K.PFAT],
pad: Math.max(r[0], r[1], r[2]) + K.PFAT + 16, cortex: _Q.cortex, cortexMat: _Q.echo === 'increased' ? MAT.KCORTB : MAT.KCORTEX,
grade: _Q.hydro, extra: _Q.extra, pre: side === 'right' ? 'RK_' : 'LK_' };
_a.sinus = { c: [0, K.SINUS.shift * s, 0], r: [r[0] * K.SINUS.f[0], r[1] * K.SINUS.f[1], r[2] * K.SINUS.f[2]] };
_a.hil = { dir: [0, Math.cos(K.HILUM.ang * DEG), Math.sin(K.HILUM.ang * DEG)], r: K.HILUM.r * s };
_a.hil.exit = _dF(_a.sinus.c, _a.hil.dir, [0, 0, 0], r);  
_a.hil.reach = _a.hil.exit + K.HILUM.reach;
 
var _b9 = K.CAPSULE + _Q.cortex, _aW = [r[0] - _b9, r[1] - _b9, r[2] - _b9];
var prominent = _Q.extra === 'prominent';
_a.pyr = [];
K.PYR.at.forEach(function (pa) {
var p = pa[0], _dB = pa[1] * DEG, w = Math.sqrt(Math.max(0, 1 - p * p));
var _bc = [_aW[0] * p, -_aW[1] * w * Math.cos(_dB), _aW[2] * w * Math.sin(_dB)];  
var dir = V.norm(V.sub(_a.sinus.c, _bc)), _fF = _dF(_a.sinus.c, V.mul(dir, -1), _a.sinus.c, _a.sinus.r);
var apex = V.sub(_a.sinus.c, V.mul(dir, _fF)), h = _0(_bc, apex) * (prominent ? K.PYR.prominentGrow : 1);
if (h < K.PYR.minH) return;
var rb = _cM(K.PYR.rbFrac * h, K.PYR.rbMin, K.PYR.rbMax);
if (prominent) _bc = V.sub(apex, V.mul(dir, h));
_a.pyr.push({ p: p, ang: pa[1], base: _bc, apex: apex, dir: dir, out: V.mul(dir, -1), h: h, rb: rb });
});
 
var g = K.GRADE[_Q.hydro] || K.GRADE.none, tree = [], ap = g.ap;
_a.g = g; _a.tree = tree;
var hubU = [_a.sinus.r[0] * K.PELVIS.hub, _a.sinus.c[1], 0], hubL = [-_a.sinus.r[0] * K.PELVIS.hub, _a.sinus.c[1], 0], _b1 = [0, _a.sinus.c[1] - 0.55 * _a.sinus.r[1], 0];
var _cl = [0, _a.sinus.c[1] + K.PELVIS.shift, 0];
_a.hubs = { U: hubU, L: hubL, M: _b1 }; _a.pelvisC = _cl;
if (ap > 0) {
tree.push({ t: 'E', c: _cl, r: [K.PELVIS.f[0] * ap / 2, K.PELVIS.f[1] * ap / 2, K.PELVIS.f[2] * ap / 2] });
[hubU, hubL, _b1].forEach(function (_aD) { tree.push({ t: 'T', a: _cl, b: _aD, r: g.major }); tree.push({ t: 'S', c: _aD, r: g.major * 1.2 }); });
if (g.minor > 0) _a.pyr.forEach(function (_h) {
var _aD = _h.p > 0.15 ? hubU : _h.p < -0.15 ? hubL : _b1;
var _aI = g.cupFrac ? Math.max(g.cupOff, g.cupFrac * _h.h) : g.cupOff, _fi = g.cupFrac ? Math.max(g.minor, g.cupFrac * _h.h) : g.minor;
var _cO = V.add(_h.apex, V.mul(_h.out, _aI));
tree.push({ t: 'T', a: _aD, b: _cO, r: g.minor * 0.75 }); tree.push({ t: 'S', c: _cO, r: _fi });
});
}
var _ca = K.CAPSULE + (g.cortexMin != null ? Math.min(g.cortexMin, _Q.cortex) : _Q.cortex);
_a.cap = [r[0] - _ca, r[1] - _ca, r[2] - _ca];
 
var _a8 = K.EXTRA, _q = _Q.extra;
function _dQ(p, _bK, _A) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = _bK * DEG; return [_A[0] * p, -_A[1] * w * Math.cos(a), _A[2] * w * Math.sin(a)]; }
function _dv(_a4) { return V.norm([_a4[0] / (r[0] * r[0]), _a4[1] / (r[1] * r[1]), _a4[2] / (r[2] * r[2])]); }
if (_q === 'cyst' || _q === 'complex') {
var _ar = _a8[_q], at = _ar.at[side], _dP = _dQ(at[0], at[1], r), n = _dv(_dP);
_a.cyst = { c: V.add(_dP, V.mul(n, _ar.out - _ar.r)), r: _ar.r, wall: _ar.wall, septum: _q === 'complex' ? V.norm([0.4, 0.8, 0.45]) : null };
} else if (_q === 'parapelvic') {
var _co = _a8.parapelvic; _a.cyst = { c: V.add(_a.sinus.c, _co.c), r: _co.r, wall: _co.wall, septum: null };
} else if (_q === 'mass') {
var _aH = _a8.mass, _dm = _aH.at[side], _dq = _dQ(_dm[0], _dm[1], r), _eY = _dv(_dq), _O = V.add(_dq, V.mul(_eY, _aH.out - _aH.r[0]));
_a.mass = [{ c: _O, r: _aH.r[0] }, { c: V.add(_O, [7, -4, 3]), r: _aH.r[1] }, { c: V.add(_O, [-6, -2, -5]), r: _aH.r[2] }];
} else if (_q === 'erp') {
var _aR = _a8.erp, _ev = V.add(V.add(_a.sinus.c, V.mul(_a.hil.dir, _a.hil.exit + _aR.out)), [0, 0, _aR.ant[side] * s]);
_a.erp = { c: _ev, r: [_aR.ap / 2 * 1.3, _aR.ap / 2 * 1.15, _aR.ap / 2 * 1.1] };
} else if (_q === 'stone') {
var _r = null; _a.pyr.forEach(function (_h) { if (!_r || _h.p < _r.p) _r = _h; });
_a.stone = { c: V.add(_r.apex, V.mul(_r.dir, 2.5)), r: _a8.stone.r };
}
 
var _bE = _q === 'vessels' ? K.VEIN.dilated : K.VEIN.r, _aE = _a.hil.dir, _d1 = [0, -_aE[2] * K.VEIN.ant, _aE[1] * K.VEIN.ant];  
_a.vein = [{ a: V.add(V.add(_a.sinus.c, V.mul(_aE, K.VEIN.in)), _d1), b: V.add(V.add(_a.sinus.c, V.mul(_aE, _a.hil.exit + K.VEIN.len)), _d1), r: _bE }];
if (_q === 'vessels') _a.vein.push({ a: V.add(V.add(_a.sinus.c, V.mul(_aE, K.VEIN.in + 4)), [0, 0, -2.2 * _bE]), b: V.add(V.add(_a.sinus.c, V.mul(_aE, _a.hil.exit + K.VEIN.len)), [0, 0, -2.2 * _bE]), r: _bE * 0.7 });  
_a.pyrDark = prominent ? K.PYR.prominentDark : null;
_a.sids = { K: side === 'right' ? _N.RKID : _N.LKID, C: side === 'right' ? _N.RKID_C : _N.LKID_C, SN: side === 'right' ? _N.RKID_S : _N.LKID_S, F: side === 'right' ? _N.RPFAT : _N.LPFAT,
UP: S[_a.pre + 'UP'], LO: S[_a.pre + 'LO'], HIL: S[_a.pre + 'HIL'], PYR: S[_a.pre + 'PYR'], CAV: S[_a.pre + 'CAV'], ERP: S[_a.pre + 'ERP'],
CYST: S[_a.pre + 'CYST'], CYSTW: S[_a.pre + 'CYST_W'], MASS: S[_a.pre + 'MASS'], STONE: S[_a.pre + 'STONE'], VEIN: S[_a.pre + 'VEIN'] };
return _a;
}
function local(_a, x, y, z) { var _b = x - _a.c[0], _d = y - _a.c[1], _i = z - _a.c[2]; return [_b * _a.eL[0] + _d * _a.eL[1] + _i * _a.eL[2], _b * _a.eM[0] + _d * _a.eM[1] + _i * _a.eM[2], _b * _a.eA[0] + _d * _a.eA[1] + _i * _a.eA[2]]; }
function world(_a, _f) { return [_a.c[0] + _f[0] * _a.eL[0] + _f[1] * _a.eM[0] + _f[2] * _a.eA[0], _a.c[1] + _f[0] * _a.eL[1] + _f[1] * _a.eM[1] + _f[2] * _a.eA[1], _a.c[2] + _f[0] * _a.eL[2] + _f[1] * _a.eM[2] + _f[2] * _a.eA[2]]; }
function _dV(tree, _f) {
for (var i = 0; i < tree.length; i++) {
var e = tree[i];
if (e.t === 'S') { if (_0(_f, e.c) <= e.r) return true; }
else if (e.t === 'T') { if (_a5(_f, e.a, e.b) <= e.r) return true; }
else if (_al(_f, e.c, e.r) <= 1) return true;
}
return false;
}
function _eJ(_a, _f) {  
var d = V.sub(_f, _a.sinus.c), t = V.dot(d, _a.hil.dir);
if (t < 0 || t > _a.hil.reach) return false;
return Math.hypot(d[0] - _a.hil.dir[0] * t, d[1] - _a.hil.dir[1] * t, d[2] - _a.hil.dir[2] * t) <= _a.hil.r;
}
function _fd(_a, _f) {
for (var i = 0; i < _a.pyr.length; i++) {
var _h = _a.pyr[i], t = (_f[0] - _h.apex[0]) * _h.out[0] + (_f[1] - _h.apex[1]) * _h.out[1] + (_f[2] - _h.apex[2]) * _h.out[2];
if (t < 0 || t > _h.h) continue;
var _q = _f[0] - _h.apex[0] - _h.out[0] * t, _w = _f[1] - _h.apex[1] - _h.out[1] * t, _x = _f[2] - _h.apex[2] - _h.out[2] * t;
if (_q * _q + _w * _w + _x * _x <= (_h.rb * t / _h.h) * (_h.rb * t / _h.h)) return true;
}
return false;
}
 
function _dg(_a, x, y, z) {
var _b = x - _a.c[0], _d = y - _a.c[1], _i = z - _a.c[2];
if (_b * _b + _d * _d + _i * _i > _a.pad * _a.pad) return 0;
var _f = local(_a, x, y, z), _B = _a.sids, d, _j;
 
if (_a.cyst) { d = _0(_f, _a.cyst.c); if (d <= _a.cyst.r) { if (d > _a.cyst.r - _a.cyst.wall) return GBRIGHT * 256 + _B.CYSTW; if (_a.cyst.septum && Math.abs(V.dot(V.sub(_f, _a.cyst.c), _a.cyst.septum)) <= 0.6) return GBRIGHT * 256 + _B.CYSTW; return MAT.FLUID * 256 + _B.CYST; } }
if (_a.mass) for (var i = 0; i < _a.mass.length; i++) if (_0(_f, _a.mass[i].c) <= _a.mass[i].r) return MAT.MASS * 256 + _B.MASS;
if (_a.erp && _al(_f, _a.erp.c, _a.erp.r) <= 1) return MAT.FLUID * 256 + _B.ERP;
_j = _al(_f, [0, 0, 0], _a.r);
var _bs = _eJ(_a, _f), v;
if (_j > 1) {
if (_a.tree.length && _bs && _dV(_a.tree, _f)) return MAT.FLUID * 256 + _B.CAV;  
for (v = 0; v < _a.vein.length; v++) if (_a5(_f, _a.vein[v].a, _a.vein[v].b) <= _a.vein[v].r) return MAT.BLOOD * 256 + _B.VEIN;
if (_al(_f, [0, 0, 0], _a.rFat) <= 1) return MAT.PFAT * 256 + _B.F;
return 0;
}
var rho = Math.hypot(_f[0], _f[1], _f[2]), depth = rho * (1 / _j - 1);  
if (depth <= K.CAPSULE && !_bs) return GBRIGHT * 256 + _B.C;  
if (_a.stone && _0(_f, _a.stone.c) <= _a.stone.r) return MAT.BONE * 256 + _B.STONE;
if (_a.tree.length && (_bs || _al(_f, [0, 0, 0], _a.cap) <= 1) && _dV(_a.tree, _f)) return MAT.FLUID * 256 + _B.CAV;  
for (v = 0; v < _a.vein.length; v++) if (_a5(_f, _a.vein[v].a, _a.vein[v].b) <= _a.vein[v].r) return MAT.BLOOD * 256 + _B.VEIN;
if (_al(_f, _a.sinus.c, _a.sinus.r) <= 1) return MAT.KSINUS * 256 + _B.SN;
if (_bs) return MAT.KSINUS * 256 + _B.HIL;
if (_fd(_a, _f)) return MAT.KPYR * 256 + _B.PYR;
var pole = _f[0] > _a.r[0] - 15 ? _B.UP : _f[0] < 15 - _a.r[0] ? _B.LO : _B.K;
return _a.cortexMat * 256 + pole;
}
 
function _dc(e, x, y, z) {
var _b = x - e.c[0], _d = y - e.c[1], _i = z - e.c[2], a = e.ax, _cm = K.PFAT + 0.5;
var _R = (_b * a[0][0] + _d * a[0][1] + _i * a[0][2]) / (e.r[0] + _cm), _S = (_b * a[1][0] + _d * a[1][1] + _i * a[1][2]) / (e.r[1] + _cm), _I = (_b * a[2][0] + _d * a[2][1] + _i * a[2][2]) / (e.r[2] + _cm);
return _R * _R + _S * _S + _I * _I <= 1;
}
 
var _m = null;  
function shapeQ(b, x, y, z) {  
var u = Math.abs(x - b.c[0]) / b.ax[0], w = (z - b.c[2]) / b.ax[2], by = b.ax[1];
if (b.taper && w > 0) by *= 1 - b.taper * w;  
var v = Math.abs(y - b.c[1]) / by, _ed = Math.abs(w), n = b.n;
return Math.pow(Math.pow(u, n) + Math.pow(v, n) + Math.pow(_ed, n), 1 / n);
}
function shapeVolumeFactor(n) {  
function _dj(x) { var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); var s = 1.000000000190015; for (var _e = 0; _e < 6; _e++) s += c[_e] / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
return Math.exp(3 * _dj(1 + 1 / n) - _dj(1 + 3 / n));
}
function bladderScale(shape, mL) {  
var T = Z$.BLADDER && Z$.BLADDER.tables && Z$.BLADDER.tables[shape];
if (T && T.length > 1) {
if (mL <= T[0][1]) return T[0][0];
for (var i = 1; i < T.length; i++) if (mL <= T[i][1]) { var f = (mL - T[i - 1][1]) / (T[i][1] - T[i - 1][1]); return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f; }
var a = T[T.length - 2], b = T[T.length - 1]; return b[0] + (mL - b[1]) / (b[1] - a[1]) * (b[0] - a[0]);
}
var _E = K.BLADDER.shapes[shape], base = K.BLADDER.base, f = shapeVolumeFactor(_E.n) * (_E.taper ? 1 - 0.2 * _E.taper : 1);
return Math.cbrt(mL * 1000 / (f * 8 * base[0] * base[1] * base[2]));
}
function buildBladder(_U, sex) {
var _cs = K.BLADDER.shapes[_U.shape] ? _U.shape : 'ellipsoid', _E = K.BLADDER.shapes[_cs];
var mL = typeof _U.volume === 'number' ? _U.volume : (K.BLADDER.presets[_U.volume] != null ? K.BLADDER.presets[_U.volume] : K.BLADDER.presets.full);
var k = bladderScale(_cs, mL), base = K.BLADDER.base;
var ax = [base[0] * k, base[1] * k, base[2] * k];
var wall = _U.wall === 'thick' ? K.BLADDER.wall.thick : (mL <= 25 ? K.BLADDER.wall.empty : K.BLADDER.wall.normal);
var b = { c: [X0, K.BLADDER.front - ax[1], K.BLADDER.floor + ax[2]], ax: ax, n: _E.n, taper: _E.taper || 0, wall: wall, mL: mL, k: k, shape: _cs, f: _E.f, foley: _U.foley === 'balloon', contents: _U.contents };
b.br = Math.max(ax[0], ax[1], ax[2]) + wall + 2;
if (b.foley) {
var R = K.FOLEY.R;
b.balloon = { c: [X0, b.c[1] - 0.1 * ax[1], K.BLADDER.floor + R + 1], r: R };
b.shaft = { a: b.balloon.c, b: [X0, b.c[1] - 0.1 * ax[1] - 4, _p.P.zPubis - 2], r: K.FOLEY.shaft };
b.br = Math.max(b.br, _0(b.balloon.c, b.c) + R + wall + 2);
}
if (_U.contents === 'clot') {
var _bV = K.CLOT.r, _O = [X0 + 4, b.c[1] - 0.5 * ax[1], b.c[2] - 0.25 * ax[2]];
b.clot = [{ c: _O, r: _bV[0] }, { c: V.add(_O, [8, 2, 5]), r: _bV[1] }, { c: V.add(_O, [-7, 3, -4]), r: _bV[2] }];
}
b.neckZ = b.c[2] - ax[2] + 10;
return b;
}
function _ee(b, x, y, z) {
var _b = x - b.c[0], _d = y - b.c[1], _i = z - b.c[2];
if (_b * _b + _d * _d + _i * _i > b.br * b.br) return 0;
var _j = shapeQ(b, x, y, z), rho = Math.hypot(_b, _d, _i) || 1e-6, _ep = rho * (1 - 1 / _j);  
var _eK = _j <= 1, _bg = b.balloon ? _0([x, y, z], b.balloon.c) - b.balloon.r : 1e9;
if (b.shaft && _a5([x, y, z], b.shaft.a, b.shaft.b) <= b.shaft.r && _bg > 0) {
return (_a5([x, y, z], b.shaft.a, b.shaft.b) <= K.FOLEY.lumen ? MAT.FLUID : GBRIGHT) * 256 + S.CATH;
}
if (_bg <= 0) return (_bg > -K.FOLEY.wall ? GBRIGHT * 256 + S.FOLEY_W : MAT.FLUID * 256 + S.FOLEY);
if (_eK) {
if (b.clot) for (var i = 0; i < b.clot.length; i++) if (_0([x, y, z], b.clot[i].c) <= b.clot[i].r) return MAT.CLOT * 256 + S.CLOT;
return MAT.FLUID * 256 + (z < b.neckZ && Math.abs(_b) < 14 ? S.BL_NECK : _N.BLADDER);
}
if (_ep <= b.wall || _bg <= b.wall) return GBRIGHT * 256 + _N.BLADDER_W;
return 0;
}
 
var CASE = {
right: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
left: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' },
sex: 'f', fluid: 0
};
var _ae = { right: null, left: null };
function getCase() { return JSON.parse(JSON.stringify(CASE)); }
function _dn(_bi, src) { for (var k in src) if (src[k] !== undefined) { if (src[k] && typeof src[k] === 'object' && _bi[k] && typeof _bi[k] === 'object') _dn(_bi[k], src[k]); else _bi[k] = src[k]; } }
function apply() {
_ae.right = _cJ('right', CASE.right); _ae.left = _cJ('left', CASE.left);
_m = buildBladder(CASE.bladder, CASE.sex);
_D.K.BLADDER.renal = { c: _m.c.slice(), r: [_m.ax[0], _m.ax[2], _m.ax[1]], w: _m.wall, mL: _m.mL };
_D.setCase({ volume: CASE.fluid || 0, source: 'pelvis', sex: CASE.sex, bladder: 'renal', position: 'supine' });
}
function setCase(c) { if (c) _dn(CASE, c); apply(); return getCase(); }
 
function kidneyPreset(side, _c) {
var k = {};
if (_c.length != null) k.length = typeof _c.length === 'number' ? _c.length : K.LENGTH[_c.length] || K.LENGTH.normal;
if (_c.cortex != null) k.cortex = typeof _c.cortex === 'number' ? _c.cortex : K.CORTEX[_c.cortex] || K.CORTEX.normal;
if (_c.hydro != null) k.hydro = _c.hydro; if (_c.echo != null) k.echo = _c.echo; if (_c.extra != null) k.extra = _c.extra;
var c = {}; c[side] = k; return setCase(c);
}
 
var _d7 = _D.classify;
function classify(x, y, z) {
var g;
if (z > -275 && z < -90) {
g = _dg(_ae.right, x, y, z); if (g) return g;
g = _dg(_ae.left, x, y, z); if (g) return g;
if (_dc(_bv.RKID, x, y, z) || _dc(_bv.LKID, x, y, z)) return 0;  
}
if (z < -290) {
g = _ee(_m, x, y, z); if (g) return g;
var _F = _D.organs().BL;  
if (_F) { var _b = x - _F.c[0], _d = y - _F.c[1], _i = z - _F.c[2]; if (_b * _b + _d * _d + _i * _i <= (_F.br + _F.w + 1) * (_F.br + _F.w + 1)) {
var a = _F.ax, _R = (_b * a[0][0] + _d * a[0][1] + _i * a[0][2]) / (_F.r[0] + _F.w), _S = (_b * a[1][0] + _d * a[1][1] + _i * a[1][2]) / (_F.r[1] + _F.w), _I = (_b * a[2][0] + _d * a[2][1] + _i * a[2][2]) / (_F.r[2] + _F.w);
if (_R * _R + _S * _S + _I * _I <= 1) return MAT.SOFT * 256 + _N.POUCH; } }
}
return _d7(x, y, z);
}
_p.setAbdomen(classify);
 
function _K(side) { return _ae[side]; }
function _bB(_a, p, _bK) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = _bK * DEG; return world(_a, [_a.r[0] * p, -_a.r[1] * w * Math.cos(a), _a.r[2] * w * Math.sin(a)]); }
var L = {};
['right', 'left'].forEach(function (side) {
var P = side === 'right' ? 'RK_' : 'LK_';
L[P + 'C'] = function () { return _K(side).c.slice(); };
L[P + 'UP'] = function () { return world(_K(side), [_K(side).r[0] - 6, 0, 0]); };
L[P + 'LO'] = function () { return world(_K(side), [6 - _K(side).r[0], 0, 0]); };
L[P + 'HIL'] = function () { var _a = _K(side); return world(_a, V.add(_a.sinus.c, V.mul(_a.hil.dir, _a.hil.exit))); };
L[P + 'SIN'] = function () { var _a = _K(side); return world(_a, _a.sinus.c); };
L[P + 'LAT'] = function () { return _bB(_K(side), 0, 0); };
L[P + 'ANT'] = function () { return _bB(_K(side), 0, 90); };
L[P + 'POST'] = function () { return _bB(_K(side), 0, -90); };
L[P + 'MED'] = function () { return _bB(_K(side), 0, 180); };
});
L.BL_C = function () { return _m.c.slice(); };
L.BL_DOME = function () { return [_m.c[0], _m.c[1], _m.c[2] + _m.ax[2]]; };
L.BL_BASE = function () { return [_m.c[0], _m.c[1], _m.c[2] - _m.ax[2]]; };
L.BL_R = function () { return [_m.c[0] - _m.ax[0], _m.c[1], _m.c[2]]; };
L.BL_L = function () { return [_m.c[0] + _m.ax[0], _m.c[1], _m.c[2]]; };
L.BL_NECK = function () { return [_m.c[0], _m.c[1] - 0.1 * _m.ax[1], _m.c[2] - _m.ax[2] + 5]; };
L.BL_BACK = function () { return [_m.c[0], _m.c[1] - _m.ax[1] - 8, _m.c[2]]; };
L.SPL_UP = _D.L.SPL_UP; L.SPL_C = _D.L.SPL_C; L.LDIA = _D.L.LDIA; L.RDOME = _D.L.RDOME; L.LTIP = _D.L.LTIP;
L.UT_C = _D.L.UT_C; L.PR_C = _D.L.PR_C; L.RECT = _D.L.RECT;
function sampleCode(r, pose, _a4) {
var rel = V.sub(_a4, pose.apex || pose.tip), x = V.dot(rel, pose.L), y = V.dot(rel, pose.n), d = Math.abs(V.dot(rel, pose.N));
if (d > 2.5) return null;  
var i = Math.floor((x + r.W * r.px / 2) / r.px), _e = Math.floor((y - r.yTop) / r.px);
if (i < 0 || _e < 0 || i >= r.W || _e >= r.H || !r.inS[_e * r.W + i]) return null;
return r.codes[_e * r.W + i];
}
function sinusFat(side, r, pose) {
var _a = _ae[side], cav = _a.sids.CAV, sin = _a.sids.SN, hil = _a.sids.HIL, inSin = 0, fat = 0, _cL = 0, halfW = r.W * r.px / 2, _c = pose.apex || pose.tip;
for (var _e = 0; _e < r.H; _e++) for (var i = 0; i < r.W; i++) {
var k = _e * r.W + i; if (!r.inS[k]) continue;
var s = r.codes[k] & 255; if (s === cav) _cL++;
var x = (i + 0.5) * r.px - halfW, y = r.yTop + (_e + 0.5) * r.px;
var _f = local(_a, _c[0] + pose.n[0] * y + pose.L[0] * x, _c[1] + pose.n[1] * y + pose.L[1] * x, _c[2] + pose.n[2] * y + pose.L[2] * x);
if (_al(_f, _a.sinus.c, _a.sinus.r) <= 1) { inSin++; if (s === sin || s === hil) fat++; }
}
return { fatFrac: inSin ? fat / inSin : 0, cavArea: _cL * r.px * r.px / 100, sinusPx: inSin };
}
var RULE = { severeFat: 0.08, moderateFat: 0.4, mildCav: 0.15 };  
function gradeOnRaster(side, r, pose) {
var _a = _ae[side], cav = _a.sids.CAV, seen = { papilla: 0, papillaTotal: 0, deep: 0, infund: 0, pelvis: 0, inPlane: 0 };
_a.pyr.forEach(function (_h) {
var _a1 = sampleCode(r, pose, world(_a, V.add(_h.apex, V.mul(_h.out, 3)))), _dw = sampleCode(r, pose, world(_a, V.add(_h.apex, V.mul(_h.out, 8))));
if (_a1 == null) return;
seen.papillaTotal++; seen.inPlane++;
if ((_a1 & 255) === cav) seen.papilla++;
if (_dw != null && (_dw & 255) === cav) seen.deep++;
});
[_a.hubs.U, _a.hubs.L, _a.hubs.M].forEach(function (_aD) { var c = sampleCode(r, pose, world(_a, V.lerp(_a.pelvisC, _aD, 0.5))); if (c != null) { seen.inPlane++; if ((c & 255) === cav) seen.infund++; } });
var _dx = sampleCode(r, pose, world(_a, _a.pelvisC)); if (_dx != null) { seen.inPlane++; if ((_dx & 255) === cav) seen.pelvis++; }
var _Y = sinusFat(side, r, pose), grade = 'none';
 
 
if (_Y.cavArea >= RULE.mildCav && _Y.fatFrac < RULE.severeFat) grade = 'severe';
else if (_Y.cavArea >= RULE.mildCav && (seen.papilla >= 1 || _Y.fatFrac < RULE.moderateFat)) grade = 'moderate';
else if (_Y.cavArea >= RULE.mildCav || seen.infund >= 1 || seen.pelvis) grade = 'mild';
seen.fatFrac = _Y.fatFrac; seen.cavArea = _Y.cavArea;
return { grade: grade, seen: seen };
}
 
function traceKidney(side, log) {
var _a = _ae[side], name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
function ray(title, _cb, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 0.5) { var w = world(_a, [_cb[0] + d[0] * s, _cb[1] + d[1] * s, _cb[2] + d[2] * s]); var m = name(A.classify(w[0], w[1], w[2])); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
}
log('\n' + side.toUpperCase() + ' KIDNEY  case ' + JSON.stringify(CASE[side]) + '  semi-axes ' + _a.r.map(function (x) { return x.toFixed(1); }).join(' × ') + '  sinus ' + _a.sinus.r.map(function (x) { return x.toFixed(1); }).join(' × ') + ' at +' + _a.sinus.c[1] + ' medial  hilum exit ' + _a.hil.exit.toFixed(1) + ' mm  cap keeps ' + (_a.r[0] - _a.cap[0]).toFixed(1) + ' mm');
log('  pyramids (' + _a.pyr.length + '): p, angle → height, base radius');
_a.pyr.forEach(function (_h) { log('    p ' + String(_h.p).padStart(5) + '  ' + String(_h.ang).padStart(4) + '°  h ' + _h.h.toFixed(1).padStart(5) + '  rb ' + _h.rb.toFixed(1)); });
log('  collecting system: ' + _a.tree.length + ' elements (grade ' + _a.grade + ': pelvis AP ' + _a.g.ap + ', major r ' + _a.g.major + ', minor r ' + _a.g.minor + ')');
log('  material along rays (mm from the sinus centre; sid/material):');
ray('sinus centre → lateral (mid)', _a.sinus.c, [0, -1, 0], 40);
ray('sinus centre → upper pole', _a.sinus.c, [1, 0, 0], 70);
ray('sinus centre → lower pole', _a.sinus.c, [-1, 0, 0], 70);
ray('sinus centre → hilum (out)', _a.sinus.c, _a.hil.dir, 60);
ray('sinus centre → anterior', _a.sinus.c, [0, 0, 1], 30);
ray('sinus centre → posterior', _a.sinus.c, [0, 0, -1], 30);
_a.pyr.slice(0, 4).forEach(function (_h, i) { ray('pyramid ' + i + ' (p ' + _h.p + ', ' + _h.ang + '°): sinus → capsule', _a.sinus.c, V.sub(_h.base, _a.sinus.c), _0(_a.sinus.c, _h.base) + 15); });
}
function traceBladder(log) {
var b = _m, name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
log('\nBLADDER  case ' + JSON.stringify(CASE.bladder) + '  ' + b.mL + ' mL  shape ' + b.shape + ' (n ' + b.n + (b.taper ? ', taper ' + b.taper : '') + ', paper factor ' + b.f + ')  semi-axes ' + b.ax.map(function (x) { return x.toFixed(1); }).join(' × ') + '  centre ' + b.c.map(function (x) { return x.toFixed(0); }).join(',') + '  wall ' + b.wall + (b.balloon ? '  balloon r ' + b.balloon.r.toFixed(1) + ' at ' + b.balloon.c.map(function (x) { return x.toFixed(0); }).join(',') : ''));
function ray(title, _J, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 0.5) { var m = name(A.classify(_J[0] + d[0] * s, _J[1] + d[1] * s, _J[2] + d[2] * s)); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
}
var _d6 = b.c[2];
ray('suprapubic skin → back, at the centre height', [X0, _p.skinY(X0, _d6), _d6], [0, -1, 0], 160);
ray('suprapubic skin → back, at the floor + 12', [X0, _p.skinY(X0, K.BLADDER.floor + 12), K.BLADDER.floor + 12], [0, -1, 0], 160);
ray('bladder centre → up (dome)', b.c, [0, 0, 1], 80);
ray('bladder centre → down (floor)', b.c, [0, 0, -1], 70);
ray('bladder centre → patient left', b.c, [1, 0, 0], 80);
}
Z$.Renal = {
K: K, S: S, L: L, CASE: CASE, getCase: getCase, setCase: setCase, kidneyPreset: kidneyPreset, apply: apply,
kidney: _K, bladder: function () { return _m; }, world: world, local: local, classify: classify,
shapeVolumeFactor: shapeVolumeFactor, bladderScale: bladderScale, buildBladder: buildBladder, shapeQ: shapeQ,
gradeOnRaster: gradeOnRaster, sinusFat: sinusFat, RULE: RULE, sampleCode: sampleCode, traceKidney: traceKidney, traceBladder: traceBladder,
isUrine: function (_L) { var n = SIDS[_L]; return n === 'BLADDER' || n === 'BL_NECK'; }
};
apply();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) { (_l.Z$ || (_l.Z$ = {})).BLADDER = JSON.parse(atob("eyJnZW5lcmF0ZWQiOiIyMDI2LTA5LTEyVDEyOjU0OjE2LjcyNloiLCJweCI6MSwiYmFzZSI6WzU1LDMwLDQ1XSwidGFibGVzIjp7ImVsbGlwc29pZCI6W1swLjI4LDEwLjddLFswLjMyLDE1LjldLFswLjM2LDIyLjVdLFswLjQsMzFdLFswLjQ1LDQzLjhdLFswLjUsNTkuOV0sWzAuNTUsNzkuOV0sWzAuNiwxMDQuM10sWzAuNjYsMTM4XSxbMC43MiwxNzkuOV0sWzAuNzgsMjI4XSxbMC44NSwyOTUuM10sWzAuOTIsMzc1LjJdLFsxLDQ4Mi4yXSxbMS4wOCw2MDYuOF0sWzEuMTYsNzUwLjFdLFsxLjI1LDkzNS44XV0sImN1Ym9pZCI6W1swLjI4LDExLjldLFswLjMyLDE3LjddLFswLjM2LDI1LjFdLFswLjQsMzQuNV0sWzAuNDUsNDguNV0sWzAuNSw2Ni4xXSxbMC41NSw4OC42XSxbMC42LDExNl0sWzAuNjYsMTUyLjddLFswLjcyLDE5OV0sWzAuNzgsMjUwLjRdLFswLjg1LDMyMy4xXSxbMC45Miw0MDkuNF0sWzEsNTIzLjZdLFsxLjA4LDY1Ni45XSxbMS4xNiw4MDkuMl0sWzEuMjUsMTAwNC45XV0sInVuZGVmaW5lZCI6W1swLjI4LDkuNV0sWzAuMzIsMTQuMV0sWzAuMzYsMjBdLFswLjQsMjcuNV0sWzAuNDUsMzguOV0sWzAuNSw1My4zXSxbMC41NSw3MS4xXSxbMC42LDkyLjZdLFswLjY2LDEyMi44XSxbMC43MiwxNTkuOF0sWzAuNzgsMjAyLjddLFswLjg1LDI2Mi41XSxbMC45MiwzMzMuM10sWzEsNDI4XSxbMS4wOCw1MzkuMV0sWzEuMTYsNjY3LjVdLFsxLjI1LDgzNC45XV0sInByaXNtIjpbWzAuMjgsOS4xXSxbMC4zMiwxMy42XSxbMC4zNiwxOS40XSxbMC40LDI2LjVdLFswLjQ1LDM3LjZdLFswLjUsNTEuNV0sWzAuNTUsNjguOF0sWzAuNiw4OS41XSxbMC42NiwxMTguN10sWzAuNzIsMTU0LjRdLFswLjc4LDE5NS45XSxbMC44NSwyNTMuN10sWzAuOTIsMzIyLjFdLFsxLDQxMy41XSxbMS4wOCw1MjAuM10sWzEuMTYsNjQzLjFdLFsxLjI1LDgwMi41XV19LCJmYWN0b3JzIjp7ImVsbGlwc29pZCI6MC44MSwiY3Vib2lkIjowLjg4NSwidW5kZWZpbmVkIjowLjcyLCJwcmlzbSI6MC42OTV9fQ==")); if (_l.Z$.Renal) _l.Z$.Renal.apply(); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) {
'use strict';
var Z$ = _l.Z$, V = Z$.V, A = Z$.Anatomy, _p = Z$.Body, R = Z$.Renal, _dH = R.L;
var _bu = { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' };
var REF = { right: _bu, left: _bu, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'f', fluid: 0 };
var REF_M = { right: _bu, left: _bu, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'm', fluid: 0 };
function _cy(p) { return typeof p === 'function' ? p() : p; }
function under(ref, _H) { var _O = R.getCase(); R.setCase(ref); try { return _H(); } finally { R.setCase(_O); } }
 
var P = under(REF, function () {
var _c = {}; Object.keys(_dH).forEach(function (k) { _c[k] = _cy(_dH[k]); });
var rk = R.kidney('right'), lk = R.kidney('left');
 
 
_c.RK_LONG_N = rk.eA.slice(); _c.LK_LONG_N = lk.eA.slice();
_c.RK_SHORT_N = rk.eL.slice(); _c.LK_SHORT_N = lk.eL.slice();
return _c;
});
var _fH = V.norm([0, 0.5, -0.866]);  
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
target: { normal: _fH, normBand: 22, pts: [P.BL_C, P.BL_R, P.BL_L], centre: P.BL_C, right: [P.BL_L], left: [P.BL_R] },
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
 
function _fj(r) { return Array.isArray(r) ? r[0] : r; }
function reqArea(_u, r) { if (!Array.isArray(r)) return _u[r] || 0; var _k = 0; r.forEach(function (s) { _k = Math.max(_k, _u[s] || 0); }); return _k; }
function reqWant(v, r) { return want(v, _fj(r)); }
function reqKey(r) { return Array.isArray(r) ? r.join('|') : r; }
function reqSatisfied(v, c, _u, r) {
if (!Array.isArray(r)) { var key = r, _aY = c && c.req && c.req[key] != null ? c.req[key] : 0.3 * want(v, r); return (_u[r] || 0) >= _aY; }
for (var i = 0; i < r.length; i++) if ((_u[r[i]] || 0) >= 0.3 * want(v, r[i])) return true;
return false;
}
function canon(id) { return (Z$.CANON || {})[id]; }
 
function withRef(v, _H) {
var _O = R.getCase(), _J = Z$.TTE.position();
R.setCase(v.ref || REF); Z$.TTE.setPosition('supine');
try { return _H(); } finally { R.setCase(_O); Z$.TTE.setPosition(_J); }
}
var _aV = {};
function health(id) {
if (_aV[id]) return _aV[id];
var v = BY[id], c = canon(id);
if (!c) return (_aV[id] = { ok: false, missing: ['no canonical state'], unwanted: [] });
return (_aV[id] = withRef(v, function () {
var pose = Z$.TTE.pose(v.window, c.state);
var r = Z$.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4 }), _u = Z$.Echo.areas(r), _as = [], extra = [];
v.req.forEach(function (s) {
if (!reqSatisfied(v, null, _u, s)) _as.push({ sid: reqKey(s), area: reqArea(_u, s), want: reqWant(v, s) });
});
v.excl.forEach(function (s) { var a = _u[s] || 0; if (a > 1.5) extra.push({ sid: s, area: a }); });
var self = score(id, c.state, false), selfOK = !!(self.pass && self.stars === 3);
var cb = Z$.TTE.centreBlock(pose, 80);
return { ok: !_as.length && !extra.length && selfOK, selfOK: selfOK, self: self, missing: _as, unwanted: extra, areas: _u, blocked: blockedFraction(r), centreBlocked: cb };
}));
}
function shown(v) { return v.tier !== 'advanced' || health(v.id).ok; }
function planeMatch(v, pose) {
var c = canon(v.id); if (!c) return null;
var plane = V.angle(pose.Nc || pose.N, c.N) / V.DEG, beam = V.angle(pose.n, c.n) / V.DEG;
var rel = V.sub(c.anchor, pose.apex || pose.tip), _V = Math.abs(V.dot(rel, pose.N));
var ax = V.dot(rel, pose.L), _bO = V.dot(rel, pose.n), _dJ = pose.R || 0, half = (pose.fov || 90) / 2 * V.DEG;
var rho = Math.sqrt(ax * ax + _bO * _bO);
var inSector = rho > _dJ + 5 && Math.abs(Math.atan2(ax, _bO)) < half * 0.95 && rho < _dJ + v.scoreDepth;
return { plane: plane, beam: beam, anchor: _V, inSector: inSector };
}
function blockedFraction(r) {
var _E = A.SIDX.SHADOW, tot = 0, k;
for (k = 0; k < r.inS.length; k++) if (r.inS[k]) tot++;
return tot ? r.cnt[_E] / tot : 0;
}
function structureCheck(v, pose, _fh) {
var c = canon(v.id), r = Z$.Echo.raster(pose, v.scoreDepth, 1.2, _fh || { bins: 121, step: 1.4 });
var _u = Z$.Echo.areas(r), _as = [], extra = [];
v.req.forEach(function (s) { if (!reqSatisfied(v, c, _u, s)) _as.push(reqKey(s)); });
v.excl.forEach(function (s) { var max = c && c.excl && c.excl[s] != null ? c.excl[s] : 1.5; if ((_u[s] || 0) > max) extra.push(s); });
return { ok: !_as.length && !extra.length, missing: _as, unwanted: extra, areas: _u, blocked: blockedFraction(r), raster: r };
}
function score(id, state, _eC) {
var v = BY[id], pose = Z$.TTE.pose(v.window, state);
if (!pose) return { pass: false, stars: 0, offTorso: true };
var m = planeMatch(v, pose), s = structureCheck(v, pose);
var _cW = m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector;
var cb = Z$.TTE.centreBlock(pose, 80), _du = cb != null && cb < 40;
var pass = _cW && s.ok && !_du, stars = 0;
if (pass) {
stars = 1;
if (m.plane <= TOL.two.plane && m.anchor <= TOL.two.anchor) stars = 2;
if (m.plane <= TOL.three.plane && m.anchor <= TOL.three.anchor) stars = 3;
if (_eC && stars > 2) stars = 2;
}
var blockedWindow = false;
if (_cW && !s.ok && s.missing.length) {
var c = canon(id), _am = Z$.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4, noBlock: true }), _ec = Z$.Echo.areas(_am);
blockedWindow = v.req.every(function (_dI) { var key = reqKey(_dI); if (s.missing.indexOf(key) < 0) return true; return reqSatisfied(v, c, _ec, _dI); });
}
return {
pass: pass, stars: stars, match: m, structures: s, pose: pose, state: pose.state,
position: Z$.TTE.position(), mirrored: m.plane > 150, blockedWindow: blockedWindow, centreBlocked: _du ? cb : null
};
}
function nearest(win, state) { var p = Z$.TTE.pose(win, state); return p ? nearestPose(p) : { view: null }; }
function nearestPose(pose) {
var _k = [];
LIST.forEach(function (v) {
if (pose.win && v.window !== pose.win) return;
if (!shown(v)) return;
var m = planeMatch(v, pose); if (!m) return;
var cost = m.plane / TOL.pass.plane + m.anchor / TOL.pass.anchor + Math.max(0, m.beam - TOL.pass.beam) / 10 + (m.inSector ? 0 : 3);
_k.push({ v: v, m: m, cost: cost });
});
_k.sort(function (a, b) { return a.cost - b.cost; });
for (var i = 0; i < Math.min(3, _k.length); i++) {
var b = _k[i], m = b.m;
if (m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector && structureCheck(b.v, pose).ok)
return { view: b.v, quality: m.plane <= 6 && m.anchor <= 3 ? 3 : m.plane <= 12 && m.anchor <= 6 ? 2 : 1, cost: b.cost };
}
return { view: null, closest: _k[0] && _k[0].v, cost: _k[0] && _k[0].cost };
}
function sweepFor(id, state, _aY) {
var v = BY[id], key = v.caudal || 'rock', _cu = [0, -8, 8, -16, 16, -24, 24, -32, 32, -40, 40], _bY = [0, -10, -20, 10];
var W = Z$.TTE.WINDOWS[v.window], _dA = W.press ? [0, 15, 30] : [0];  
for (var k = 0; k < _dA.length; k++) for (var i = 0; i < _cu.length; i++) for (var _e = 0; _e < _bY.length; _e++) {
var st = Object.assign({}, state); st[key] += _cu[i]; st.v += _bY[_e]; if (W.press) st.press = Math.max(st.press || 0, _dA[k]);
var sc = score(id, st); if (!sc.pass) continue;
if (_aY && _aY.length) { var _u = sc.structures.areas, _e2 = _aY.every(function (s) { return (_u[s] || 0) >= 0.3 * want(v, s); }); if (!_e2) continue; }
return { state: st, moved: _cu[i], dv: _bY[_e], press: st.press || 0, score: sc };
}
return null;
}
function kidneyLength(r, side) {
var pre = side === 'right' ? 'RK' : 'LK', _aX = {}, s;
for (s = 1; s < A.SIDS.length; s++) { var n = A.SIDS[s]; if (n === pre + 'ID' || n === pre + 'ID_S' || n === pre + 'ID_C' || n.indexOf(pre + '_') === 0 && ['UP', 'LO', 'HIL', 'PYR', 'CAV'].indexOf(n.slice(3)) >= 0) _aX[s] = 1; }
var pts = [], halfW = r.W * r.px / 2, W = r.W, i, _e;
for (_e = 0; _e < r.H; _e++) for (i = 0; i < W; i++) { if (_aX[r.codes[_e * W + i] & 255]) pts.push([(i + 0.5) * r.px - halfW, r.yTop + (_e + 0.5) * r.px]); }
if (pts.length < 2) return 0;
var step = Math.max(1, Math.floor(pts.length / 900)), sub = pts.filter(function (_, k) { return k % step === 0; }), _k = 0;
for (i = 0; i < sub.length; i++) for (_e = i + 1; _e < sub.length; _e++) { var _b = sub[i][0] - sub[_e][0], _d = sub[i][1] - sub[_e][1], d = _b * _b + _d * _d; if (d > _k) _k = d; }
return Math.sqrt(_k);
}
Z$.Views = { LIST: LIST, BASIC: BASIC, ADVANCED: [], BY: BY, GROUPS: GROUPS, PLANES: PLANES, forCase: forCase, TOL: TOL, REF: REF, REF_M: REF_M, P: P,
WANT: WANT, WANT_DEFAULT: WANT_DEFAULT, want: want, reqKey: reqKey, reqArea: reqArea, reqWant: reqWant, reqSatisfied: reqSatisfied, health: health, shown: shown, withRef: withRef, blockedFraction: blockedFraction,
planeMatch: planeMatch, structureCheck: structureCheck, score: score, nearest: nearest, nearestPose: nearestPose, canon: canon, kidneyLength: kidneyLength, sweepFor: sweepFor,
resetHealth: function () { _aV = {}; } };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) { (_l.Z$ || (_l.Z$ = {})).CANON = JSON.parse(atob("eyJyay1sb25nIjp7IndpbmRvdyI6InJ1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTU1LCJ2IjotMTk0LCJyb3QiOjEzLCJmYW4iOi0yNCwicm9jayI6MTV9LCJOIjpbLTAuMTUyMiwwLjk2NjgsMC4yMDU1XSwibiI6WzAuOTc5MywwLjExOTMsMC4xNjM4XSwiYW5jaG9yIjpbLTk3LjksLTU4LjY2LC0xNzUuMTRdLCJyZXEiOnsiUktJRCI6Mi41LCJSS19VUCI6MC42NSwiUktfTE8iOjAuNiwiTElWRVIiOjEuMTd9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0IjoxMTIuOSwic2hhZG93IjowLjQ3NiwiY2VudHJlQmxvY2tlZCI6bnVsbH0sInJrLXNob3J0Ijp7IndpbmRvdyI6InJ1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTQyLjUsInYiOi0xNjUsInJvdCI6LTkwLCJmYW4iOjEwLCJyb2NrIjotMzAuNn0sIk4iOlstMC4xNTUyLC0wLjA3NzksLTAuOTg0OF0sIm4iOlswLjk4NiwtMC4wNzQyLC0wLjE0OTVdLCJhbmNob3IiOlstOTcuOTUsLTU3Ljk4LC0xNzQuNzFdLCJyZXEiOnsiUktJRCI6Mi41LCJSS19ISUwiOjAuMjksIkxJVkVSIjoyLjV9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0Ijo2LjQsInNoYWRvdyI6MC4yNDgsImNlbnRyZUJsb2NrZWQiOm51bGx9LCJsay1sb25nIjp7IndpbmRvdyI6Imx1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTQwLCJ2IjotMTUxLCJyb3QiOi0xOSwiZmFuIjoyOC42LCJyb2NrIjotMC41fSwiTiI6Wy0wLjM0MzUsLTAuODk0NiwtMC4yODU4XSwibiI6Wy0wLjkwMjIsMC4zOTg5LC0wLjE2NDJdLCJhbmNob3IiOls1Mi4wOCwtNjcuNzksLTE1OS45M10sInJlcSI6eyJMS0lEIjoyLjUsIkxLX1VQIjowLjUzLCJMS19MTyI6MC45OSwiU1BMRUVOIjowLjY5fSwiZXhjbCI6eyJMViI6MC44LCJSViI6MC44fSwiY29zdCI6MzMuNSwic2hhZG93IjowLjU5MSwiY2VudHJlQmxvY2tlZCI6bnVsbH0sImxrLXNob3J0Ijp7IndpbmRvdyI6Imx1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTMxLCJ2IjotMTUwLjMsInJvdCI6ODguOCwiZmFuIjotOS4xLCJyb2NrIjotMzAuMn0sIk4iOlstMC4xMjI4LDAuMTAxLDAuOTg3M10sIm4iOlstMC45NDY1LDAuMjg3MywtMC4xNDcxXSwiYW5jaG9yIjpbNTEuOTYsLTY3Ljk2LC0xNTkuNjVdLCJyZXEiOnsiTEtJRCI6Mi41LCJMS19ISUwiOjAuMjh9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0Ijo3LjgsInNoYWRvdyI6MC4yOTcsImNlbnRyZUJsb2NrZWQiOm51bGx9LCJibC10cmFucyI6eyJ3aW5kb3ciOiJwZWx2aXMiLCJzZXgiOm51bGwsInN0YXRlIjp7InUiOi0xMiwidiI6LTM1Ny44LCJyb3QiOjkwLCJmYW4iOi0yMCwicm9jayI6MCwicHJlc3MiOjIuNn0sIk4iOlswLC0wLjE3NDksMC45ODQ2XSwibiI6WzAsLTAuOTg0NiwtMC4xNzQ5XSwiYW5jaG9yIjpbLTEyLDE4LjA5LC0zNjguMTddLCJyZXEiOnsiQkxBRERFUiI6Mi41LCJQT1VDSHxGRl9QRUwiOjIuNSwiVVRFUlVTfFBST1NUfFNFTVZ8UkVDVFVNIjoyLjV9LCJleGNsIjp7fSwiY29zdCI6My42LCJzaGFkb3ciOjAuMDA5LCJjZW50cmVCbG9ja2VkIjpudWxsfSwiYmwtc2FnIjp7IndpbmRvdyI6InBlbHZpcyIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTEyLCJ2IjotMzMwLCJyb3QiOjAsImZhbiI6MCwicm9jayI6LTM4LjMsInByZXNzIjowfSwiTiI6WzEsMCwwXSwibiI6WzAsLTAuODc5OCwtMC40NzU0XSwiYW5jaG9yIjpbLTEyLDE4LjA5LC0zNjguMTNdLCJyZXEiOnsiQkxBRERFUiI6Mi41LCJCTF9ORUNLIjowLjU3LCJVVEVSVVN8UkVDVFVNfFBST1NUIjoyLjV9LCJleGNsIjp7fSwiY29zdCI6MTMuOSwic2hhZG93IjowLjI1MSwiY2VudHJlQmxvY2tlZCI6bnVsbH19")); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_l) { (_l.Z$ || (_l.Z$ = {})).FLUID = JSON.parse(atob("eyJnZW5lcmF0ZWQiOiIyMDI2LTA5LTEyVDA0OjM5OjA4LjE4MloiLCJweCI6MiwibGFkZGVyIjpbMiwzLDQsNSw2LDgsMTAsMTIsMTUsMTgsMjIsMjYsMzAsMzYsNDIsNTAsNjBdLCJ0YWJsZXMiOnsiTU9SIjpbWzAsMF0sWzIsOS45OF0sWzMsMTUuNl0sWzQsMjAuOTddLFs1LDI2Ljk5XSxbNiwzMi45XSxbOCw0NS43NF0sWzEwLDU5LjczXSxbMTIsNzQuNjFdLFsxNSw5OS4zOV0sWzE4LDEyNi42OF0sWzIyLDE2Ny44Nl0sWzI2LDIxMy44OV0sWzMwLDI2NC4xOV0sWzM2LDM0Ny4yM10sWzQyLDQzOC44XSxbNTAsNTY5Ljg0XSxbNjAsNzIwLjMzXV0sIlJTVUIiOltbMCwwXSxbMiwxNy40NF0sWzMsMjYuNTRdLFs0LDM1LjA3XSxbNSw0My40XSxbNiw1Mi4zN10sWzgsNjkuNzZdLFsxMCw4Ni45MV0sWzEyLDEwMy45MV0sWzE1LDEyOS44M10sWzE4LDE1Ni4wNV0sWzIyLDE5MC40NV0sWzI2LDIyNC45XSxbMzAsMjU5LjI1XSxbMzYsMzExLjJdLFs0MiwzNjIuOTRdLFs1MCw0MzIuMDRdLFs2MCw1MTguMzFdXSwiTFNVQiI6W1swLDBdLFsyLDQuNDVdLFszLDYuNjRdLFs0LDguOV0sWzUsMTEuMzldLFs2LDEzLjddLFs4LDE4LjU1XSxbMTAsMjMuMTRdLFsxMiwyOC4wOF0sWzE1LDM1LjQ2XSxbMTgsNDMuMDFdLFsyMiw1My41NV0sWzI2LDY0LjM0XSxbMzAsNzUuODhdLFszNiw5MS42XSxbNDIsMTA1LjRdLFs1MCwxMjEuMDZdLFs2MCwxMzcuNDJdXSwiU1BSIjpbWzAsMF0sWzIsMy45NF0sWzMsNS44XSxbNCw3LjkzXSxbNSwxMC40MV0sWzYsMTIuNjNdLFs4LDE3LjhdLFsxMCwyMy4yNl0sWzEyLDI5LjIzXSxbMTUsMzkuM10sWzE4LDUwLjY2XSxbMjIsNjcuNjddLFsyNiw4Ny4zNF0sWzMwLDEwOS4zMl0sWzM2LDE0NC45NV0sWzQyLDE4My45OF0sWzUwLDI0MC4yOV0sWzYwLDMxMy4xNF1dLCJQRUxfZW1wdHlfZiI6W1swLDBdLFsyLDMuMTldLFszLDQuNjZdLFs0LDYuNDZdLFs1LDguMjRdLFs2LDEwLjE1XSxbOCwxMy44Nl0sWzEwLDE4LjA5XSxbMTIsMjIuNzRdLFsxNSwzMC4xNF0sWzE4LDM3LjkxXSxbMjIsNDkuOTddLFsyNiw2My4zMV0sWzMwLDc4LjUxXSxbMzYsMTAzLjk0XSxbNDIsMTMxLjUzXSxbNTAsMTY4Ljk0XSxbNjAsMjE4Ljk4XV0sIlBFTF9lbXB0eV9tIjpbWzAsMF0sWzIsMi4wM10sWzMsMy4wN10sWzQsNC4zNF0sWzUsNS43Nl0sWzYsNi45Nl0sWzgsMTAuMThdLFsxMCwxNC4yNV0sWzEyLDE4LjQxXSxbMTUsMjYuMzhdLFsxOCwzNi4wM10sWzIyLDUxLjY3XSxbMjYsNzAuNjldLFszMCw5Mi45M10sWzM2LDEzMi41Ml0sWzQyLDE4MC4wNF0sWzUwLDI1NS40NV0sWzYwLDM3My42Nl1dLCJMT09QX2VtcHR5IjpbWzAsMF0sWzIsMC4wNl0sWzMsMC4xOV0sWzQsMC4zOF0sWzUsMC45XSxbNiwxLjQxXSxbOCwzLjUyXSxbMTAsNi42Nl0sWzEyLDExLjVdLFsxNSwyMS43NF0sWzE4LDM1LjkyXSxbMjIsNjMuMDJdLFsyNiwxMDIuMjhdLFszMCwxNTQuNzVdLFszNiwyNjQuOTldLFs0Miw0MzMuNzhdLFs1MCw3NDIuOV0sWzYwLDExNzEuMzZdXSwiUEVMX2hhbGZfZiI6W1swLDBdLFsyLDUuNTddLFszLDguNzRdLFs0LDExLjU2XSxbNSwxNC45Ml0sWzYsMTcuODFdLFs4LDI0LjA2XSxbMTAsMzAuN10sWzEyLDM3LjE5XSxbMTUsNDguMjVdLFsxOCw1OC42Nl0sWzIyLDc0LjM3XSxbMjYsOTMuMjhdLFszMCwxMTMuM10sWzM2LDE0My4wNl0sWzQyLDE2Ny42NV0sWzUwLDE5Ni43M10sWzYwLDIzMS40OF1dLCJQRUxfaGFsZl9tIjpbWzAsMF0sWzIsOC4wMl0sWzMsMTIuNTVdLFs0LDE3LjI2XSxbNSwyMi4xNF0sWzYsMjcuMTddLFs4LDM4LjAxXSxbMTAsNDkuNDddLFsxMiw2MS44OV0sWzE1LDgzLjIyXSxbMTgsMTA2XSxbMjIsMTQwLjk5XSxbMjYsMTgxLjExXSxbMzAsMjI2LjM5XSxbMzYsMzAxLjY0XSxbNDIsMzg0LjA1XSxbNTAsNDk2LjU4XSxbNjAsNjMyLjU4XV0sIkxPT1BfaGFsZiI6W1swLDBdLFsyLDAuMDZdLFszLDAuMTldLFs0LDAuMzhdLFs1LDAuOV0sWzYsMS40MV0sWzgsMy41Ml0sWzEwLDYuNjZdLFsxMiwxMS41XSxbMTUsMjEuNzRdLFsxOCwzNS45Ml0sWzIyLDYzLjAyXSxbMjYsMTAyLjI4XSxbMzAsMTU0Ljc1XSxbMzYsMjY0Ljk5XSxbNDIsNDMzLjc4XSxbNTAsNzQyLjldLFs2MCwxMTcxLjM2XV0sIlBFTF9mdWxsX2YiOltbMCwwXSxbMiw2LjE0XSxbMyw5LjQ2XSxbNCwxMy4xMV0sWzUsMTYuMjZdLFs2LDE5LjgzXSxbOCwyNi45OF0sWzEwLDM0LjQ2XSxbMTIsNDIuMjJdLFsxNSw1NC40Nl0sWzE4LDY3LjkxXSxbMjIsODcuMjhdLFsyNiwxMDcuNTZdLFszMCwxMjkuNTddLFszNiwxNjEuNzFdLFs0MiwxOTAuMjZdLFs1MCwyMjYuMjddLFs2MCwyNjguNTZdXSwiUEVMX2Z1bGxfbSI6W1swLDBdLFsyLDEzLjU0XSxbMywyMS4xNV0sWzQsMjguNzZdLFs1LDM2LjQyXSxbNiw0NC45NF0sWzgsNjIuMDFdLFsxMCw4MC4xOV0sWzEyLDk5Ljg3XSxbMTUsMTMxLjVdLFsxOCwxNjUuMDZdLFsyMiwyMTMuMzFdLFsyNiwyNjUuMTVdLFszMCwzMTcuNjVdLFszNiwzOTUuMDRdLFs0Miw0NzEuNDJdLFs1MCw1NzMuNjFdLFs2MCw2OTkuOTVdXSwiTE9PUF9mdWxsIjpbWzAsMF0sWzIsMC4wNl0sWzMsMC4xOV0sWzQsMC4zOF0sWzUsMC45XSxbNiwxLjQxXSxbOCwzLjUyXSxbMTAsNi42Nl0sWzEyLDExLjVdLFsxNSwyMS43NF0sWzE4LDM1LjkyXSxbMjIsNjMuMDJdLFsyNiwxMDIuMjhdLFszMCwxNTQuNzVdLFszNiwyNjQuOTldLFs0Miw0MzMuNzhdLFs1MCw3NDIuOV0sWzYwLDExNzEuMzZdXX19")); if (_l.Z$.Abdomen) _l.Z$.Abdomen.apply(); })(typeof window !== 'undefined' ? window : globalThis);

;
(function () {
'use strict';
var Z$ = window.Z$, Views = Z$.Views, TTE = Z$.TTE, Echo = Z$.Echo, R = Z$.Renal;
var _s = function (id) { return document.getElementById(id); };
var state = { plane: 'rk-long', dv: 0, drock: 0, dfan: 0, press: null };
var kidney = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
var bladder = { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' };
var sex = 'f';
var _dN = { 'rk-long': 'right', 'rk-short': 'right', 'lk-long': 'left', 'lk-short': 'left' };
 
var _fE = 'renalsim.theme';
_s('btnTheme').addEventListener('click', function () {
var cur = document.documentElement.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
var next = cur === 'dark' ? 'light' : 'dark';
document.documentElement.setAttribute('data-theme', next);
try { localStorage.setItem(_fE, next); } catch (e) { }
});
function seg(id, key, _e3) {
var _bZ = _s(id); if (!_bZ) return;
_bZ.addEventListener('click', function (_2) {
var b = _2.target.closest('button'); if (!b) return;
Array.prototype.forEach.call(_bZ.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
_e3(b.getAttribute('data-' + key));
});
}
seg('planeSeg', 'plane', function (v) { state.plane = v; state.dv = 0; state.drock = 0; state.dfan = 0; state.press = null; _t(); });
seg('hydroSeg', 'hydro', function (v) { kidney.hydro = v; _t(); });
seg('sizeSeg', 'size', function (v) { kidney.length = v; _t(); });
seg('cortexSeg', 'cortex', function (v) { kidney.cortex = v; _t(); });
seg('echoSeg', 'echo', function (v) { kidney.echo = v; _t(); });
seg('extraSeg', 'extra', function (v) { kidney.extra = v; _t(); });
seg('volSeg', 'vol', function (v) { bladder.volume = v; _t(); });
seg('shapeSeg', 'shape', function (v) { bladder.shape = v; _t(); });
seg('foleySeg', 'foley', function (v) { bladder.foley = v; _t(); });
seg('contentsSeg', 'contents', function (v) { bladder.contents = v; _t(); });
seg('wallSeg', 'wall', function (v) { bladder.wall = v; _t(); });
seg('sexSeg', 'sex', function (v) { sex = v; _t(); });
_s('btnUp').addEventListener('click', function () { state.dv = Math.min(40, state.dv + 10); _t(); });
_s('btnDown').addEventListener('click', function () { state.dv = Math.max(-40, state.dv - 10); _t(); });
_s('btnRockUp').addEventListener('click', function () { state.drock = Math.min(40, state.drock + 10); _t(); });
_s('btnRockDown').addEventListener('click', function () { state.drock = Math.max(-40, state.drock - 10); _t(); });
_s('btnFanUp').addEventListener('click', function () { state.dfan = Math.min(40, state.dfan + 10); _t(); });
_s('btnFanDown').addEventListener('click', function () { state.dfan = Math.max(-40, state.dfan - 10); _t(); });
_s('btnCanon').addEventListener('click', function () { state.dv = 0; state.drock = 0; state.dfan = 0; state.press = null; _t(); });
_s('btnFind').addEventListener('click', function () {  
var v = Views.forCase(state.plane); if (v.window !== 'pelvis') return;
_cC();
var sw = Views.sweepFor(v.id, Z$.CANON[v.id].state, bladder.foley === 'balloon' ? ['FOLEY'] : []);
if (sw) { var c = Z$.CANON[v.id].state; state.dv = sw.state.v - c.v; state.drock = sw.state.rock - c.rock; state.dfan = sw.state.fan - c.fan; state.press = sw.state.press; }
_t();
});
document.addEventListener('keydown', function (_2) {
if (_2.target && /input|textarea|select/i.test(_2.target.tagName)) return;
var k = _2.key;
if (k >= '1' && k <= '6') { press('planeSeg', 'plane', Views.PLANES[+k - 1]); }
else if (k === 'ArrowUp') { _2.preventDefault(); _s('btnUp').click(); }
else if (k === 'ArrowDown') { _2.preventDefault(); _s('btnDown').click(); }
else if (k === 'ArrowLeft') { _2.preventDefault(); _s('btnRockUp').click(); }
else if (k === 'ArrowRight') { _2.preventDefault(); _s('btnRockDown').click(); }
else if (k === '[') _s('btnFanDown').click();
else if (k === ']') _s('btnFanUp').click();
else if (k === 'r' || k === 'R') _s('btnCanon').click();
else if (k === 'f' || k === 'F') _s('btnFind').click();
});
function press(id, key, _cy) { var b = _s(id).querySelector('button[data-' + key + '="' + _cy + '"]'); if (b) b.click(); }
function _cC() {
var side = _dN[state.plane] || 'right', c = { bladder: bladder, sex: sex };
c[side] = { hydro: kidney.hydro, length: kidney.length, cortex: kidney.cortex, echo: kidney.echo, extra: kidney.extra };
var other = side === 'right' ? 'left' : 'right'; c[other] = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
R.kidneyPreset(side, c[side]); R.kidneyPreset(other, c[other]);
R.setCase({ bladder: bladder, sex: sex });
TTE.setPosition('supine');
_s('kidneyLabel').textContent = side === 'right' ? 'Right kidney' : 'Left kidney';
}
var screen = _s('screen'), _v = screen.getContext('2d'), _aI = document.createElement('canvas');
var _bP = false, _bI = false;
function _t() {
if (_bP) { _bI = true; return; }
_bP = true; _s('status').textContent = 'rendering…';
setTimeout(function () {
try { _eq(); } catch (e) { _s('status').textContent = 'error: ' + e.message; console.error(e); }
_bP = false; if (_bI) { _bI = false; _t(); }
}, 10);
}
function _eq() {
_cC();
var v = Views.forCase(state.plane), c = Z$.CANON[v.id];
if (!c) { _s('status').textContent = 'no calibrated state for ' + v.id; return; }
var st = Object.assign({}, c.state); st.v += state.dv; st.rock += state.drock; st.fan += state.dfan; if (state.press != null) st.press = state.press;
var W = TTE.WINDOWS[v.window];
st.v = Math.max(W.v[0], Math.min(W.v[1], st.v));
var depth = v.scoreDepth, pose = TTE.pose(v.window, st);
var px = Math.max(0.5, depth / 300);
var r = Echo.raster(pose, depth, px, { bins: 161, step: 1 });
var _ad = Echo.shade(r), labels = Echo.labels(r);
_aI.width = r.W; _aI.height = r.H;
_aI.getContext('2d').putImageData(new ImageData(_ad, r.W, r.H), 0, 0);
 
var _bf = screen.clientWidth || 640, _bS = screen.clientHeight || 470;
screen.width = _bf * (window.devicePixelRatio || 1); screen.height = _bS * (window.devicePixelRatio || 1);
_v.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
_v.fillStyle = '#0b0d10'; _v.fillRect(0, 0, _bf, _bS);
var sc = Math.min((_bf - 40) / r.W, (_bS - 30) / r.H), _ci = (_bf - r.W * sc) / 2 + 12, _aJ = 14;
_v.imageSmoothingEnabled = true;
_v.drawImage(_aI, _ci, _aJ, r.W * sc, r.H * sc);
 
_v.strokeStyle = '#8a929c'; _v.lineWidth = 1; _v.fillStyle = '#c9d0d8'; _v.font = '11px ui-monospace, Menlo, monospace';
for (var cm = 0; cm <= depth / 10; cm++) { var _6 = _aJ + ((r.R + cm * 10 - r.yTop) / px) * sc; if (_6 < _aJ || _6 > _aJ + r.H * sc) continue; _v.beginPath(); _v.moveTo(6, _6); _v.lineTo(cm % 5 ? 10 : 16, _6); _v.stroke(); if (cm % 5 === 0) _v.fillText(cm + '', 18, _6 + 4); }
_v.fillStyle = '#4fc3f7'; _v.beginPath(); _v.arc(_ci + 8, _aJ + 8, 4, 0, Math.PI * 2); _v.fill();
_v.fillStyle = '#9fe3ff'; _v.font = '600 12px system-ui, sans-serif';
labels.forEach(function (_f) { var _eV = _ci + ((_f.x + r.W * px / 2) / px) * sc, _eW = _aJ + ((_f.y - r.yTop) / px) * sc; _v.fillText(_f.name, _eV - 10, _eW - 4); });
 
var s = Views.score(v.id, st), _af = [];
_af.push('<b>' + v.name + '</b> · ' + (s.pass ? 'adequate' + ' ★'.repeat(s.stars) : 'inadequate — missing ' + (s.structures.missing.join(', ') || (s.centreBlocked ? 'centre ray blocked at ' + s.centreBlocked + ' mm' : 'plane/anchor'))) + ' · shadow ' + Math.round(s.structures.blocked * 100) + ' %');
var side = _dN[v.id];
if (side) {
var _a = R.kidney(side), g = R.gradeOnRaster(side, r, pose), len = Views.kidneyLength(r, side);
_af.push('Case: ' + (side === 'right' ? 'right' : 'left') + ' kidney, hydronephrosis <b>' + _a.grade + '</b>, length ' + R.CASE[side].length + ' mm, cortex ' + R.CASE[side].cortex + ' mm' + (R.CASE[side].echo === 'increased' ? ', bright cortex' : '') + (_a.extra !== 'none' ? ', extra: ' + _a.extra : ''));
_af.push('Grading rule on this image: <b>' + g.grade + '</b> (collecting system ' + g.seen.cavArea.toFixed(1) + ' cm², sinus fat left ' + Math.round(g.seen.fatFrac * 100) + ' %, ' + g.seen.papilla + ' of ' + g.seen.papillaTotal + ' papillae in plane cupped)');
if (v.id.indexOf('long') > 0) _af.push('Kidney length on screen (longest chord between visible kidney pixels): ' + len.toFixed(0) + ' mm — designed ' + R.CASE[side].length + ' mm' + (Math.abs(len - R.CASE[side].length) / R.CASE[side].length > 0.05 ? ' (a pole lies in rib shadow: slide or rock)' : ''));
} else {
var b = R.bladder(), _u = s.structures.areas, D = [2 * b.ax[0], 2 * b.ax[1], 2 * b.ax[2]];
_af.push('Case: bladder <b>' + b.mL + ' mL</b>, shape ' + Z$.Renal.K.BLADDER.shapes[b.shape].name + ' (factor ' + b.f + '), diameters ' + D.map(function (x) { return x.toFixed(0); }).join(' × ') + ' mm (lateral × anteroposterior × cranio-caudal) → ' + Math.round(b.f * D[0] * D[1] * D[2] / 1000) + ' mL by the formula; wall ' + b.wall + ' mm; ' + (b.foley ? 'Foley balloon in place (10 mL)' : 'no Foley') + (b.contents === 'clot' ? '; echodensity in the lumen' : '') + '; ' + (sex === 'f' ? 'female' : 'male'));
_af.push('In this image: bladder ' + (_u.BLADDER || 0).toFixed(1) + ' cm²' + (_u.FOLEY ? ', balloon ' + _u.FOLEY.toFixed(1) + ' cm²' : b.foley ? ', balloon not in this plane — press F to sweep to it' : '') + (_u.CLOT ? ', echodensity ' + _u.CLOT.toFixed(1) + ' cm²' : ''));
}
_af.push('<span class="muted">Probe: ' + v.window + ' u ' + st.u.toFixed(0) + ' v ' + st.v.toFixed(0) + ' rot ' + st.rot.toFixed(0) + ' fan ' + st.fan.toFixed(0) + ' rock ' + st.rock.toFixed(0) + (st.press ? ' press ' + st.press.toFixed(0) : '') + ' · depth ' + depth + ' mm · ' + v.how + '</span>');
_s('readout').innerHTML = _af.map(function (x) { return '<p>' + x + '</p>'; }).join('');
_s('status').textContent = '';
}
window.addEventListener('resize', function () { _t(); });
_t();
})();

