/* Renal-GU POCUS Simulator — © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
(function (_e) {
'use strict';
var Z$ = _e.Z$ || (_e.Z$ = {});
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
var e1 = V.norm(a), e2 = V.perp(hint, e1), _hc = V.cross(e1, e2);
return [e1, e2, _hc];
},
DEG: Math.PI / 180
};
Z$.V = V;
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$, V = Z$.V;
 
var U = V.norm([0.576, 0.754, -0.314]);  
var LH = V.norm(V.cross([0, 0, -1], U));  
var TH = V.cross(LH, U);  
function H(a, l, h) { return [a * U[0] + l * LH[0] + h * TH[0], a * U[1] + l * LH[1] + h * TH[1], a * U[2] + l * LH[2] + h * TH[2]]; }
function Hd(a, l, h) { return V.norm(H(a, l, h)); }
 
function ell(c, _ha, e1, r) {  
var a0 = V.norm(_ha), _ar = V.perp(e1, a0), _aM = V.cross(a0, _ar);
return { t: 'E', c: c, ax: [a0, _ar, _aM], r: r, br: Math.max(r[0], r[1], r[2]) };
}
function _bs(E, w) { return ell(E.c, E.ax[0], E.ax[1], [E.r[0] + w, E.r[1] + w, E.r[2] + w]); }
function _X(pts, rads) {  
var segs = [], i, _i = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (i = 0; i < pts.length - 1; i++) {
var a = pts[i], b = pts[i + 1], d = V.sub(b, a), L2 = V.dot(d, d);
var mid = V.lerp(a, b, 0.5), _w = Math.max(rads[i], rads[i + 1]);
segs.push({ a: a, d: d, L2: L2, r0: rads[i], r1: rads[i + 1], m: mid, br: Math.sqrt(L2) / 2 + _w });
}
pts.forEach(function (p, k) { for (var j = 0; j < 3; j++) { _i[j] = Math.min(_i[j], p[j] - rads[k]); hi[j] = Math.max(hi[j], p[j] + rads[k]); } });
var c = V.lerp(_i, hi, 0.5);
return { t: 'T', pts: pts, rads: rads, segs: segs, c: c, br: V.len(V.sub(hi, _i)) / 2 };
}
function _jc(T, w) { return _X(T.pts, T.rads.map(function (r) { return r + w; })); }
 
function spline(_Z, n) {
var out = [], i, k;
for (i = 0; i < _Z.length - 1; i++) {
var _E = _Z[Math.max(0, i - 1)], _dK = _Z[i], _dL = _Z[i + 1], _bH = _Z[Math.min(_Z.length - 1, i + 2)];
for (k = 0; k < n; k++) {
var t = k / n, _bk = t * t, _ea = _bk * t, _b = [];
for (var j = 0; j < 3; j++) {
_b[j] = 0.5 * ((2 * _dK[j]) + (-_E[j] + _dL[j]) * t + (2 * _E[j] - 5 * _dK[j] + 4 * _dL[j] - _bH[j]) * _bk + (-_E[j] + 3 * _dK[j] - 3 * _dL[j] + _bH[j]) * _ea);
}
out.push(_b);
}
}
out.push(_Z[_Z.length - 1]);
return out;
}
function _bd(E, x, y, z) {
var _c = x - E.c[0], dy = y - E.c[1], _h = z - E.c[2], a = E.ax;
var _2 = (_c * a[0][0] + dy * a[0][1] + _h * a[0][2]) / E.r[0];
var _3 = (_c * a[1][0] + dy * a[1][1] + _h * a[1][2]) / E.r[1];
var _M = (_c * a[2][0] + dy * a[2][1] + _h * a[2][2]) / E.r[2];
return _2 * _2 + _3 * _3 + _M * _M <= 1;
}
function _hI(T, x, y, z) {
var s = T.segs;
for (var i = 0; i < s.length; i++) {
var g = s[i], _az = x - g.m[0], _aA = y - g.m[1], _aB = z - g.m[2];
if (_az * _az + _aA * _aA + _aB * _aB > g.br * g.br) continue;
var px = x - g.a[0], _g = y - g.a[1], _z = z - g.a[2];
var t = (px * g.d[0] + _g * g.d[1] + _z * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _k = px - g.d[0] * t, _o = _g - g.d[1] * t, _y = _z - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
if (_k * _k + _o * _o + _y * _y <= r * r) return true;
}
return false;
}
function inside(S, x, y, z) { return S.t === 'E' ? _bd(S, x, y, z) : _hI(S, x, y, z); }
function _jb(T, x, y, z) {
var s = T.segs, best = 1e9;
for (var i = 0; i < s.length; i++) {
var g = s[i], _az = x - g.m[0], _aA = y - g.m[1], _aB = z - g.m[2];
if (_az * _az + _aA * _aA + _aB * _aB > g.br * g.br) continue;
var px = x - g.a[0], _g = y - g.a[1], _z = z - g.a[2];
var t = (px * g.d[0] + _g * g.d[1] + _z * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _k = px - g.d[0] * t, _o = _g - g.d[1] * t, _y = _z - g.d[2] * t, r = g.r0 + (g.r1 - g.r0) * t;
var d = Math.sqrt(_k * _k + _o * _o + _y * _y) - r;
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
var SVC_J = H(-11, -28, 15), SVC_U = V.add(SVC_J, [-4, -5, 40]), _jm = V.add(SVC_J, [-6, -8, 80]);
var IVC_J = H(-8, -27, -19), IVC_D = V.add(IVC_J, [0, -14, -30]), _hK = V.add(IVC_J, [2, -30, -70]);
var _bI = V.norm([0.3, -0.55, 0.78]);
var PA_BIF = V.add(PVC, V.mul(_bI, 34));
 
var parts = [];
function part(_b) { _b.i = parts.length; parts.push(_b); return _b; }
 
 
var _g0 = V.lerp(TVC, IVC_J, 0.38);
part({ sid: 'CS', cav: _X([H(4, 24, -4), H(1, 14, -14), H(-1, 2, -18), _g0], [4, 4.2, 4.2, 4.5]), w: 1.3, conn: ['RA'] });
 
var _cY = [V.add(A0, V.mul(AR, -6)), A0, V.add(A0, V.mul(AR, 10)), V.add(A0, V.mul(AR, 23)),
[-27, 28, 62], [-22, 20, 86], [-8, 0, 99], [5, -25, 101], [7, -45, 88], [-1, -56, 64],
[-7, -58, 20], [-6, -57, -40], [-4, -46, -95], [2, -40, -130], [8, -41, -165], [8, -41, -215]];
var _b0 = [9.5, 11.5, 15.5, 12.8, 14, 13.5, 13, 12.5, 12, 11.5, 11, 11, 11, 10.5, 10, 9.5];
var _aO = spline(_cY, 6), _a4 = [];
(function () {  
var n = 6;
for (var i = 0; i < _aO.length; i++) { var k = Math.min(_cY.length - 1, Math.floor(i / n)), f = (i % n) / n; _a4.push(k >= _cY.length - 1 ? _b0[k] : _b0[k] + (_b0[k + 1] - _b0[k]) * f); }
})();
 
function sub(pts, r, i0, _bb) { return _X(pts.slice(i0, _bb + 1), r.slice(i0, _bb + 1)); }
var _gD = sub(_aO, _a4, 0, 18), _gB = sub(_aO, _a4, 18, 30), _gA = sub(_aO, _a4, 30, 54), _gC = sub(_aO, _a4, 54, _aO.length - 1);
part({ sid: 'AOROOT', cav: _gD, w: 2.2, conn: ['LVOT', 'AOASC'] });
part({ sid: 'AOASC', cav: _gB, w: 2.2, conn: ['AOROOT', 'ARCH'] });
part({ sid: 'ARCH', cav: _gA, w: 2.2, conn: ['AOASC', 'DAO'] });
part({ sid: 'DAO', cav: _gC, w: 2.4, conn: ['ARCH'] });
 
var _jl = H(20, -24, 18);
part({ sid: 'MPA', cav: _X([V.add(PVC, V.mul(_bI, -4)), PVC, V.add(PVC, V.mul(_bI, 18)), PA_BIF], [10.5, 11, 12.5, 12]), w: 2, conn: ['RVOT', 'RPA', 'LPA'] });
part({ sid: 'RPA', cav: _X(spline([PA_BIF, [-4, -12, 64], [-28, -17, 61], [-52, -16, 57]], 4), [9, 8.5, 8, 7.5, 7.5, 7.5, 7.5, 7, 7, 7, 7, 7, 7]), w: 1.8, conn: ['MPA'] });
part({ sid: 'LPA', cav: _X(spline([PA_BIF, [38, -12, 62], [52, -28, 52]], 4), [9, 8.5, 8, 8, 7.5, 7.5, 7, 7, 7]), w: 1.8, conn: ['MPA'] });
 
 
part({ sid: 'IVC', cav: _X([V.add(IVC_J, [0, 0, 4]), IVC_J, IVC_D, _hK, [-36, -20, -120], [-38, -18, -165], [-38, -18, -215]], [9.5, 10, 10, 9.5, 9.5, 9, 9]), w: 1.6, conn: ['RA'] });
 
function vein(sid, a, l, h, d, len) {
var dir = V.norm(d), _b = V.add(H(a, l, h), V.mul(dir, 11)), e = V.add(_b, V.mul(dir, len));
return part({ sid: sid, cav: _X([_b, V.add(_b, V.mul(dir, len * 0.5)), e], [7, 6.5, 6]), w: 1.4, conn: ['LA'] });
}
vein('LUPV', -30, 19, 16, V.add(V.mul(U, -0.3), V.add(V.mul(LH, 0.8), V.mul(TH, 0.5))), 32);
vein('LLPV', -32, 20, -6, V.add(V.mul(U, -0.35), V.add(V.mul(LH, 0.85), V.mul(TH, -0.3))), 30);
vein('RUPV', -34, -12, 16, V.add(V.mul(U, -0.7), V.add(V.mul(LH, -0.55), V.mul(TH, 0.35))), 32);
vein('RLPV', -36, -10, -6, V.add(V.mul(U, -0.75), V.add(V.mul(LH, -0.5), V.mul(TH, -0.3))), 30);
var _fr = Hd(0.8, 0.12, 0.6), _hN = V.add(H(-12, 6, 20), V.mul(_fr, 10));
 
 
 
var _f7 = ell(H(28, -33, 6), U, LH, [46, 31, 29]);
 
part({ sid: 'LVOT', cav: _X([H(15, -8, 10), H(7, -10, 14), V.add(A0, V.mul(AR, -5))], [9, 10, 10]), w: 2.5, conn: ['LV', 'AOROOT'] });
part({ sid: 'RVOT', cav: _X(spline([H(18, -28, 10), H(16, -24, 20), H(14, -17, 30), V.add(PVC, V.mul(_bI, -4))], 5),
[30, 28, 26, 24, 22, 20.5, 19, 18, 17, 16, 15, 14.4, 13.8, 13.2, 12.6, 12]), w: 4.5, conn: ['RV', 'MPA'] });
 
part({ sid: 'LAFUN', cav: _X([LA_C, H(-2, 1, 0)], [16, 14]), w: 2.5, conn: ['LA', 'LV'], clip: { p: [0, 0, 0], n: V.mul(U, -1) } });
part({ sid: 'RAFUN', cav: _X([RA_C, TVC], [15, 14]), w: 2.5, conn: ['RA', 'RV'], clip: { p: TVC, n: V.mul(U, -1) } });
 
var _fx = ell(H(30, 0, 0), U, LH, [52, 24, 24]);
var _dC = ell(H(30, 0, 0), U, LH, [61, 33, 33]);
part({ sid: 'LV', cav: _fx, out: _dC, conn: ['LAFUN', 'LVOT'], clip: { p: [0, 0, 0], n: U }, wallSid: 'LVMYO' });
part({ sid: 'RV', cav: _f7, out: _bs(_f7, 4.5), conn: ['RAFUN', 'RVOT'], clip: { p: TVC, n: U }, wallSid: 'RVMYO' });
 
var _hM = ell(LA_C, U, LH, [17, 22, 22]);
part({ sid: 'LA', cav: _hM, w: 2.5, conn: ['LAFUN', 'LAA', 'LUPV', 'LLPV', 'RUPV', 'RLPV'] });
var _iy = ell(RA_C, U, LH, [14, 15, 19]);
part({ sid: 'RA', cav: _iy, w: 2.5, conn: ['RAFUN', 'SVC', 'IVC'] });
 
var bySid = {};
parts.forEach(function (p) { bySid[p.sid] = p; });
parts.forEach(function (p) {
if (!p.out) { p.out = p.cav.t === 'E' ? _bs(p.cav, p.w) : _jc(p.cav, p.w); if (p.cav.t === 'T') p.tubeW = p.w; }
p.connMask = 0;
p.conn.forEach(function (s) { if (bySid[s]) p.connMask |= (1 << bySid[s].i); });
p.connMask |= (1 << p.i);
p.c = p.out.c; p.br = p.out.br;
});
 
var paps = [
{ sid: 'PAPAL', e: ell(H(52, 11, 11), U, LH, [13, 6.5, 6.5]) },  
{ sid: 'PAPPM', e: ell(H(50, -6, -14), U, LH, [13, 6.5, 6.5]) }  
];
 
function av(sid, c, ax, R, _g2) {  
var a = V.norm(ax), e1 = V.perp(_g2, a), e2 = V.cross(a, e1);
return { sid: sid, kind: 'semi', c: c, a: a, e1: e1, e2: e2, R: R, br: R + 8 };
}
function _en(sid, c, n, _iE, Rv, Rw, dome) {  
var a = V.norm(n), e1 = V.perp(_iE, a), e2 = V.cross(a, e1);
return { sid: sid, kind: 'av', c: c, a: a, e1: e1, e2: e2, Rv: Rv, Rw: Rw, dome: dome, br: Math.max(Rv, Rw) + 8 };
}
var valves = [
_en('MV', [0, 0, 0], U, MV_RIDGE, 17, 13, 9),
_en('TV', TVC, Hd(1, 0.15, -0.1), Hd(0, 0.2, 1), 14, 12, 5),
av('AV', A0, AR, 11.5, Hd(0.8, -0.4, 0)),  
av('PV', PVC, _bI, 11, V.mul(U, -1))
];
 
var _iG = { RV: 1, RA: 1, RAFUN: 1, MPA: 1 };
var _iF = { RVOT: 1 };
var MAT = { BG: 0, BLOOD: 1, MYO: 2, WALL: 3, VALVE: 4, PERI: 5, PAP: 6, LIVER: 7 };
var _hX = _bs(_fx, 6);
parts.forEach(function (p) { p.rs = !!_iG[p.sid]; p.ro = !!_iF[p.sid]; });
var LIVER = ell([-55, 15, -115], [1, 0, 0], [0, 1, 0], [85, 70, 55]);
var _ik = _bs(_dC, 3.5), _il = _bs(parts[bySid.RV.i].out, 1.5);
function _je(v, x, y, z) {
var _c = x - v.c[0], dy = y - v.c[1], _h = z - v.c[2];
var ax = _c * v.a[0] + dy * v.a[1] + _h * v.a[2];
if (ax < -4 || ax > 9) return false;
var p = _c * v.e1[0] + dy * v.e1[1] + _h * v.e1[2], q = _c * v.e2[0] + dy * v.e2[1] + _h * v.e2[2];
if (v.kind === 'av') {
var _w = (p / v.Rv) * (p / v.Rv) + (q / v.Rw) * (q / v.Rw);
if (_w > 1.12) return false;
if (_w > 0.86 && ax > -2.5 && ax < 2.5) return true;  
if (_w > 1) return false;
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
var th = Math.PI / 3 + k * 2 * Math.PI / 3, _9 = Math.abs(-Math.sin(th) * p + Math.cos(th) * q);
if (_9 < 1.1 && (Math.cos(th) * p + Math.sin(th) * q) > 0) return true;
}
}
return false;
}
var SIDS = [], SIDX = {};
function _V(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
_V('BG');
parts.forEach(function (p) { p.sidI = _V(p.sid); p.wallI = _V(p.wallSid || 'WALL'); });
_V('IVS'); paps.forEach(function (p) { p.sidI = _V(p.sid); });
valves.forEach(function (v) { v.sidI = _V(v.sid); });
_V('PERI'); _V('LIVER');
var IVS_I = SIDX.IVS, _iJ = parts[bySid.RV.i].out;
function near(_b, x, y, z) { var _c = x - _b.c[0], dy = y - _b.c[1], _h = z - _b.c[2]; return _c * _c + dy * dy + _h * _h <= _b.br * _b.br; }
function _eA(p, x, y, z) { var c = p.clip; return !c || ((x - c.p[0]) * c.n[0] + (y - c.p[1]) * c.n[1] + (z - c.p[2]) * c.n[2]) >= 0; }
function classify(x, y, z, act) {
var i, n, v, p;
if (_by) { var _bx = _by(x, y, z); if (_bx) return _bx; }  
var _gq = act ? act.valves : valves;
for (i = 0; i < _gq.length; i++) { v = _gq[i]; if (near(v, x, y, z) && _je(v, x, y, z)) return MAT.VALVE * 256 + v.sidI; }
var _dR = act ? act.parts : parts, _cH = 0, firstShell = -1;
for (i = 0, n = _dR.length; i < n; i++) {
p = _dR[i];
if (!near(p, x, y, z) || !_eA(p, x, y, z)) continue;  
if (p.rs && _bd(_dC, x, y, z)) continue;
if (p.ro && _bd(_hX, x, y, z)) continue;
var _du;
if (p.cav.t === 'T' && p.tubeW != null) { var td = _jb(p.cav, x, y, z); if (td > p.tubeW) continue; _du = td <= 0; }
else { if (!inside(p.out, x, y, z)) continue; _du = inside(p.cav, x, y, z); }
if (_du) {
if ((_cH & ~p.connMask) === 0) {
if (p.sid === 'LV') { for (var k = 0; k < paps.length; k++) if (_bd(paps[k].e, x, y, z)) return MAT.PAP * 256 + paps[k].sidI; }
return MAT.BLOOD * 256 + p.sidI;
}
break;
}
_cH |= (1 << p.i);
if (firstShell < 0) firstShell = i;
}
if (firstShell >= 0 || i < n) {
var _bG = _dR[firstShell >= 0 ? firstShell : i];
if (_bG.sid === 'LV') return MAT.MYO * 256 + (inside(_iJ, x, y, z) ? IVS_I : _bG.wallI);
if (_bG.sid === 'RV') return MAT.MYO * 256 + _bG.wallI;
return MAT.WALL * 256 + _bG.wallI;
}
if (_bd(_ik, x, y, z) && ((x) * U[0] + y * U[1] + z * U[2]) > -2) return MAT.PERI * 256 + SIDX.PERI;
if (inside(_il, x, y, z) && _eA(parts[bySid.RV.i], x, y, z)) return MAT.PERI * 256 + SIDX.PERI;
if (_bp) return _bp(x, y, z, true);  
if (_bd(LIVER, x, y, z)) return MAT.LIVER * 256 + SIDX.LIVER;
return 0;
}
var _bp = null, _by = null;
function setBackground(_D) { _bp = _D; }
function setForeground(_D) { _by = _D; }
var _ht = -72;  
function blocking(x, y, z) {
if (_by) { var _bx = _by(x, y, z); if (_bx) return _bx >> 8; }
var m = z > _ht ? classify(x, y, z) >> 8 : (_bp ? _bp(x, y, z, true) >> 8 : 0);
return m === MAT.AIR || m === MAT.BONE ? m : 0;
}
 
function cull(_b, _dG, pad) {
pad = pad || 0;
function _e1(s) { return Math.abs((s.c[0] - _b[0]) * _dG[0] + (s.c[1] - _b[1]) * _dG[1] + (s.c[2] - _b[2]) * _dG[2]) <= s.br + pad; }
return { parts: parts.filter(_e1), valves: valves.filter(_e1) };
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
SVC_J: SVC_J, SVC_U: SVC_U, IVC_J: IVC_J, IVC_D: IVC_D, LAA: V.add(_hN, V.mul(_fr, 14)), MV_RIDGE: MV_RIDGE },
aorta: { pts: _aO, r: _a4 }
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$, V = Z$.V, A = Z$.Anatomy, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
 
MAT.AIR = 8; MAT.BONE = 9; MAT.SOFT = 10; MAT.DIAPH = 11; MAT.SHADOW = 12;
MAT.FLUID = 13; MAT.FLUIDB = 14; MAT.SOLID = 15; MAT.PANC = 16; MAT.GBRIGHT = 17; MAT.GDARK = 18;
MAT.FATR = 19; MAT.MUSCLE = 20; MAT.FAT = 21;
MAT.RFAT = 22;  
MAT.KCORTEX = 23; MAT.KSINUS = 24; MAT.SPLEEN = 25; MAT.PFAT = 26; MAT.UTERUS = 27; MAT.PROST = 28;  
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var _hB = sid('SKIN'), _hy = sid('FAT'), _hz = sid('MUSCLE'), _cl = sid('RIB'),
_fb = sid('STERNUM'), _e9 = sid('LUNG'), _e5 = sid('DIAPHRAGM'), _e6 = sid('HEPV'),
_hA = sid('SHADOW'), _dr = sid('SOFT'), _ds = sid('SPINE'),
_dq = sid('RFAT'), I_LTIP = sid('LTIP'), _dp = sid('PUBIS'), _e7 = sid('ILIUM'), _fa = sid('SACRUM');
var _e8 = SIDX.LIVER;
 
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
var _ac = [0, 0], _fT = 'supine';
function setPosition(p) { _fT = p || 'supine'; _ac = [0, 0]; }
function position() { return _fT; }
 
function by(z) {  
if (z >= P.taperZ[0]) return P.BY;
if (z <= P.taperZ[1]) return P.taperBY;
return P.BY + (P.taperBY - P.BY) * (P.taperZ[0] - z) / (P.taperZ[0] - P.taperZ[1]);
}
function _gT(z) { return (z < P.taperZ[0] && z > P.taperZ[1]) ? (P.BY - P.taperBY) / (P.taperZ[0] - P.taperZ[1]) : 0; }
function skinY(x, z) {  
var q = (x - P.X0) / P.AX; if (Math.abs(q) >= 0.995) return null;
return P.YC + by(z == null ? 0 : z) * Math.sqrt(1 - q * q);
}
 
function _dv(_c, dy, z) {
var b = by(z), _ah = 2 * _c / (P.AX * P.AX), _ai = 2 * dy / (b * b), _cj = -2 * dy * dy / (b * b * b) * _gT(z);
return V.norm([-_ah, -_ai, -_cj]);
}
function inwardN(x) { return _dv(x - P.X0, skinY(x, 0) - P.YC, 0); }
function phiOf(_c, dy, z) { return Math.atan2(_c / P.AX, dy / by(z)); }  
function surfaceAt(phi, z) {  
var b = by(z), _c = P.AX * Math.sin(phi), dy = b * Math.cos(phi);
return { p: [P.X0 + _c - _ac[0], P.YC + dy - _ac[1], z], n: _dv(_c, dy, z), t: [0, 0, 1], phi: phi };
}
function surface(u, v, W) {
if (v < P.zPubis) return null;
if (!W || !W.side || W.side === 'front') {
var y = skinY(u, v); if (y == null) return null;
return { p: [u - _ac[0], y - _ac[1], v], n: _dv(u - P.X0, y - P.YC, v), t: [0, 0, 1], phi: phiOf(u - P.X0, y - P.YC, v) };
}
var phi = W.phi0 * V.DEG, _iP = W.side === 'left' ? -1 : 1, s = 0, step = 1, b = by(v);
var arc = Math.abs(u), dir = (u >= 0 ? 1 : -1) * _iP;
while (s < arc) {  
var r = Math.hypot(P.AX * Math.cos(phi), b * Math.sin(phi)), _eJ = Math.min(step, arc - s);
phi += dir * _eJ / r; s += _eJ;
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
var _ip = (-dy / P.BY - P.diaPostFrom) / (1 - P.diaPostFrom);
var _g8 = Math.max(P.diaLatDrop * smooth(lat), P.diaPostDrop * smooth(_ip));
return diaZ(_c) - _g8;
}
 
function spineFront(z) {
var z0 = P.lumbarZ[0], _gw = P.lumbarZ[1];
if (z >= z0) return P.spineFront; if (z <= _gw) return P.lumbarFront;
return P.spineFront + (P.lumbarFront - P.spineFront) * (z0 - z) / (z0 - _gw);
}
function _iX(z) { return z < P.lumbarZ[1] ? P.lumbarHalf : z > P.lumbarZ[0] ? P.spineHalf : P.spineHalf + (P.lumbarHalf - P.spineHalf) * (P.lumbarZ[0] - z) / (P.lumbarZ[0] - P.lumbarZ[1]); }
function sacrumFront(z) {  
var f = (P.sacrumTop - z) / (P.sacrumTop - P.zPubis); f = f < 0 ? 0 : f > 1 ? 1 : f;
return P.lumbarFront - P.sacrumDrop * Math.pow(f, 1.5);
}
function _fc(b, x, y, z) { return x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1] && y >= b.y; }
function _eM(E, x, y) {
var c = E.c, r = E.r;
var t = 1 - ((x - c[0]) / r[0]) * ((x - c[0]) / r[0]) - ((y - c[1]) / r[1]) * ((y - c[1]) / r[1]);
return t <= 0 ? -1e9 : c[2] + r[2] * Math.sqrt(t);
}
function liverTopZ(x, y) { return Math.max(_eM(P.liver, x, y), _eM(P.liverR2, x, y)); }  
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
var _fj = A.L.IVC_J, _fi = A.L.IVC_D, _ck = V.lerp(_fj, _fi, 0.6);
var _e2 = V.norm(V.sub(_fi, _fj));
var _e3 = V.perp([1, 0, 0], _e2);  
var _hw = V.norm(V.cross(_e2, _e3));  
function _dn(a, b, len) {
return V.add(_ck, V.mul(V.norm(V.add(V.mul(_e3, a), V.mul(_hw, b))), len));
}
var _do = [[_ck, _dn(-1, 0.3, 66)],  
[_ck, _dn(-0.4, -0.92, 58)],  
[_ck, _dn(0.88, -0.45, 52)]];  
function _hH(x, y, z) {
for (var i = 0; i < _do.length; i++) {
var a = _do[i][0], b = _do[i][1];
var _c = b[0] - a[0], dy = b[1] - a[1], _h = b[2] - a[2];
var px = x - a[0], _g = y - a[1], _z = z - a[2];
var t = (px * _c + _g * dy + _z * _h) / (_c * _c + dy * dy + _h * _h);
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _k = px - _c * t, _o = _g - dy * t, _y = _z - _h * t;
var r = 7.0 - 3.2 * t;
if (_k * _k + _o * _o + _y * _y <= r * r) return true;
}
return false;
}
var _aN = A.aorta, _cX = [];
(function () {
for (var i = 0; i < _aN.pts.length - 1; i++) {
if (_aN.pts[i][2] > P.aoClearZmax && _aN.pts[i + 1][2] > P.aoClearZmax) continue;
var a = _aN.pts[i], b = _aN.pts[i + 1], d = V.sub(b, a);
_cX.push({ a: a, d: d, L2: V.dot(d, d) || 1e-6, r: Math.max(_aN.r[i], _aN.r[i + 1]) + 2.4 + P.aoClear });
}
})();
function nearAorta(x, y, z) {
if (z > P.aoClearZmax + 30 || Math.abs(x + 10) > 60 || y > 20) return false;  
for (var i = 0; i < _cX.length; i++) {
var g = _cX[i], px = x - g.a[0], _g = y - g.a[1], _z = z - g.a[2];
var t = (px * g.d[0] + _g * g.d[1] + _z * g.d[2]) / g.L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
var _k = px - g.d[0] * t, _o = _g - g.d[1] * t, _y = _z - g.d[2] * t;
if (_k * _k + _o * _o + _y * _y <= g.r * g.r) return true;
}
return false;
}
var _fR = Math.acos(-30 / P.BY) / V.DEG;  
function ribAt(k, _c, _bM) {
var _4 = Math.abs(_bM);
if (k < P.ribN) {  
var _g9 = P.AX * Math.sin(_fR * V.DEG);
return P.ribZ0 - k * P.ribPitch - P.ribSlope * _g9 + P.ribTilt * (_4 - _fR);
}
return P.ribZ0 - k * P.ribPitch - P.ribSlope * P.AX + P.ribTilt * (_4 - 90);  
}
var _bT = { t: 0, n: [0, 0, 0] };
function setSlab(n, t) { _bT.t = t || 0; if (n) _bT.n = n; }
function _gf(x, y, z, _c) {
var _I = spineFront(z), _e4 = _iX(z), _df = P.spineFront - P.spineBack;
if (!(Math.abs(_c) <= _e4 && y <= _I && y >= _I - _df && ((z % P.spinePitch) + P.spinePitch) % P.spinePitch > P.spineDisc)) return false;
var _o = (y - (_I - _df / 2)) / (_df / 2), _k = _c / _e4;
return z > P.lumbarZ[0] || _o < 0 || _k * _k + _o * _o <= 1;
}
function boneAt(x, y, z, _c, depth) {
 
if (z < P.sacrumTop) {
var _gc = sacrumFront(z), _hx = P.sacrumHalf + (z > P.sacrumTop - 40 ? 15 * (1 - (P.sacrumTop - z) / 40) : 0);  
if (Math.abs(_c) <= _hx && y <= _gc && y >= _gc - P.sacrumThick) return MAT.BONE * 256 + _fa;
} else {
if (_gf(x, y, z, _c)) return MAT.BONE * 256 + _ds;
if (_bT.t > 0 && z < P.lumbarZ[0] && Math.abs(_c) < 40 && y > -100 && y < -20) {
var _aD = _bT.n;
for (var _cI = -2; _cI <= 2; _cI++) { if (!_cI) continue; var _cu = _bT.t * _cI / 2;
if (_gf(x + _aD[0] * _cu, y + _aD[1] * _cu, z + _aD[2] * _cu, _c + _aD[0] * _cu)) return MAT.BONE * 256 + _ds; }
}
}
var dy = y - P.YC, _bM = phiOf(_c, dy, z) / V.DEG, _4 = Math.abs(_bM);
 
if (z <= P.pubis.z[1] && z >= P.pubis.z[0]) {
if (dy > 0 && Math.abs(_c) <= P.pubis.halfW && depth >= P.pubis.d0 && depth <= P.pubis.d1) return MAT.BONE * 256 + _dp;
if (_4 >= P.pubis.ramiDeg[0] && _4 <= P.pubis.ramiDeg[1] && z >= P.pubis.ramiZ[0] && z <= P.pubis.ramiZ[1] && depth >= P.dMusc && depth <= P.dMusc + 20) return MAT.BONE * 256 + _dp;
}
if (z <= P.ilium.z[1] && z >= P.ilium.z[0] && _4 >= P.ilium.deg[0] && _4 <= P.ilium.deg[1] && depth >= P.ilium.d0 && depth <= P.ilium.d1) return MAT.BONE * 256 + _e7;
if (depth >= P.dFat && depth <= P.sternDeep && Math.abs(_c) <= P.sternHalf && dy > -30 &&
z >= P.xiphoid && z <= P.sternTop) return MAT.BONE * 256 + _fb;
if (depth < P.dFat || depth > P.ribDeep) return 0;
var k;
if (dy > -30) {  
if (Math.abs(_c) > P.sternHalf && z >= costalMargin(_c)) {
var _iV = P.ribSlope * Math.abs(_c);
for (k = 0; k < P.ribN; k++) {
if (Math.abs(z - (P.ribZ0 - k * P.ribPitch - _iV)) <= P.ribHalf) return MAT.BONE * 256 + _cl;
}
}
} else if (_4 <= 165) {  
for (k = 0; k < P.ribN; k++) if (Math.abs(z - ribAt(k, _c, _bM)) <= P.ribHalf) return MAT.BONE * 256 + _cl;
}
 
if (_4 <= 165) {
for (k = 0; k < P.ribLowN; k++) {
if (_4 < P.ribEndDeg[k]) continue;
if (Math.abs(z - ribAt(P.ribN + k, _c, _bM)) <= P.ribHalf) return MAT.BONE * 256 + _cl;
}
}
return 0;
}
 
function depthOf(_c, dy, z) {
var b = by(z == null ? 0 : z), _fY = _c / P.AX, _fZ = dy / b, _M = _fY * _fY + _fZ * _fZ;
if (_M >= 1) return -1;
var q = Math.sqrt(_M);
if (q < 1e-3) return b;
return (1 / q - 1) * Math.hypot(_c, dy);
}
function foreground(_at, _b5, bz) {
var x = _at + _ac[0], y = _b5 + _ac[1], z = bz;
if (z < P.zPubis) return 0;
var _c = x - P.X0, dy = y - P.YC, depth = depthOf(_c, dy, z);
if (depth < 0) return 0;
return boneAt(x, y, z, _c, depth);
}
 
var _cU = null;
function setAbdomen(_D) { _cU = _D; }
 
var _de = null;
function setDomeTop(_D) { _de = _D; }
function floorZ(x, y) {  
var f = Math.max(diaZ2(x - P.X0, y - P.YC), liverTopZ(x, y));
if (_de) { var d = _de(x, y); if (d > f) f = d; }
return f;
}
 
function classify(_at, _b5, bz, _gQ) {
var x = _at + _ac[0], y = _b5 + _ac[1], z = bz;
if (z < P.zPubis) return 0;  
var _c = x - P.X0, dy = y - P.YC, depth = depthOf(_c, dy, z);
if (depth < 0) return 0;  
if (!_gQ) { var _es = boneAt(x, y, z, _c, depth); if (_es) return _es; }
if (depth <= P.dSkin) return MAT.SOFT * 256 + _hB;
if (depth <= P.dFat) return MAT.FAT * 256 + _hy;
if (depth <= P.dMusc) return MAT.MUSCLE * 256 + _hz;
var _aw = floorZ(x, y);  
if (Math.abs(z - _aw) <= P.diaHalf) return MAT.DIAPH * 256 + _e5;
if (z > _aw) {  
var _dD = Math.abs(_c) <= P.medHalf && z >= P.medZmin;
if (z < diaZ(_c) - P.lungRecess) return MAT.SOFT * 256 + _dr;  
if (!_dD && z < P.lungTop && !_fc(P.notchPS, x, y, z) && !_fc(P.notchAP, x, y, z))
return MAT.AIR * 256 + _e9;
if (nearAorta(x, y, z)) return MAT.RFAT * 256 + _dq;
return MAT.SOFT * 256 + _dr;
}
if (_cU) { var g = _cU(x, y, z); if (g) return g; }  
if (_hH(_at, _b5, bz)) return MAT.BLOOD * 256 + _e6;  
if (nearAorta(x, y, z)) return MAT.RFAT * 256 + _dq;  
if (insideLiver(x, y, z)) return MAT.LIVER * 256 + (isLiverTip(x, y, z) ? I_LTIP : _e8);
return MAT.SOFT * 256 + _dr;
}
Z$.Body = {
P: P, classify: classify, foreground: foreground, boneAt: boneAt, surface: surface, surfaceAt: surfaceAt, skinY: skinY, inwardN: inwardN, by: by, phiOf: phiOf,
costalMargin: costalMargin, diaZ: diaZ, diaZ2: diaZ2, spineFront: spineFront, sacrumFront: sacrumFront, depthOf: depthOf, insideLiver: insideLiver, isLiverTip: isLiverTip, liverTopZ: liverTopZ, inEll: inEll, nearAorta: nearAorta, ribAt: ribAt,
setPosition: setPosition, position: position, setAbdomen: setAbdomen, setSlab: setSlab, setDomeTop: setDomeTop, floorZ: floorZ,
offset: function () { return _ac; },
SID: { RIB: _cl, STERNUM: _fb, LUNG: _e9, DIAPHRAGM: _e5, HEPV: _e6, SHADOW: _hA, LIVER: _e8, SPINE: _ds, RFAT: _dq, LTIP: I_LTIP, PUBIS: _dp, ILIUM: _e7, SACRUM: _fa }
};
 
A.NAMES.LUNG = 'Lung'; A.NAMES.RIB = 'Rib'; A.NAMES.STERNUM = 'Sternum';
A.NAMES.DIAPHRAGM = 'Diaphragm'; A.NAMES.HEPV = 'Hepatic v'; A.NAMES.LIVER = 'Liver'; A.NAMES.LTIP = 'Liver tip';
A.NAMES.SKIN = 'Skin'; A.NAMES.FAT = 'Fat'; A.NAMES.MUSCLE = 'Muscle'; A.NAMES.SOFT = 'Soft tissue';
A.NAMES.SHADOW = 'Shadow'; A.NAMES.SPINE = 'Vertebra'; A.NAMES.RFAT = 'Retroperitoneal fat';
A.NAMES.PUBIS = 'Pubis'; A.NAMES.ILIUM = 'Iliac bone'; A.NAMES.SACRUM = 'Sacrum';
})(typeof window !== 'undefined' ? window : globalThis);
 
(function (_e) { _e.Z$.Anatomy.setBackground(_e.Z$.Body.classify); _e.Z$.Anatomy.setForeground(_e.Z$.Body.foreground); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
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
function volumeFromCSA(_ae, age) { var f = K.FORMULA; return f.a + f.b * _ae - f.c * age; }
 
var CASE = { contents: 'fluid', volume: 100, size: 'moderate', age: 40, weight: 70, bubbles: false };
function getCase() { return Object.assign({}, CASE); }
function targets(c) {
c = c || CASE;
var t = { contents: c.contents, age: c.age, weight: c.weight };
if (c.contents === 'empty' || (c.contents === 'fluid' && !(c.volume > 0))) {
t.volume = 0; t.csaRLD = K.FLOOR; t.csaSup = K.FLOOR; t.grade = 0; t.floor = true;
} else if (c.contents === 'solid') {
var _fB = K.SOLID_ML[c.size] || K.SOLID_ML.moderate;
t.volume = null; t.size = c.size; t.csaRLD = csaFromVolume(_fB, c.age); t.csaSup = t.csaRLD; t.grade = 2; t.floor = false; t.solidML = _fB;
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
function deltaFor(_ae, pos) {
var T = Z$.CASES && Z$.CASES.table, j = pos === 'supine' ? 2 : 1;
if (T && T.length > 1) {  
if (_ae <= T[0][j]) return T[0][0];
for (var i = 1; i < T.length; i++) if (_ae <= T[i][j]) {
var f = (_ae - T[i - 1][j]) / (T[i][j] - T[i - 1][j]); return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f;
}
var a = T[T.length - 2], b = T[T.length - 1];
return b[0] + (_ae - b[j]) / (b[j] - a[j]) * (b[0] - a[0]);
}
var _i = -3, hi = 60;  
for (var k = 0; k < 40; k++) { var m = (_i + hi) / 2; if (areaEstimate(m) < _ae) _i = m; else hi = m; }
return (_i + hi) / 2;
}
 
function _a9(_Z, _bo, n) {
var pts = A.spline(_Z, n), smp = [], i;
for (i = 0; i < pts.length; i++) {
var k = Math.min(_Z.length - 2, Math.floor(i / n)), f = Math.min(1, (i - k * n) / n);
var a0 = _bo[k], _ar = _bo[k + 1], _b = { c: pts[i] };
['rA', 'rC', 'w', 'kA'].forEach(function (key) { _b[key] = a0[key] + (_ar[key] - a0[key]) * f; });
_b.seg = f < 0.5 ? a0.seg : _ar.seg;
_b.cap = ((f < 0.5 ? a0.cap : _ar.cap) || 0);
smp.push(_b);
}
var segs = [];
for (i = 0; i < smp.length - 1; i++) {
var a = smp[i].c, b = smp[i + 1].c, d = V.sub(b, a), L2 = V.dot(d, d) || 1e-6, _cb = V.norm(d);
var n1 = V.perp([0, 1, 0], _cb);  
if (Math.abs(V.dot(_cb, [0, 1, 0])) > 0.98) n1 = V.perp([0, 0, 1], _cb);
var n2 = V.cross(_cb, n1);
segs.push({ a: a, d: d, L2: L2, n1: n1, n2: n2, m: V.lerp(a, b, 0.5), hl: Math.sqrt(L2) / 2, i: i });
}
return { smp: smp, segs: segs, cur: null };
}
 
function _is(T, _D) {
var cur = T.smp.map(function (s, i) { return _D ? _D(s, i) : { rA: s.rA, rC: s.rC, w: s.w }; });
T.cur = cur;
T.segs.forEach(function (g) {
var r0 = cur[g.i], r1 = cur[g.i + 1];
g.br = g.hl + Math.max(r0.rA + r0.w, r0.rC + r0.w, r1.rA + r1.w, r1.rC + r1.w) + 1;
});
}
 
function _ba(T, x, y, z) {
var s = T.segs, cur = T.cur;
for (var i = 0; i < s.length; i++) {
var g = s[i], _az = x - g.m[0], _aA = y - g.m[1], _aB = z - g.m[2];
if (_az * _az + _aA * _aA + _aB * _aB > g.br * g.br) continue;
var px = x - g.a[0], _g = y - g.a[1], _z = z - g.a[2];
var t = (px * g.d[0] + _g * g.d[1] + _z * g.d[2]) / g.L2;
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _k = px - g.d[0] * t, _o = _g - g.d[1] * t, _y = _z - g.d[2] * t;
var e1 = _k * g.n1[0] + _o * g.n1[1] + _y * g.n1[2], e2 = _k * g.n2[0] + _o * g.n2[1] + _y * g.n2[2];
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
 
function _jf(h) {
var _gd = 1 / Math.sqrt(h.ql), so = 1 / Math.sqrt(h.qo);
return Math.max(0, Math.min(1, (1 - _gd) / Math.max(1e-6, so - _gd)));
}
function _hR(k, _h5) {  
if (k < 0.12) return _h5 ? MAT.GDARK : MAT.GBRIGHT;  
if (k < 0.36) return MAT.GDARK;  
if (k < 0.56) return MAT.GBRIGHT;  
if (k < 0.88) return MAT.GDARK;  
return MAT.GBRIGHT;  
}
 
var _cK = [
[76, 12, -58], [70, 26, -84], [58, 40, -110], [40, 50, -130],
[22, 55, -136], [0, 55, -132], [-24, 51, -126], [-40, 46, -121],
[-52, 40, -118], [-62, 32, -120], [-68, 18, -140], [-66, 8, -166]];
var _iZ = [
{ seg: 'FUNDUS', rA: 24, rC: 26, w: 3, kA: 0 }, { seg: 'FUNDUS', rA: 24, rC: 27, w: 3, kA: 0 },
{ seg: 'GBODY', rA: 15, rC: 22, w: 4, kA: 0, cap: 1 }, { seg: 'GBODY', rA: 10, rC: 16, w: 4, kA: 0, cap: 1 },
{ seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 0.7 }, { seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 1 },
{ seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 1 }, { seg: 'ANTRUM', rA: K.RA0, rC: K.RC0, w: K.WALL_EMPTY, kA: 0.6 },
{ seg: 'PYLORUS', rA: 1.5, rC: 3, w: 6, kA: 0 }, { seg: 'DUOD', rA: 7, rC: 9, w: 2.5, kA: 0 },
{ seg: 'DUOD', rA: 6, rC: 7, w: 2.5, kA: 0 }, { seg: 'DUOD', rA: 6, rC: 7, w: 2.5, kA: 0 }];
var STOMACH = _a9(_cK, _iZ, 4);
 
function fixed(rA, rC, w, seg) { return { seg: seg, rA: rA, rC: rC, w: w, kA: 0 }; }
var PANC = _a9([[-50, 22, -142], [-26, 26, -132], [-8, 25, -127], [18, 21, -118], [52, 10, -102]],
[fixed(8.5, 13, 0, 'PANC'), fixed(7, 11, 0, 'PANC'), fixed(7, 11, 0, 'PANC'), fixed(6.5, 10, 0, 'PANC'), fixed(6, 9, 0, 'PANC')], 4);
var SMA = _a9([[-12, -18, -108], [-12, -6, -116], [-12, 0, -130], [-12, 2, -150], [-12, 2, -190]],
[fixed(3.5, 3.5, 3, 'SMA'), fixed(3.5, 3.5, 3, 'SMA'), fixed(3.5, 3.5, 3, 'SMA'), fixed(3.2, 3.2, 3, 'SMA'), fixed(3, 3, 3, 'SMA')], 3);
var CELIAC = _a9([[-12, -18, -96], [-12, -6, -92], [-12, 4, -90]],
[fixed(3.5, 3.5, 2, 'CELIAC'), fixed(3.5, 3.5, 2, 'CELIAC'), fixed(3, 3, 2, 'CELIAC')], 3);
var SPLV = _a9([[50, 4, -102], [20, 10, -118], [-4, 12, -127], [-22, 14, -132]],
[fixed(3.5, 3.5, 0, 'SPLV'), fixed(4, 4, 0, 'SPLV'), fixed(4, 4, 0, 'SPLV'), fixed(4.5, 4.5, 0, 'SPLV')], 4);
var COLON = _a9([[-78, 48, -168], [-40, 56, -176], [0, 58, -178], [40, 55, -174], [72, 42, -160]],
[fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(15, 17, 2, 'COLON'), fixed(14, 16, 2, 'COLON')], 4);
var GB = { c: [-62, 46, -124], r: [12, 10, 28], w: 1.5 };
[PANC, SMA, CELIAC, SPLV, COLON].forEach(function (T) { _is(T); });
 
var _db = { supine: 0, rld: 0 }, _aE = { supine: null, rld: null, src: null }, _bq = { supine: 'empty', rld: 'empty' };
function _cB() {
var t = targets();
_aE.src = Z$.CASES && Z$.CASES.table ? 'table' : 'estimate';
_b7 = '';
['supine', 'rld'].forEach(function (pos) {
var _ae = pos === 'rld' ? t.csaRLD : t.csaSup, d = deltaFor(_ae, pos);
_db[pos] = d;
var _et = 1 + 0.5 * Math.max(0, d) / 25, w = wallFor(d);
_aE[pos] = STOMACH.smp.map(function (s) {
if (s.seg === 'ANTRUM') return { rA: s.rA + K.FA * d * s.kA, rC: s.rC + d * s.kA, w: s.w + (w - K.WALL_EMPTY) * s.kA };
if (s.seg === 'GBODY') return { rA: s.rA * _et, rC: s.rC * _et, w: s.w };
return { rA: s.rA, rC: s.rC, w: s.w };
});
 
if (t.contents === 'solid') _bq[pos] = 'solid';
else if (t.contents === 'empty' || t.volume === 0) _bq[pos] = 'empty';
else _bq[pos] = (pos === 'rld' || t.grade === 2) ? 'fluid' : 'empty';
});
}
function setCase(c) {
if (c) for (var k in c) if (c[k] !== undefined) CASE[k] = c[k];
if (CASE.contents === 'empty') CASE.volume = 0;
_cB();
}
function setDelta(pos, d) {  
_cB();
_db[pos] = d; _b7 = '';
var w = wallFor(d);
_aE[pos] = STOMACH.smp.map(function (s) {
if (s.seg === 'ANTRUM') return { rA: s.rA + K.FA * d * s.kA, rC: s.rC + d * s.kA, w: s.w + (w - K.WALL_EMPTY) * s.kA };
return { rA: s.rA, rC: s.rC, w: s.w };
});
}
 
var _b7 = '';
function _jd(pos) {
if (pos === _b7) return;
_b7 = pos;
STOMACH.cur = _aE[pos] || _aE.supine;
STOMACH.segs.forEach(function (g) {
var r0 = STOMACH.cur[g.i], r1 = STOMACH.cur[g.i + 1];
g.br = g.hl + Math.max(r0.rA + r0.w, r0.rC + r0.w, r1.rA + r1.w, r1.rC + r1.w) + 1;
});
}
function _hW(seg, h, pos, content, x, y, z) {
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
if (!_aE.supine || (_aE.src === 'estimate' && Z$.CASES && Z$.CASES.table)) _cB();  
_jd(pos);
var _B = pos === 'rld' ? K.RLD_SHIFT : null;
var h = _ba(STOMACH, _B ? x - _B[0] : x, _B ? y - _B[1] : y, _B ? z - _B[2] : z);
if (h) {
var seg = h.seg, content = _bq[pos];
if (h.ql <= 1) return _hW(seg, h, pos, content, x, y, z) * 256 + S[seg];
var dark = (seg === 'ANTRUM' || seg === 'GBODY') && content === 'empty';
return _hR(_jf(h), dark) * 256 + S[seg + '_W'];
}
 
var _ah = (x - GB.c[0]) / GB.r[0], _ai = (y - GB.c[1]) / GB.r[1], _cj = (z - GB.c[2]) / GB.r[2], _ho = _ah * _ah + _ai * _ai + _cj * _cj;
if (_ho <= 1) {
var gi = (x - GB.c[0]) / (GB.r[0] - GB.w), _ci = (y - GB.c[1]) / (GB.r[1] - GB.w), _eX = (z - GB.c[2]) / (GB.r[2] - GB.w);
return (gi * gi + _ci * _ci + _eX * _eX <= 1 ? MAT.FLUID * 256 + S.GB : MAT.GBRIGHT * 256 + S.GB_W);
}
h = _ba(COLON, x, y, z);
if (h) return h.ql <= 1 ? MAT.AIR * 256 + S.COLON : MAT.GBRIGHT * 256 + S.COLON_W;
h = _ba(SMA, x, y, z);
if (h) return h.ql <= 1 ? MAT.BLOOD * 256 + S.SMA : MAT.FATR * 256 + S.FATRING;
h = _ba(CELIAC, x, y, z);
if (h) return h.ql <= 1 ? MAT.BLOOD * 256 + S.CELIAC : MAT.FATR * 256 + S.FATRING;
h = _ba(SPLV, x, y, z);
if (h) return MAT.BLOOD * 256 + S.SPLV;
h = _ba(PANC, x, y, z);
if (h) return MAT.PANC * 256 + S.PANC;
return 0;
}
B.setAbdomen(classify);
 
function _b2(T, x) {  
var s = T.smp, best = null, _as = 1e9;
for (var i = 0; i < s.length - 1; i++) {
var a = s[i].c, b = s[i + 1].c;
if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { var f = (x - a[0]) / (b[0] - a[0]); return V.lerp(a, b, f); }
var d = Math.abs(a[0] - x); if (d < _as) { _as = d; best = a; }
}
return best;
}
function _cZ(z) {
var p = A.aorta.pts, best = p[0];
for (var i = 0; i < p.length; i++) if (Math.abs(p[i][2] - z) < Math.abs(best[2] - z)) best = p[i];
return best;
}
var X0 = B.P.X0;
var L = {
ANT_MID: _b2(STOMACH, X0), ANT_L: _b2(STOMACH, X0 + 22), ANT_R: _b2(STOMACH, X0 - 20),
PANC_MID: _b2(PANC, X0), SMA_MID: [X0, 0, -130], CELIAC_O: [X0, -10, -93],
AO_MID: _cZ(-128), AO_CAUD: _cZ(-170), AO_CRAN: _cZ(-95),
LIVER_L: [X0, 66, -96], SPINE_MID: [X0, -46, -128], GB_C: GB.c.slice(), PYL: _cK[8].slice(),
BODY_C: _cK[3].slice(), FUNDUS_C: _cK[1].slice(), COLON_MID: [X0, 58, -178]
};
Z$.Gastric = {
K: K, S: S, L: L, csaFromVolume: csaFromVolume, volumeFromCSA: volumeFromCSA,
getCase: getCase, setCase: setCase, targets: targets, csaFor: csaFor, deltaFor: deltaFor, areaEstimate: areaEstimate,
delta: function (pos) { return _db[pos === 'rld' ? 'rld' : 'supine']; }, setDelta: setDelta, wallFor: wallFor,
content: function (pos) { return _bq[pos === 'rld' ? 'rld' : 'supine']; },
classify: classify, STOMACH: STOMACH, PANC: PANC, SMA: SMA, COLON: COLON, GB: GB, prepared: function (pos) { return _aE[pos]; }
};
_cB();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, _eZ = Z$.Gastric, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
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
 
function frame(a0, hint) { a0 = V.norm(a0); var _aM = V.perp(hint, a0), _ar = V.cross(_aM, a0); return [a0, _ar, _aM]; }
function E(c, ax, r) { return { c: c, ax: ax, r: r, br: Math.max(r[0], r[1], r[2]) }; }
 
function _F(e, x, y, z) {
var _c = x - e.c[0], dy = y - e.c[1], _h = z - e.c[2], a = e.ax;
var _2 = (_c * a[0][0] + dy * a[0][1] + _h * a[0][2]) / e.r[0];
var _3 = (_c * a[1][0] + dy * a[1][1] + _h * a[1][2]) / e.r[1];
var _M = (_c * a[2][0] + dy * a[2][1] + _h * a[2][2]) / e.r[2];
return Math.sqrt(_2 * _2 + _3 * _3 + _M * _M);
}
function near(e, x, y, z, pad) { var _c = x - e.c[0], dy = y - e.c[1], _h = z - e.c[2], b = e.br + (pad || 0); return _c * _c + dy * dy + _h * _h <= b * b; }
 
function _9(e, x, y, z, q) { var d = Math.hypot(x - e.c[0], y - e.c[1], z - e.c[2]); return q >= 1 ? d * (1 - 1 / q) : -d * (1 / q - 1); }
function _i8(e, x, y) {  
var _i = e.c[2] - e.br, hi = e.c[2] + e.br;
if (_F(e, x, y, e.c[2]) > 1) {  
var best = -1e9; for (var z = hi; z >= _i; z -= 2) if (_F(e, x, y, z) <= 1) { best = z; break; } return best;
}
for (var k = 0; k < 20; k++) { var m = (_i + hi) / 2; if (_F(e, x, y, m) <= 1) _i = m; else hi = m; }
return _i;
}
 
var RKID = E([-98, -58, -175], frame([0.36, -0.15, 0.92], [0.45, 0.89, 0]), [55, 27, 15]);
var LKID = E([52, -68, -160], frame([-0.36, -0.15, 0.92], [-0.45, 0.89, 0]), [55, 27, 15]);
var _iH = E(RKID.c, RKID.ax, [36, 13, 7]), _hV = E(LKID.c, LKID.ax, [36, 13, 7]);
var RFAT = E(RKID.c, RKID.ax, [55 + K.PFAT, 27 + K.PFAT, 15 + K.PFAT]), _dA = E(LKID.c, LKID.ax, [55 + K.PFAT, 27 + K.PFAT, 15 + K.PFAT]);
var SPL = E([94, -56, -138], frame([-0.2, -0.25, 0.95], [-0.725, 0.689, 0]), [60, 35, 20]);
var _iu = { a: [X0 - 40, -58, -130], b: [X0 - 58, -44, -330], r: 20 }, _it = { a: [X0 + 40, -58, -130], b: [X0 + 58, -44, -330], r: 20 };
 
var ASC = { pts: [[-112, 8, -300], [-110, 12, -240], [-104, 20, -190], [-90, 40, -172]], r: 15 };
var DESC = { pts: [[104, 18, -175], [108, 8, -220], [106, 2, -270], [98, 0, -305]], r: 14 };
var SIG = { pts: [[98, 0, -305], [78, -14, -318], [52, -36, -322], [X0 + 8, -50, -318]], r: 13 };
var RECT = { pts: [[X0, -54, -322], [X0, -58, -372], [X0, -60, -412]], r: 11 };
function _gm(T, x, y, z) {  
var p = T.pts, best = 1e9;
for (var i = 0; i < p.length - 1; i++) {
var a = p[i], b = p[i + 1], _c = b[0] - a[0], dy = b[1] - a[1], _h = b[2] - a[2];
var px = x - a[0], _g = y - a[1], _z = z - a[2], t = (px * _c + _g * dy + _z * _h) / (_c * _c + dy * dy + _h * _h);
t = t < 0 ? 0 : t > 1 ? 1 : t;
var _k = px - _c * t, _o = _g - dy * t, _y = _z - _h * t, d = Math.sqrt(_k * _k + _o * _o + _y * _y);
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
var _ii = [E([X0 - 20, 20, -340], frame([1, 0, 0.3], [0, 1, 0]), [22, 13, 13]), E([X0 + 24, 28, -352], frame([1, 0, -0.3], [0, 1, 0]), [20, 12, 12]), E([X0 + 2, 34, -376], frame([1, 0.2, 0], [0, 1, 0]), [18, 11, 11])];
var _hU = 2.5;
 
var BL = null, UT = null, _eg = null, PR = null, SV = null;
function _ev(c) {
var b = K.BLADDER[c.bladder] || K.BLADDER.full;
BL = E(b.c.slice(), frame([1, 0, 0], [0, 1, 0]), b.r.slice()); BL.w = b.w; BL.mL = b.mL;
if (c.sex === 'f') {
var ax = frame([0, 0.45, 0.89], [0, 1, 0]);  
 
var d = [0, -0.99, 0.15], rb = 1 / Math.sqrt((d[1] / BL.r[1]) * (d[1] / BL.r[1]) + (d[2] / BL.r[2]) * (d[2] / BL.r[2]));
var cy = BL.c[1] + d[1] * (rb + 16), _b8 = BL.c[2] + d[2] * (rb + 16);
UT = E([X0, cy, _b8], ax, [40, 25, 15]); _eg = E([X0, cy, _b8], ax, [26, 7, 2.5]);
PR = null; SV = null;
} else {
UT = null; _eg = null;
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
SPR: { sid: S.FF_SPR, parts: [{ kind: 'cap', e: _dA, dir: V.norm([0.75, 0.45, 0.45]), cosEdge: Math.cos(62 * V.DEG) }], t: 0 },
PEL: { sid: S.FF_PEL, parts: [{ kind: 'cap', e: null, which: 'bladder', dir: V.norm([0, -1, 0.35]), cosEdge: Math.cos(88 * V.DEG), tfFemale: 0.3 },
{ kind: 'cap', e: null, which: 'uterus', dir: V.norm([0, -0.9, -0.4]), cosEdge: Math.cos(75 * V.DEG) }], t: 0 },
LOOP: { sid: S.FF_LOOP, parts: [{ kind: 'blob' }], t: 0 }
};
var ORDER = ['PEL', 'MOR', 'RSUB', 'LSUB', 'SPR', 'LOOP'];
function _c6(part, e, t, x, y, z) {
if (!e || t <= 0) return false;
if (part.tfFemale != null && UT) t *= part.tfFemale;  
if (part.zMax != null && z > part.zMax) return false;
if (!near(e, x, y, z, t + 2)) return false;
var q = _F(e, x, y, z); if (q <= 1) return false;
var d = _9(e, x, y, z, q); if (d > t) return false;
var _bE = x - e.c[0], _fI = y - e.c[1], _bF = z - e.c[2], _h9 = Math.hypot(_bE, _fI, _bF) || 1;
var _gZ = (_bE * part.dir[0] + _fI * part.dir[1] + _bF * part.dir[2]) / _h9;
var w = smooth((_gZ - part.cosEdge) / (1 - part.cosEdge));
return d <= t * Math.sqrt(w);
}
function _iQ(part, t, x, y, z) {
if (t <= 0) return false;
var _r = ((x - part.cx) * (x - part.cx) + (y - part.cy) * (y - part.cy)) / (part.rho * part.rho);
if (_r >= 1) return false;
var f = B.floorZ(x, y) - B.P.diaHalf;  
var tl = t * Math.sqrt(smooth(1 - _r));
return z < f && z >= f - tl;
}
var _a5 = null;
function _gO(t, x, y, z) {
if (t <= 0) return false;
if (!_a5 || _a5.t !== t) { var s = t / 40, b = K.LOOP_BLOB; _a5 = E(b.c, frame([1, 0, 0], [0, 1, 0]), [b.r[0] * s, b.r[1] * s, b.r[2] * s]); _a5.t = t; }
if (!near(_a5, x, y, z)) return false;
if (BL && _F(BL, x, y, z) <= 1 + 6 / BL.br) return false;  
return _F(_a5, x, y, z) <= 1;
}
function coatHit(id, x, y, z) {
var c = COATS[id], t = c.t; if (t <= 0) return false;
for (var i = 0; i < c.parts.length; i++) {
var p = c.parts[i];
if (p.kind === 'cap') { var e = p.e || (p.which === 'bladder' ? BL : UT); if (_c6(p, e, t, x, y, z)) return true; }
else if (p.kind === 'sheet') { if (_iQ(p, t, x, y, z)) return true; }
else if (_gO(t, x, y, z)) return true;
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
var _hh = { MOR: 90, RSUB: 110, LSUB: 75, SPR: 45, PEL: 120, LOOP: 60 };  
function volumeOfT(id, t) {
var T = tableFor(id);
if (T && T.length > 1) {
if (t <= T[0][0]) return T[0][1];
for (var i = 1; i < T.length; i++) if (t <= T[i][0]) { var f = (t - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * f; }
var a = T[T.length - 2], b = T[T.length - 1]; return b[1] + (t - b[0]) / (b[0] - a[0]) * (b[1] - a[1]);
}
return _hh[id] * 0.5 * t / 10;  
}
function tOfVolume(id, mL) {
var _i = 0, hi = 80;
for (var k = 0; k < 40; k++) { var m = (_i + hi) / 2; if (volumeOfT(id, m) < mL) _i = m; else hi = m; }
return (_i + hi) / 2;
}
function targets(c) {
c = c || CASE;
var _bm = c.volume || 0, H = Math.min(_bm, K.HIDDEN[c.source] != null ? K.HIDDEN[c.source] : K.HIDDEN.diffuse), D = _bm - H;
var T = thresholds(c), pos = ORDER.filter(function (id) { return _bm > 0 && _bm >= T[id]; });
var out = { volume: _bm, hidden: H, drawn: D, thresholds: T, recesses: {}, positive: pos.slice(), overflow: 0 };
ORDER.forEach(function (id) { out.recesses[id] = { id: id, name: RECESS_NAMES[id], threshold: T[id], positive: pos.indexOf(id) >= 0, share: 0, t: 0, mL: 0 }; });
if (!pos.length || D <= 0) return out;
 
 
 
 
var fixed = {}, _hp = 0, left, flexW;
function _cf(id) { return K.WEIGHT[id] * (_bm - T[id]); }
while (_hp++ < 12) {
var _aQ = false; left = D; flexW = 0;
pos.forEach(function (id) { if (fixed[id] != null) left -= fixed[id]; else flexW += _cf(id); });
pos.forEach(function (id) {
if (fixed[id] != null) return;
var s = flexW > 0 ? Math.max(0, left) * _cf(id) / flexW : 0;
var _gs = volumeOfT(id, K.TMIN[id] || K.MIN_STRIPE), _gr = volumeOfT(id, K.TMAX[id]);
if (s < _gs) { fixed[id] = _gs; _aQ = true; }
else if (s > _gr) { fixed[id] = _gr; _aQ = true; }
});
if (!_aQ) break;
}
left = D; flexW = 0;
pos.forEach(function (id) { if (fixed[id] != null) left -= fixed[id]; else flexW += _cf(id); });
var _bg = 0;
pos.forEach(function (id) {
var r = out.recesses[id];
r.share = fixed[id] != null ? fixed[id] : (flexW > 0 ? Math.max(0, left) * _cf(id) / flexW : 0);
r.t = Math.min(K.TMAX[id], Math.max(K.TMIN[id] || K.MIN_STRIPE, tOfVolume(id, r.share)));
r.mL = volumeOfT(id, r.t);
_bg += r.mL;
});
 
 
var _al = D - _bg, _hq = 0;
while (_al > 0.5 && _hq++ < 4) {
var _cF = 0; pos.forEach(function (id) { _cF += Math.max(0, volumeOfT(id, K.TMAX[id]) - out.recesses[id].mL); });
if (_cF <= 0.5) break;
var take = Math.min(_al, _cF);
pos.forEach(function (id) {
var r = out.recesses[id], cap = volumeOfT(id, K.TMAX[id]), free = Math.max(0, cap - r.mL); if (free <= 0) return;
r.share = r.mL + take * free / _cF;
r.t = Math.min(K.TMAX[id], Math.max(K.TMIN[id] || K.MIN_STRIPE, tOfVolume(id, r.share)));
r.mL = volumeOfT(id, r.t);
});
_bg = 0; pos.forEach(function (id) { _bg += out.recesses[id].mL; }); _al = D - _bg;
}
out.overflow = Math.max(0, D - _bg);
return out;
}
function apply() {
var t = targets();
ORDER.forEach(function (id) { COATS[id].t = t.recesses[id].t; });
_ev(CASE);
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
 
function _cH(e, x, y, z, wall, _bC, _if, _iS, sOuter) {  
var q = _F(e, x, y, z); if (q > 1) return 0;
var d = -_9(e, x, y, z, q);
return d <= wall ? _if * 256 + sOuter : _bC * 256 + _iS;
}
function kidney(e, sin, fat, x, y, z, _iT, _iY, sC, _iN) {
if (!near(e, x, y, z, K.PFAT + 1)) return 0;
var q = _F(e, x, y, z);
if (q <= 1) {
if (_F(sin, x, y, z) <= 1) return MAT.KSINUS * 256 + _iY;
return (-_9(e, x, y, z, q) <= K.CAPSULE ? GBRIGHT * 256 + sC : MAT.KCORTEX * 256 + _iT);
}
if (_F(fat, x, y, z) <= 1) return MAT.PFAT * 256 + _iN;
return 0;
}
function _fw(e, x, y, z) {
if (!near(e, x, y, z)) return 0;
var q = _F(e, x, y, z); if (q > 1) return 0;
return -_9(e, x, y, z, q) <= _hU ? GBRIGHT * 256 + S.BOWEL_W : MAT.AIR * 256 + S.BOWEL;
}
function _cP(T, x, y, z, _iO, sW, wall) {
var d = _gm(T, x, y, z); if (d > T.r) return 0;
return d > T.r - (wall || 2.5) ? GBRIGHT * 256 + sW : MAT.AIR * 256 + _iO;
}
function _gn(T, x, y, z) {
var d = _gm({ pts: [T.a, T.b] }, x, y, z); return d <= T.r;
}
var _iq = 16;
function classify(x, y, z) {
if (z > -20 || y < -135 || x < -175 || x > 150) return 0;
if (!BL) _ev(CASE);
var g, i;
g = _eZ.classify(x, y, z); if (g) return g;  
 
if (z < -150) {
if (x < -70) { g = _cP(ASC, x, y, z, S.ASCCOL, S.ASCCOL_W); if (g) return g; }
if (x > 70) { g = _cP(DESC, x, y, z, S.DESCCOL, S.DESCCOL_W); if (g) return g; }
if (z < -280 && y < 40) { g = _cP(SIG, x, y, z, S.SIGMOID, S.SIGMOID_W); if (g) return g; g = _cP(RECT, x, y, z, S.RECTUM, S.RECTUM_W, 3); if (g) return g; }
if (y > 0) {
for (i = 0; i < LOOPS.length; i++) { g = _fw(LOOPS[i], x, y, z); if (g) return g; }
if (CASE.bladder !== 'full' && z < -320) { var n = CASE.bladder === 'empty' ? 3 : 1; for (i = 0; i < n; i++) { g = _fw(_ii[i], x, y, z); if (g) return g; } }
}
}
 
if (coatHit('RSUB', x, y, z)) return MAT.FLUID * 256 + S.FF_RSUB;
if (coatHit('LSUB', x, y, z)) return MAT.FLUID * 256 + S.FF_LSUB;
if (coatHit('SPR', x, y, z)) return MAT.FLUID * 256 + S.FF_SPR;
 
g = kidney(RKID, _iH, RFAT, x, y, z, S.RKID, S.RKID_S, S.RKID_C, S.RPFAT); if (g) return g;
g = kidney(LKID, _hV, _dA, x, y, z, S.LKID, S.LKID_S, S.LKID_C, S.LPFAT); if (g) return g;
if (near(SPL, x, y, z)) { var _fX = _F(SPL, x, y, z); if (_fX <= 1) return (-_9(SPL, x, y, z, _fX) <= 1 ? GBRIGHT * 256 + S.SPLEEN_C : MAT.SPLEEN * 256 + S.SPLEEN); }
 
if (z < -280) {
g = _cH(BL, x, y, z, BL.w, MAT.FLUID, GBRIGHT, S.BLADDER, S.BLADDER_W); if (g) return g;
if (COATS.PEL.t > 0 && _c6(COATS.PEL.parts[0], BL, COATS.PEL.t, x, y, z)) return MAT.FLUID * 256 + S.FF_PEL;
if (UT) {
if (near(UT, x, y, z)) { if (_F(_eg, x, y, z) <= 1) return GBRIGHT * 256 + S.UTERUS_S; if (_F(UT, x, y, z) <= 1) return MAT.UTERUS * 256 + S.UTERUS; }
if (COATS.PEL.t > 0 && _c6(COATS.PEL.parts[1], UT, COATS.PEL.t, x, y, z)) return MAT.FLUID * 256 + S.FF_PEL;
} else {
if (PR && near(PR, x, y, z) && _F(PR, x, y, z) <= 1) return MAT.PROST * 256 + S.PROST;
if (SV) for (i = 0; i < 2; i++) if (near(SV[i], x, y, z) && _F(SV[i], x, y, z) <= 1) return GDARK * 256 + S.SEMV;
}
}
 
if (coatHit('MOR', x, y, z)) return MAT.FLUID * 256 + S.FF_MOR;
if (coatHit('LOOP', x, y, z)) return MAT.FLUID * 256 + S.FF_LOOP;
if (z < -120 && y < -20) { if (_gn(_iu, x, y, z) || _gn(_it, x, y, z)) return MAT.MUSCLE * 256 + S.PSOAS; }
 
if (z < -280 && BL && _F(BL, x, y, z) > 1) {
var _ix = _F(BL, x, y, z), _g4 = _9(BL, x, y, z, _ix);
if (_g4 <= _iq && (y - BL.c[1]) < 0) return MAT.SOFT * 256 + S.POUCH;
}
return 0;
}
B.setAbdomen(classify);
B.setDomeTop(function (x, y) { if (Math.abs(x - SPL.c[0]) > SPL.br || Math.abs(y - SPL.c[1]) > SPL.br) return -1e9; var _ef = _i8(SPL, x, y); return _ef > -1e8 ? _ef + COATS.LSUB.t : _ef; });  
_eZ.setCase({ contents: 'empty', volume: 0, age: 40, weight: 70 });  
 
function along(e, dir, k) { return V.add(e.c, V.mul(V.norm(dir), k)); }
var L = {
RKID_C: RKID.c.slice(), RKID_UP: along(RKID, RKID.ax[0], 40), RKID_LO: along(RKID, RKID.ax[0], -40),
MOR: along(RFAT, [-0.3, 0.85, 0.4], 22 + 8),  
LTIP: [B.P.liverR2.c[0] - 10, B.P.liverR2.c[1] + 5, B.P.liverR2.c[2] - B.P.liverR2.r[2] + 12],
RDOME: [-118, -6, 0], RDIA_LAT: [-150, -10, 0],  
LKID_C: LKID.c.slice(), LKID_UP: along(LKID, LKID.ax[0], 40), LKID_LO: along(LKID, LKID.ax[0], -40),
SPL_C: SPL.c.slice(), SPL_UP: along(SPL, SPL.ax[0], 45), SPL_LO: along(SPL, SPL.ax[0], -45),
SPR: along(_dA, [0.6, 0.5, 0.6], 22 + 8), LDIA: [98, -50, 0],
BL_C: function () { return BL.c.slice(); }, BL_DOME: function () { return [BL.c[0], BL.c[1], BL.c[2] + BL.r[2]]; }, BL_BASE: function () { return [BL.c[0], BL.c[1], BL.c[2] - BL.r[2]]; },
BL_R: function () { return [BL.c[0] - BL.r[0], BL.c[1], BL.c[2]]; }, BL_L: function () { return [BL.c[0] + BL.r[0], BL.c[1], BL.c[2]]; },
POUCH: function () { return [BL.c[0], BL.c[1] - BL.r[1] - 8, BL.c[2]]; },
UT_C: function () { return UT ? UT.c.slice() : [X0, BL.c[1] - BL.r[1] - 10, BL.c[2] + 20]; },
RECT: [X0, -58, -372], PR_C: function () { return PR ? PR.c.slice() : [X0, -6, -412]; }
};
L.RDOME[2] = B.floorZ(L.RDOME[0], L.RDOME[1]); L.RDIA_LAT[2] = B.floorZ(L.RDIA_LAT[0], L.RDIA_LAT[1]); L.LDIA[2] = B.floorZ(L.LDIA[0], L.LDIA[1]);
 
function traceRecesses(log) {
var name = function (c) { return SIDS[c & 255] || '?'; };
function _s(title, _E, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 1) { var m = name(A.classify(_E[0] + d[0] * s, _E[1] + d[1] * s, _E[2] + d[2] * s)); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('  ' + title.padEnd(34) + out.join(' '));
}
var t = targets();
log('\nRECESSES  case ' + JSON.stringify(CASE) + '  hidden ' + t.hidden + ' mL, drawn ' + t.drawn.toFixed(0) + ' mL');
ORDER.forEach(function (id) { var r = t.recesses[id]; log('  ' + id.padEnd(5) + (r.positive ? 'positive' : 'negative').padEnd(9) + 'threshold ' + String(r.threshold).padStart(5) + '  share ' + r.share.toFixed(0).padStart(5) + ' mL  coat t ' + r.t.toFixed(1) + ' mm  (table: ' + (tableFor(id) ? 'yes' : 'estimate') + ')'); });
log('  material sequences (mm from the start point):');
_s("Morison's: R kidney centre → liver", RKID.c, [-0.3, 0.85, 0.4], 90);
_s('liver tip: liver tip landmark → down', L.LTIP, [-0.2, 0.15, -0.97], 60);
_s('R subphrenic: lateral liver → up', [-110, -8, -120], [0, 0, 1], 120);
_s('L subphrenic: spleen centre → up-lat', SPL.c, [0.35, -0.2, 0.9], 90);
_s('splenorenal: L kidney centre → spleen', LKID.c, [0.6, 0.5, 0.6], 90);
_s('pelvis: bladder centre → back', BL.c, [0, -1, 0.35], 90);
_s('pelvis: bladder centre → down/back', BL.c, [0, -0.6, -0.8], 90);
_s('loops: blob centre → up', K.LOOP_BLOB.c, [0, 0, 1], 80);
_s('suprapubic: skin → bladder', [X0, B.skinY(X0, -350), -350], [0, -1, 0], 160);
}
Z$.Abdomen = {
K: K, S: S, L: L, FF: FF, ORDER: ORDER, RECESS_NAMES: RECESS_NAMES, COATS: COATS,
getCase: getCase, setCase: setCase, targets: targets, thresholds: thresholds, setCoat: setCoat, coatT: coatT,
volumeOfT: volumeOfT, tOfVolume: tOfVolume, tableFor: tableFor, apply: apply,
classify: classify, coatHit: coatHit, traceRecesses: traceRecesses,
organs: function () { return { RKID: RKID, LKID: LKID, SPL: SPL, BL: BL, UT: UT, PR: PR, SV: SV, LOOPS: LOOPS, ASC: ASC, DESC: DESC, SIG: SIG, RECT: RECT }; },
isFluid: function (_V) { return !!FF[SIDS[_V]]; }
};
setCase();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$, A = Z$.Anatomy, MAT = A.MAT;
function geom(pose, D) {
var R = pose.R || 0, half = ((pose.fov || 90) / 2) * Math.PI / 180;
return { R: R, half: half, yTop: R * Math.cos(half), yBot: R + D, xMax: (R + D) * Math.sin(half), apex: pose.apex || pose.tip };
}
function _gP(pose, D, nb, step, g) {
var _b = g.apex, n = pose.n, L = pose.L, R = g.R, half = g.half;
var d = new Float64Array(nb), k = new Uint8Array(nb), b, t;
for (b = 0; b < nb; b++) {
var ang = -half + (b / (nb - 1)) * 2 * half, _aJ = Math.sin(ang), _au = Math.cos(ang);
d[b] = D + 1;
for (t = 1.5; t < D; t += step) {
var _w = R + t, _ei = _aJ * _w, _bn = _au * _w;
var m = A.blocking(_b[0] + n[0] * _bn + L[0] * _ei, _b[1] + n[1] * _bn + L[1] * _ei, _b[2] + n[2] * _bn + L[2] * _ei);
if (m) { d[b] = t; k[b] = m === MAT.AIR ? 1 : 2; break; }
}
}
return { d: d, k: k, nb: nb };
}
var _cJ = null;  
function rasterBegin(pose, _dd, px, _U) {
_U = _U || {};
var D = _dd, g = geom(pose, D), R = g.R, half = g.half;
var W = Math.ceil(2 * g.xMax / px) + 1, _L = Math.ceil((g.yBot - g.yTop) / px) + 1;
if (Z$.Body && Z$.Body.setSlab) Z$.Body.setSlab(pose.N, OPT.spineSlab);
var blk = _U.noBlock ? null : _gP(pose, D, _U.bins || 161, _U.step || 1, g);
if (_cJ == null) _cJ = MAT.SOFT * 256 + (A.SIDX.SKIN || 0);
var codes = new Uint16Array(W * _L), inS = new Uint8Array(W * _L);
var _dH = A.SIDS.length, cnt = new Float64Array(_dH), sx = new Float64Array(_dH), sy = new Float64Array(_dH);
var act = A.cull(g.apex, pose.N, px);
return { W: W, H: _L, px: px, D: D, R: R, half: half, yTop: g.yTop, codes: codes, inS: inS, cnt: cnt, sx: sx, sy: sy, pose: pose, blk: blk,
act: act, apex: g.apex, yBot: g.yBot, binIdx: _U.keepBins && blk ? new Uint16Array(W * _L) : null };
}
function rasterRows(r, _bD, _H) {
if (Z$.Body && Z$.Body.setSlab) Z$.Body.setSlab(r.pose.N, OPT.spineSlab);
var _bi = MAT.SHADOW * 256 + A.SIDX.SHADOW, _d9 = 2.5;
var W = r.W, px = r.px, R = r.R, half = r.half, blk = r.blk, codes = r.codes, inS = r.inS, cnt = r.cnt, sx = r.sx, sy = r.sy;
var pose = r.pose, _b = r.apex, n = pose.n, L = pose.L, act = r.act;
var halfW = W * px / 2, _d1 = r.yBot * r.yBot, _dY = R * R, _eb = Math.tan(half), i, j;
if (_H > r.H) _H = r.H;
for (j = _bD; j < _H; j++) {
var y = r.yTop + (j + 0.5) * px;
var _at = _b[0] + n[0] * y, by = _b[1] + n[1] * y, bz = _b[2] + n[2] * y;
for (i = 0; i < W; i++) {
var x = (i + 0.5) * px - halfW;
if (Math.abs(x) > y * _eb) continue;
var _r = x * x + y * y;
if (_r > _d1 || _r < _dY) continue;
var k = j * W + i;
inS[k] = 1;
var rho = Math.sqrt(_r), c;
if (blk) {
var _p = Math.round((Math.atan2(x, y) + half) / (2 * half) * (blk.nb - 1));
if (_p < 0) _p = 0; else if (_p >= blk.nb) _p = blk.nb - 1;
if (r.binIdx) r.binIdx[k] = _p;
if (rho - R > blk.d[_p] + _d9) { codes[k] = _bi; cnt[_bi & 255]++; continue; }  
}
c = A.classify(_at + L[0] * x, by + L[1] * x, bz + L[2] * x, act);
 
 
if (!c && R > 0 && rho - R < 14) c = _cJ;
codes[k] = c;
if (c) { var s = c & 255; cnt[s]++; sx[s] += x; sy[s] += y; }
}
}
}
function raster(pose, _dd, px, _U) {
var r = rasterBegin(pose, _dd, px, _U);
rasterRows(r, 0, r.H);
return r;
}
var _b1 = null;
function _gH() {
_b1 = new Float64Array(4098);
for (var i = 0; i <= 4097; i++) _b1[i] = Math.atan((i / 2048) - 1);
return _b1;
}
function rasterRefineRows(r, _r, _bD, _H) {
if (Z$.Body && Z$.Body.setSlab) Z$.Body.setSlab(r.pose.N, OPT.spineSlab);
var _bi = MAT.SHADOW * 256 + A.SIDX.SHADOW, _d9 = 2.5;
var W = r.W, px = r.px, R = r.R, half = r.half, blk = r.blk, codes = r.codes, inS = r.inS, cnt = r.cnt, _i4 = r.sx, _i5 = r.sy;
var pose = r.pose, _b = r.apex, n = pose.n, L = pose.L, act = r.act;
var halfW = W * px / 2, _d1 = r.yBot * r.yBot, _dY = R * R, _eb = Math.tan(half);
var _cR = _r.W, _hr = _r.H, _eB = _r.codes, _hG = _r.inS, _dV = _r.px, _hs = _cR * _dV / 2, _jj = _r.yTop;
var at = _b1 || _gH(), _dF = blk ? blk.nb - 1 : 0, _gG = _dF / (2 * half);
if (_H > r.H) _H = r.H;
for (var j = _bD; j < _H; j++) {
var y = r.yTop + (j + 0.5) * px;
var _at = _b[0] + n[0] * y, by = _b[1] + n[1] * y, bz = _b[2] + n[2] * y;
var _cp = Math.floor((y - _jj) / _dV);
for (var i = 0; i < W; i++) {
var x = (i + 0.5) * px - halfW;
if (Math.abs(x) > y * _eb) continue;
var _cD = x * x + y * y;
if (_cD > _d1 || _cD < _dY) continue;
var k = j * W + i;
inS[k] = 1;
var c;
if (blk) {
var _ee = ((x / y) + 1) * 2048;  
var _p = Math.round((at[_ee < 0 ? 0 : _ee > 4096 ? 4096 : Math.round(_ee)] + half) * _gG);
if (_p < 0) _p = 0; else if (_p > _dF) _p = _dF;
if (r.binIdx) r.binIdx[k] = _p;
var _as = R + blk.d[_p] + _d9;
if (_cD > _as * _as) { codes[k] = _bi; cnt[_bi & 255]++; continue; }
}
 
var _bc = Math.floor((x + _hs) / _dV), _aP = -1;
if (_bc > 0 && _bc < _cR - 1 && _cp > 0 && _cp < _hr - 1) {
_aP = _eB[_cp * _cR + _bc];
for (var _aa = -1; _aa <= 1 && _aP >= 0; _aa++) for (var _8 = -1; _8 <= 1; _8++) {
var _N = (_cp + _aa) * _cR + (_bc + _8);
if (!_hG[_N] || _eB[_N] !== _aP) { _aP = -1; break; }
}
}
if (_aP >= 0 && _aP !== _bi) c = _aP;
else {
c = A.classify(_at + L[0] * x, by + L[1] * x, bz + L[2] * x, act);
if (!c && R > 0 && Math.sqrt(_cD) - R < 14) c = _cJ;
}
codes[k] = c;
if (c) { var s = c & 255; cnt[s]++; _i4[s] += x; _i5[s] += y; }
}
}
}
var _eS = { LAFUN: 'LA', RAFUN: 'RA' };
var _bZ = { LTIP: 'LIVER', SDIA: 'DIAPHRAGM' };  
function foldName(sid) {
if (_eS[sid]) return _eS[sid];
if (sid.length > 2 && sid.charAt(sid.length - 2) === '_') { var t = sid.slice(-1); if (t === 'W' || t === 'S' || t === 'C') return sid.slice(0, -2); }
return sid;
}
function areas(r) {
var out = {}, a = r.px * r.px / 100;
for (var s = 1; s < A.SIDS.length; s++) {
if (!r.cnt[s]) continue;
var _O = A.SIDS[s], name = foldName(_O);
out[name] = (out[name] || 0) + r.cnt[s] * a;
if (_bZ[_O]) out[_bZ[_O]] = (out[_bZ[_O]] || 0) + r.cnt[s] * a;
}
return out;
}
var LABELLED = ['LV', 'RV', 'LA', 'RA', 'AOROOT', 'AOASC', 'ARCH', 'DAO', 'MPA', 'RPA', 'LPA', 'IVC', 'HEPV', 'CS', 'SPINE',
'LUPV', 'LLPV', 'RUPV', 'RLPV', 'LVOT', 'RVOT', 'MV', 'TV', 'AV', 'PV', 'PAPAL', 'PAPPM', 'IVS', 'LIVER',
'ANTRUM', 'GBODY', 'FUNDUS', 'PYLORUS', 'DUOD', 'PANC', 'SMA', 'CELIAC', 'SPLV', 'GB', 'COLON', 'RECTUS',
 
'LTIP', 'DIAPHRAGM', 'RKID', 'LKID', 'SPLEEN', 'BLADDER', 'UTERUS', 'PROST', 'SEMV', 'RECTUM', 'BOWEL', 'SIGMOID', 'ASCCOL', 'DESCCOL', 'PSOAS',
'FF_TIP', 'FF_MOR', 'FF_RSUB', 'FF_LSUB', 'FF_SPR', 'FF_PEL', 'FF_LOOP', 'PUBIS', 'ILIUM', 'SACRUM', 'LUNG'];
 
var _fs = { DIAPHRAGM: 0.6, SDIA: 0.3, LUNG: 3, RIB: 1, PSOAS: 1.5, FF_TIP: 0.15, FF_MOR: 0.15, FF_RSUB: 0.15, FF_LSUB: 0.15, FF_SPR: 0.15, FF_PEL: 0.15, FF_LOOP: 0.3 };
function _h3(sid) {  
var out = [];
for (var s = 1; s < A.SIDS.length; s++) { var _O = A.SIDS[s]; if (foldName(_O) === sid || (_bZ[_O] === sid && LABELLED.indexOf(_O) < 0)) out.push(s); }
return out;
}
function labels(r, _fA) {
var _m = [], a = r.px * r.px / 100, halfW = r.W * r.px / 2;
LABELLED.forEach(function (sid) {
var _aj = _h3(sid); if (!_aj.length) return;
var c = 0, _gh = 0, _gi = 0, _fh = {};
_aj.forEach(function (s) { c += r.cnt[s]; _gh += r.sx[s]; _gi += r.sy[s]; _fh[s] = 1; });
var min = (sid === 'MV' || sid === 'TV' || sid === 'AV' || sid === 'PV') ? 0.08 : (_fs[sid] != null ? Math.max(_fs[sid], _fA || 0) : (_fA || 0.5));
if (c * a < min) return;
var cx = _gh / c, cy = _gi / c;
 
var gi = Math.round((cx + halfW) / r.px - 0.5), _ci = Math.round((cy - r.yTop) / r.px - 0.5), best = null, _as = 1e9;
for (var _aG = 0; _aG < 60 && !best; _aG += 2) {
for (var _aa = -_aG; _aa <= _aG; _aa += 1) for (var _8 = -_aG; _8 <= _aG; _8 += 1) {
if (Math.max(Math.abs(_8), Math.abs(_aa)) !== _aG && _aG) continue;
var _cm = gi + _8, _cq = _ci + _aa; if (_cm < 0 || _cq < 0 || _cm >= r.W || _cq >= r.H) continue;
var code = r.codes[_cq * r.W + _cm] & 255;
if (_fh[code]) { var d = _8 * _8 + _aa * _aa; if (d < _as) { _as = d; best = [_cm, _cq]; } }
}
}
if (!best) return;
_m.push({ sid: sid, name: A.NAMES[sid] || sid, x: (best[0] + 0.5) * r.px - halfW, y: r.yTop + (best[1] + 0.5) * r.px, area: c * a });
});
return _m;
}
 
var BASE = [], TEX = [];
function _l(m, base, _ed) { if (m == null) return; BASE[m] = base; TEX[m] = _ed; }
_l(MAT.BG, 0.075, 0.5); _l(MAT.BLOOD, 0.012, 0.6); _l(MAT.MYO, 0.47, 0.28); _l(MAT.WALL, 0.58, 0.2);
_l(MAT.VALVE, 0.97, 0.05); _l(MAT.PERI, 0.85, 0.15); _l(MAT.PAP, 0.52, 0.25); _l(MAT.LIVER, 0.28, 0.3);
_l(MAT.AIR, 0.98, 0.08); _l(MAT.BONE, 0.95, 0.1); _l(MAT.SOFT, 0.42, 0.4); _l(MAT.DIAPH, 0.82, 0.18); _l(MAT.SHADOW, 0.02, 0.5);  
 
_l(MAT.FLUID, 0.012, 0.6);  
_l(MAT.FLUIDB, 0.012, 0.6);  
_l(MAT.SOLID, 0.62, 0.55);  
_l(MAT.PANC, 0.5, 0.3);  
_l(MAT.GBRIGHT, 0.86, 0.12);  
_l(MAT.GDARK, 0.2, 0.3);  
_l(MAT.FATR, 0.9, 0.1);  
_l(MAT.MUSCLE, 0.3, 0.45);  
_l(MAT.FAT, 0.42, 0.4);  
_l(MAT.RFAT, 0.5, 0.3);  
 
_l(MAT.KCORTEX, 0.25, 0.35);  
_l(MAT.KSINUS, 0.78, 0.2);  
_l(MAT.SPLEEN, 0.33, 0.22);  
_l(MAT.PFAT, 0.6, 0.25);  
_l(MAT.UTERUS, 0.36, 0.3);  
_l(MAT.PROST, 0.4, 0.3);  
var OPT = { spineSlab: 0, enhance: false, enhanceGain: 0.55, enhanceLen: 40 };  
function setOptions(_b) { for (var k in _b) if (_b[k] !== undefined) OPT[k] = _b[k]; }
function _ax(x, y, z) {
var h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
h = (h ^ (h >>> 13)) * 1274126177 | 0;
return ((h ^ (h >>> 16)) & 1023) / 511.5 - 1;
}
 
function _bl(x, y, z) {
var _ao = Math.floor(x), _ap = Math.floor(y), _aq = Math.floor(z), _0 = x - _ao, _ag = y - _ap, _aw = z - _aq;
_0 = _0 * _0 * (3 - 2 * _0); _ag = _ag * _ag * (3 - 2 * _ag); _aw = _aw * _aw * (3 - 2 * _aw);
var a = _ax(_ao, _ap, _aq), b = _ax(_ao + 1, _ap, _aq), c = _ax(_ao, _ap + 1, _aq), d = _ax(_ao + 1, _ap + 1, _aq);
var e = _ax(_ao, _ap, _aq + 1), f = _ax(_ao + 1, _ap, _aq + 1), g = _ax(_ao, _ap + 1, _aq + 1), h = _ax(_ao + 1, _ap + 1, _aq + 1);
var x1 = a + (b - a) * _0, x2 = c + (d - c) * _0, _gv = e + (f - e) * _0, _ji = g + (h - g) * _0;
var y1 = x1 + (x2 - x1) * _ag, y2 = _gv + (_ji - _gv) * _ag;
return y1 + (y2 - y1) * _aw;
}
 
function _hj(r) {
var W = r.W, _L = r.H, px = r.px, R = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0, halfW = W * px / 2;
var nb = Math.max(64, Math.round(W * 1.2)), nd = Math.ceil(r.D / px) + 1, f = new Float32Array(nb * nd);
for (var b = 0; b < nb; b++) {
var ang = -half + (b / (nb - 1)) * 2 * half, _aJ = Math.sin(ang), _au = Math.cos(ang), _ej = 0;
for (var d = 0; d < nd; d++) {
var _w = R + d * px, i = Math.floor((_aJ * _w + halfW) / px), j = Math.floor((_au * _w - yTop) / px);
if (i >= 0 && j >= 0 && i < W && j < _L) { var m = r.codes[j * W + i] >> 8; if (m === MAT.FLUID || m === MAT.FLUIDB) _ej += px; }
f[b * nd + d] = _ej;
}
}
return { f: f, nb: nb, nd: nd };
}
var _cA = null;
function _ir() {  
_cA = new Float64Array(4098);
for (var i = 0; i <= 4097; i++) _cA[i] = Math.pow(i / 2730.6667, 0.85) * 255;
return _cA;
}
function shadeRows(r, img, _bD, _H, _ch, _U) {
var W = r.W, p = r.pose, _b = p.apex || p.tip, n = p.n, L = p.L;
var R = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0;
var halfW = W * r.px / 2, g = _ch == null ? 1 : _ch;
var _av = OPT.enhance ? (r._fp || (r._fp = _hj(r))) : null;
var grid = _U && _U.noiseGrid >= 2 ? Math.round(_U.noiseGrid) : 0;
var _cC = grid ? (_cA || _ir()) : null, binIdx = grid ? r.binIdx : null;
var _dl = 0, _aX = null, _aY = null;
if (grid) _dl = Math.floor(W / grid) + 2;
function _fH(j) {  
var out = new Float64Array(_dl), y = yTop + (j + 0.5) * r.px;
for (var gi = 0; gi < _dl; gi++) {
var x = (gi * grid + 0.5) * r.px - halfW;
var _a2 = _b[0] + n[0] * y + L[0] * x, _aL = _b[1] + n[1] * y + L[1] * x, _a3 = _b[2] + n[2] * y + L[2] * x;
out[gi] = _bl(_a2 / 1.4, _aL / 1.4, _a3 / 1.4) * 0.7 + _bl(_a2 / 3.7 + 17, _aL / 3.7, _a3 / 3.7) * 0.5;
}
return out;
}
if (_H > r.H) _H = r.H;
for (var j = _bD; j < _H; j++) {
var y = yTop + (j + 0.5) * r.px;
var _ag = 0;
if (grid) {  
var _be = Math.floor(j / grid) * grid;
if (!_aX || _aX.j !== _be) { _aX = _fH(_be); _aX.j = _be; _aY = null; }
if (!_aY) { _aY = _fH(_be + grid); _aY.j = _be + grid; }
_ag = (j - _be) / grid;
}
for (var i = 0; i < W; i++) {
var k = j * W + i, q = k * 4;
if (!r.inS[k]) { img[q + 3] = 0; continue; }
var x = (i + 0.5) * r.px - halfW, c = r.codes[k], m = c >> 8;
var rho = Math.sqrt(x * x + y * y), depth = rho - R, _em = 1.05 - 0.4 * (depth / r.D);
if (_av) {
var fb = Math.round((Math.atan2(x, y) + half) / (2 * half) * (_av.nb - 1)), _bw = Math.floor(depth / r.px);
if (fb < 0) fb = 0; else if (fb >= _av.nb) fb = _av.nb - 1;
if (_bw < 0) _bw = 0; else if (_bw >= _av.nd) _bw = _av.nd - 1;
var _eQ = _av.f[fb * _av.nd + _bw];
if (_eQ > 0 && m !== MAT.FLUID && m !== MAT.FLUIDB && m !== MAT.SHADOW) _em *= 1 + OPT.enhanceGain * Math.min(1, _eQ / OPT.enhanceLen);
}
var _a2 = _b[0] + n[0] * y + L[0] * x, _aL = _b[1] + n[1] * y + L[1] * x, _a3 = _b[2] + n[2] * y + L[2] * x;
var _am;
if (grid) {
var _eW = i / grid, _aU = Math.floor(_eW), _0 = _eW - _aU;
var _fG = _aX[_aU] + (_aX[_aU + 1] - _aX[_aU]) * _0;
var _h7 = _aY[_aU] + (_aY[_aU + 1] - _aY[_aU]) * _0;
_am = _fG + (_h7 - _fG) * _ag;
} else _am = _bl(_a2 / 1.4, _aL / 1.4, _a3 / 1.4) * 0.7 + _bl(_a2 / 3.7 + 17, _aL / 3.7, _a3 / 3.7) * 0.5;
var v = (BASE[m] || 0) * (1 + (TEX[m] || 0) * _am);
if (m === MAT.BLOOD || m === MAT.FLUID) v = 0.012 + 0.012 * _am;
else if (m === MAT.FLUIDB) { v = 0.012 + 0.012 * _am; var _5 = _bl(_a2 / 1.1 + 31, _aL / 1.1, _a3 / 1.1); if (_5 > 0.62) v = 0.55 + (_5 - 0.62) * 2; }
else if (m === MAT.SOLID) { var _aR = _bl(_a2 / 2.6 + 7, _aL / 2.6, _a3 / 2.6); v = 0.5 + 0.28 * _aR + 0.12 * _am; }
else if (m === MAT.MUSCLE) { v = 0.28 + 0.1 * _am + 0.08 * Math.sin((_aL) * 1.3 + _am * 2); }
if (m === MAT.SHADOW && r.blk) {  
var _ad;
if (binIdx) _ad = binIdx[k];
else {
_ad = Math.round((Math.atan2(x, y) + half) / (2 * half) * (r.blk.nb - 1));
if (_ad < 0) _ad = 0; else if (_ad >= r.blk.nb) _ad = r.blk.nb - 1;
}
if (r.blk.k[_ad] === 1) {  
var _w = depth / r.blk.d[_ad], _aD = Math.round(_w);
if (_aD >= 2 && Math.abs(_w - _aD) * r.blk.d[_ad] < 1.3) v = 0.34 / _aD;
else v += 0.05 * Math.max(0, _am);  
}
}
if (depth < 2.5) v = Math.max(v, 0.5 - depth * 0.1);  
var edge = Math.abs(Math.atan2(x, y)) / half; if (edge > 0.92) v *= 1 - (edge - 0.92) * 5;
v = Math.max(0, v * _em * g);
var _bz;
if (_cC) { var _aK = v * 2730.6667; if (_aK > 4096) _aK = 4096; var v0 = _aK | 0; _bz = _cC[v0] + (_cC[v0 + 1] - _cC[v0]) * (_aK - v0); }
else _bz = Math.pow(v, 0.85) * 255;
img[q] = _bz; img[q + 1] = _bz * 0.985; img[q + 2] = _bz * 0.95; img[q + 3] = 255;
}
}
return img;
}
function shade(r, _ch) { return shadeRows(r, new Uint8ClampedArray(r.W * r.H * 4), 0, r.H, _ch); }
function outline(r, _h6) {
var pts = [], R = r.R || 0, half = r.half || Math.PI / 4, D = r.D, k, ang, n = _h6 || 24;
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
(function (_e) {
'use strict';
var Z$ = _e.Z$, V = Z$.V, B = Z$.Body, DEG = V.DEG;
var _da = 'abdominal';
function setConvention(c) { _da = c === 'cardiac' ? 'cardiac' : 'abdominal'; }
function convention() { return _da; }
var _aW = 'supine';
function setPosition(p) { _aW = p || 'supine'; B.setPosition(_aW); }
function positionFor() { return _aW; }
function position() { return _aW; }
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
B.setPosition(_aW);
var S = B.surface(st.u, st.v, W); if (!S) return null;
var _aC = S.n, base = S.p;
if (W.press && st.press) {
base = V.add(S.p, V.mul(_aC, st.press));  
var _cO = W.pressTilt ? (W.tiltV ? Math.max(0, Math.min(1, (st.v - W.tiltV[0]) / (W.tiltV[1] - W.tiltV[0]))) : 1) : 0;
if (_cO > 0) {
var ax = V.norm(V.cross(_aC, [0, 0, 1]));
_aC = V.norm(V.rot(_aC, ax, _cO * (st.press / W.press[1]) * W.pressTilt * DEG));
}
}
var i = V.perp(W.i0 || [0, 0, 1], _aC);  
i = V.rot(i, _aC, st.rot * DEG);  
var e = V.cross(_aC, i);  
var n = V.rot(_aC, i, st.fan * DEG);  
e = V.rot(e, i, st.fan * DEG);
n = V.rot(n, e, st.rock * DEG);  
i = V.rot(i, e, st.rock * DEG);
var L = _da === 'cardiac' ? i : V.mul(i, -1);
var N = V.norm(V.cross(L, n)), Nc = V.norm(V.cross(i, n));
n = V.norm(n);
var tip = V.add(base, V.mul(n, 2)), _dU = W.probe || PROBE;
return { tip: tip, apex: V.sub(tip, V.mul(n, _dU.R)), R: _dU.R, fov: _dU.fov, n: n, L: V.norm(L), N: N, Nc: Nc, i: V.norm(i), t: V.norm(e),
state: st, win: w, surf: S.p, pos: _aW };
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
setPosition: setPosition, positionFor: positionFor, position: position, positionOverride: function () { return _aW; }
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$, PROBE = { R: 60, fov: 65 };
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
(function (_e) {
'use strict';
var Z$ = _e.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, _G = Z$.Abdomen, Echo = Z$.Echo, MAT = A.MAT, SIDS = A.SIDS, SIDX = A.SIDX;
function sid(s) { if (!(s in SIDX)) { SIDX[s] = SIDS.length; SIDS.push(s); } return SIDX[s]; }
var DEG = V.DEG, X0 = B.P.X0, _Y = _G.S, GBRIGHT = MAT.GBRIGHT;
 
MAT.KPYR = 40; MAT.KCORTB = 41; MAT.CLOT = 42; MAT.MASS = 43;
function _l(m, base, _ed) { Echo.BASE[m] = base; Echo.TEX[m] = _ed; }
_l(MAT.KPYR, 0.10, 0.35);  
_l(MAT.KCORTB, 0.40, 0.35);  
_l(MAT.CLOT, 0.36, 0.55);  
_l(MAT.MASS, 0.20, 0.45);  
 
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
PFAT: _G.K.PFAT, CAPSULE: _G.K.CAPSULE,  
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
 
function _7(x, a, b) { return x < a ? a : x > b ? b : x; }
function _aF(l, c, r) { var a = (l[0] - c[0]) / r[0], b = (l[1] - c[1]) / r[1], d = (l[2] - c[2]) / r[2]; return Math.sqrt(a * a + b * b + d * d); }
function _af(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
 
function _bQ(l, a, b) {
var _c = b[0] - a[0], dy = b[1] - a[1], _h = b[2] - a[2], L2 = _c * _c + dy * dy + _h * _h || 1e-9;
var t = ((l[0] - a[0]) * _c + (l[1] - a[1]) * dy + (l[2] - a[2]) * _h) / L2; t = _7(t, 0, 1);
return Math.hypot(l[0] - a[0] - _c * t, l[1] - a[1] - dy * t, l[2] - a[2] - _h * t);
}
 
function _f0(l, d, c, r) {
var _i = 0, hi = 200;
for (var k = 0; k < 30; k++) { var m = (_i + hi) / 2; if (_aF([l[0] + d[0] * m, l[1] + d[1] * m, l[2] + d[2] * m], c, r) <= 1) _i = m; else hi = m; }
return (_i + hi) / 2;
}
 
var _cx = _G.organs();
function _eu(side, _1) {
var base = side === 'right' ? _cx.RKID : _cx.LKID;
var eL = base.ax[0], _dD = side === 'right' ? K.FRAME.medial : [-K.FRAME.medial[0], K.FRAME.medial[1], K.FRAME.medial[2]];
var eM = V.perp(_dD, eL), eA = side === 'right' ? V.norm(V.cross(eL, eM)) : V.norm(V.cross(eM, eL));  
var s = _1.length / K.LENGTH.normal, r = [K.OUTER[0] * s, K.OUTER[1] * s, K.OUTER[2] * s];
var _a = { side: side, c: base.c.slice(), eL: eL, eM: eM, eA: eA, r: r, rFat: [r[0] + K.PFAT, r[1] + K.PFAT, r[2] + K.PFAT],
pad: Math.max(r[0], r[1], r[2]) + K.PFAT + 16, cortex: _1.cortex, cortexMat: _1.echo === 'increased' ? MAT.KCORTB : MAT.KCORTEX,
grade: _1.hydro, extra: _1.extra, pre: side === 'right' ? 'RK_' : 'LK_' };
_a.sinus = { c: [0, K.SINUS.shift * s, 0], r: [r[0] * K.SINUS.f[0], r[1] * K.SINUS.f[1], r[2] * K.SINUS.f[2]] };
_a.hil = { dir: [0, Math.cos(K.HILUM.ang * DEG), Math.sin(K.HILUM.ang * DEG)], r: K.HILUM.r * s };
_a.hil.exit = _f0(_a.sinus.c, _a.hil.dir, [0, 0, 0], r);  
_a.hil.reach = _a.hil.exit + K.HILUM.reach;
 
var keep = K.CAPSULE + _1.cortex, _bC = [r[0] - keep, r[1] - keep, r[2] - keep];
var prominent = _1.extra === 'prominent';
_a.pyr = [];
K.PYR.at.forEach(function (pa) {
var p = pa[0], _fV = pa[1] * DEG, w = Math.sqrt(Math.max(0, 1 - p * p));
var _b4 = [_bC[0] * p, -_bC[1] * w * Math.cos(_fV), _bC[2] * w * Math.sin(_fV)];  
var dir = V.norm(V.sub(_a.sinus.c, _b4)), _i7 = _f0(_a.sinus.c, V.mul(dir, -1), _a.sinus.c, _a.sinus.r);
var apex = V.sub(_a.sinus.c, V.mul(dir, _i7)), h = _af(_b4, apex) * (prominent ? K.PYR.prominentGrow : 1);
if (h < K.PYR.minH) return;
var rb = _7(K.PYR.rbFrac * h, K.PYR.rbMin, K.PYR.rbMax);
if (prominent) _b4 = V.sub(apex, V.mul(dir, h));
_a.pyr.push({ p: p, ang: pa[1], base: _b4, apex: apex, dir: dir, out: V.mul(dir, -1), h: h, rb: rb });
});
 
var g = K.GRADE[_1.hydro] || K.GRADE.none, tree = [], ap = g.ap;
_a.g = g; _a.tree = tree;
var hubU = [_a.sinus.r[0] * K.PELVIS.hub, _a.sinus.c[1], 0], hubL = [-_a.sinus.r[0] * K.PELVIS.hub, _a.sinus.c[1], 0], _dm = [0, _a.sinus.c[1] - 0.55 * _a.sinus.r[1], 0];
var _dN = [0, _a.sinus.c[1] + K.PELVIS.shift, 0];
_a.hubs = { U: hubU, L: hubL, M: _dm }; _a.pelvisC = _dN;
if (ap > 0) {
tree.push({ t: 'E', c: _dN, r: [K.PELVIS.f[0] * ap / 2, K.PELVIS.f[1] * ap / 2, K.PELVIS.f[2] * ap / 2] });
[hubU, hubL, _dm].forEach(function (hb) { tree.push({ t: 'T', a: _dN, b: hb, r: g.major }); tree.push({ t: 'S', c: hb, r: g.major * 1.2 }); });
if (g.minor > 0) _a.pyr.forEach(function (_g) {
var hb = _g.p > 0.15 ? hubU : _g.p < -0.15 ? hubL : _dm;
var off = g.cupFrac ? Math.max(g.cupOff, g.cupFrac * _g.h) : g.cupOff, _iA = g.cupFrac ? Math.max(g.minor, g.cupFrac * _g.h) : g.minor;
var _eE = V.add(_g.apex, V.mul(_g.out, off));
tree.push({ t: 'T', a: hb, b: _eE, r: g.minor * 0.75 }); tree.push({ t: 'S', c: _eE, r: _iA });
});
}
var _dy = K.CAPSULE + (g.cortexMin != null ? Math.min(g.cortexMin, _1.cortex) : _1.cortex);
_a.cap = [r[0] - _dy, r[1] - _dy, r[2] - _dy];
 
var X = K.EXTRA, _k = _1.extra;
function _gg(p, _cW, _w) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = _cW * DEG; return [_w[0] * p, -_w[1] * w * Math.cos(a), _w[2] * w * Math.sin(a)]; }
function _fN(pt) { return V.norm([pt[0] / (r[0] * r[0]), pt[1] / (r[1] * r[1]), pt[2] / (r[2] * r[2])]); }
if (_k === 'cyst' || _k === 'complex') {
var _aR = X[_k], at = _aR.at[side], _bU = _gg(at[0], at[1], r), n = _fN(_bU);
_a.cyst = { c: V.add(_bU, V.mul(n, _aR.out - _aR.r)), r: _aR.r, wall: _aR.wall, septum: _k === 'complex' ? V.norm([0.4, 0.8, 0.45]) : null };
} else if (_k === 'parapelvic') {
var _dT = X.parapelvic; _a.cyst = { c: V.add(_a.sinus.c, _dT.c), r: _dT.r, wall: _dT.wall, septum: null };
} else if (_k === 'mass') {
var ms = X.mass, _fy = ms.at[side], _fE = _gg(_fy[0], _fy[1], r), _h4 = _fN(_fE), _J = V.add(_fE, V.mul(_h4, ms.out - ms.r[0]));
_a.mass = [{ c: _J, r: ms.r[0] }, { c: V.add(_J, [7, -4, 3]), r: ms.r[1] }, { c: V.add(_J, [-6, -2, -5]), r: ms.r[2] }];
} else if (_k === 'erp') {
var _bt = X.erp, _dh = V.add(V.add(_a.sinus.c, V.mul(_a.hil.dir, _a.hil.exit + _bt.out)), [0, 0, _bt.ant[side] * s]);
_a.erp = { c: _dh, r: [_bt.ap / 2 * 1.3, _bt.ap / 2 * 1.15, _bt.ap / 2 * 1.1] };
} else if (_k === 'stone') {
var _i = null; _a.pyr.forEach(function (_g) { if (!_i || _g.p < _i.p) _i = _g; });
_a.stone = { c: V.add(_i.apex, V.mul(_i.dir, 2.5)), r: X.stone.r };
}
 
var _cQ = _k === 'vessels' ? K.VEIN.dilated : K.VEIN.r, _K = _a.hil.dir, _gt = [0, -_K[2] * K.VEIN.ant, _K[1] * K.VEIN.ant];  
_a.vein = [{ a: V.add(V.add(_a.sinus.c, V.mul(_K, K.VEIN.in)), _gt), b: V.add(V.add(_a.sinus.c, V.mul(_K, _a.hil.exit + K.VEIN.len)), _gt), r: _cQ }];
if (_k === 'vessels') _a.vein.push({ a: V.add(V.add(_a.sinus.c, V.mul(_K, K.VEIN.in + 4)), [0, 0, -2.2 * _cQ]), b: V.add(V.add(_a.sinus.c, V.mul(_K, _a.hil.exit + K.VEIN.len)), [0, 0, -2.2 * _cQ]), r: _cQ * 0.7 });  
_a.pyrDark = prominent ? K.PYR.prominentDark : null;
_a.sids = { K: side === 'right' ? _Y.RKID : _Y.LKID, C: side === 'right' ? _Y.RKID_C : _Y.LKID_C, SN: side === 'right' ? _Y.RKID_S : _Y.LKID_S, F: side === 'right' ? _Y.RPFAT : _Y.LPFAT,
UP: S[_a.pre + 'UP'], LO: S[_a.pre + 'LO'], HIL: S[_a.pre + 'HIL'], PYR: S[_a.pre + 'PYR'], CAV: S[_a.pre + 'CAV'], ERP: S[_a.pre + 'ERP'],
CYST: S[_a.pre + 'CYST'], CYSTW: S[_a.pre + 'CYST_W'], MASS: S[_a.pre + 'MASS'], STONE: S[_a.pre + 'STONE'], VEIN: S[_a.pre + 'VEIN'] };
return _a;
}
function local(_a, x, y, z) { var _c = x - _a.c[0], dy = y - _a.c[1], _h = z - _a.c[2]; return [_c * _a.eL[0] + dy * _a.eL[1] + _h * _a.eL[2], _c * _a.eM[0] + dy * _a.eM[1] + _h * _a.eM[2], _c * _a.eA[0] + dy * _a.eA[1] + _h * _a.eA[2]]; }
function world(_a, l) { return [_a.c[0] + l[0] * _a.eL[0] + l[1] * _a.eM[0] + l[2] * _a.eA[0], _a.c[1] + l[0] * _a.eL[1] + l[1] * _a.eM[1] + l[2] * _a.eA[1], _a.c[2] + l[0] * _a.eL[2] + l[1] * _a.eM[2] + l[2] * _a.eA[2]]; }
function _gk(tree, l) {
for (var i = 0; i < tree.length; i++) {
var e = tree[i];
if (e.t === 'S') { if (_af(l, e.c) <= e.r) return true; }
else if (e.t === 'T') { if (_bQ(l, e.a, e.b) <= e.r) return true; }
else if (_aF(l, e.c, e.r) <= 1) return true;
}
return false;
}
function _hD(_a, l) {  
var d = V.sub(l, _a.sinus.c), t = V.dot(d, _a.hil.dir);
if (t < 0 || t > _a.hil.reach) return false;
return Math.hypot(d[0] - _a.hil.dir[0] * t, d[1] - _a.hil.dir[1] * t, d[2] - _a.hil.dir[2] * t) <= _a.hil.r;
}
function _iw(_a, l) {
for (var i = 0; i < _a.pyr.length; i++) {
var _g = _a.pyr[i], t = (l[0] - _g.apex[0]) * _g.out[0] + (l[1] - _g.apex[1]) * _g.out[1] + (l[2] - _g.apex[2]) * _g.out[2];
if (t < 0 || t > _g.h) continue;
var _k = l[0] - _g.apex[0] - _g.out[0] * t, _o = l[1] - _g.apex[1] - _g.out[1] * t, _y = l[2] - _g.apex[2] - _g.out[2] * t;
if (_k * _k + _o * _o + _y * _y <= (_g.rb * t / _g.h) * (_g.rb * t / _g.h)) return true;
}
return false;
}
 
function _fm(_a, x, y, z) {
var _c = x - _a.c[0], dy = y - _a.c[1], _h = z - _a.c[2];
if (_c * _c + dy * dy + _h * _h > _a.pad * _a.pad) return 0;
var l = local(_a, x, y, z), _x = _a.sids, d, q;
 
if (_a.cyst) { d = _af(l, _a.cyst.c); if (d <= _a.cyst.r) { if (d > _a.cyst.r - _a.cyst.wall) return GBRIGHT * 256 + _x.CYSTW; if (_a.cyst.septum && Math.abs(V.dot(V.sub(l, _a.cyst.c), _a.cyst.septum)) <= 0.6) return GBRIGHT * 256 + _x.CYSTW; return MAT.FLUID * 256 + _x.CYST; } }
if (_a.mass) for (var i = 0; i < _a.mass.length; i++) if (_af(l, _a.mass[i].c) <= _a.mass[i].r) return MAT.MASS * 256 + _x.MASS;
if (_a.erp && _aF(l, _a.erp.c, _a.erp.r) <= 1) return MAT.FLUID * 256 + _x.ERP;
q = _aF(l, [0, 0, 0], _a.r);
var _co = _hD(_a, l), v;
if (q > 1) {
if (_a.tree.length && _co && _gk(_a.tree, l)) return MAT.FLUID * 256 + _x.CAV;  
for (v = 0; v < _a.vein.length; v++) if (_bQ(l, _a.vein[v].a, _a.vein[v].b) <= _a.vein[v].r) return MAT.BLOOD * 256 + _x.VEIN;
if (_aF(l, [0, 0, 0], _a.rFat) <= 1) return MAT.PFAT * 256 + _x.F;
return 0;
}
var rho = Math.hypot(l[0], l[1], l[2]), depth = rho * (1 / q - 1);  
if (depth <= K.CAPSULE && !_co) return GBRIGHT * 256 + _x.C;  
if (_a.stone && _af(l, _a.stone.c) <= _a.stone.r) return MAT.BONE * 256 + _x.STONE;
if (_a.tree.length && (_co || _aF(l, [0, 0, 0], _a.cap) <= 1) && _gk(_a.tree, l)) return MAT.FLUID * 256 + _x.CAV;  
for (v = 0; v < _a.vein.length; v++) if (_bQ(l, _a.vein[v].a, _a.vein[v].b) <= _a.vein[v].r) return MAT.BLOOD * 256 + _x.VEIN;
if (_aF(l, _a.sinus.c, _a.sinus.r) <= 1) return MAT.KSINUS * 256 + _x.SN;
if (_co) return MAT.KSINUS * 256 + _x.HIL;
if (_iw(_a, l)) return MAT.KPYR * 256 + _x.PYR;
var pole = l[0] > _a.r[0] - 15 ? _x.UP : l[0] < 15 - _a.r[0] ? _x.LO : _x.K;
return _a.cortexMat * 256 + pole;
}
 
function _fe(e, x, y, z) {
var _c = x - e.c[0], dy = y - e.c[1], _h = z - e.c[2], a = e.ax, _dO = K.PFAT + 0.5;
var _2 = (_c * a[0][0] + dy * a[0][1] + _h * a[0][2]) / (e.r[0] + _dO), _3 = (_c * a[1][0] + dy * a[1][1] + _h * a[1][2]) / (e.r[1] + _dO), _M = (_c * a[2][0] + dy * a[2][1] + _h * a[2][2]) / (e.r[2] + _dO);
return _2 * _2 + _3 * _3 + _M * _M <= 1;
}
 
var _j = null;  
function shapeQ(b, x, y, z) {  
var u = Math.abs(x - b.c[0]) / b.ax[0], w = (z - b.c[2]) / b.ax[2], by = b.ax[1];
if (b.taper && w > 0) by *= 1 - b.taper * w;  
var v = Math.abs(y - b.c[1]) / by, _gI = Math.abs(w), n = b.n;
return Math.pow(Math.pow(u, n) + Math.pow(v, n) + Math.pow(_gI, n), 1 / n);
}
function shapeVolumeFactor(n) {  
function _fu(x) { var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); var s = 1.000000000190015; for (var j = 0; j < 6; j++) s += c[j] / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
return Math.exp(3 * _fu(1 + 1 / n) - _fu(1 + 3 / n));
}
function bladderScale(shape, mL) {  
var T = Z$.BLADDER && Z$.BLADDER.tables && Z$.BLADDER.tables[shape];
if (T && T.length > 1) {
if (mL <= T[0][1]) return T[0][0];
for (var i = 1; i < T.length; i++) if (mL <= T[i][1]) { var f = (mL - T[i - 1][1]) / (T[i][1] - T[i - 1][1]); return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * f; }
var a = T[T.length - 2], b = T[T.length - 1]; return b[0] + (mL - b[1]) / (b[1] - a[1]) * (b[0] - a[0]);
}
var _B = K.BLADDER.shapes[shape], base = K.BLADDER.base, f = shapeVolumeFactor(_B.n) * (_B.taper ? 1 - 0.2 * _B.taper : 1);
return Math.cbrt(mL * 1000 / (f * 8 * base[0] * base[1] * base[2]));
}
function buildBladder(_6, sex) {
var _d7 = K.BLADDER.shapes[_6.shape] ? _6.shape : 'ellipsoid', _B = K.BLADDER.shapes[_d7];
var mL = typeof _6.volume === 'number' ? _6.volume : (K.BLADDER.presets[_6.volume] != null ? K.BLADDER.presets[_6.volume] : K.BLADDER.presets.full);
var k = bladderScale(_d7, mL), base = K.BLADDER.base;
var ax = [base[0] * k, base[1] * k, base[2] * k];
var wall = _6.wall === 'thick' ? K.BLADDER.wall.thick : (mL <= 25 ? K.BLADDER.wall.empty : K.BLADDER.wall.normal);
var b = { c: [X0, K.BLADDER.front - ax[1], K.BLADDER.floor + ax[2]], ax: ax, n: _B.n, taper: _B.taper || 0, wall: wall, mL: mL, k: k, shape: _d7, f: _B.f, foley: _6.foley === 'balloon', contents: _6.contents };
b.br = Math.max(ax[0], ax[1], ax[2]) + wall + 2;
if (b.foley) {
var R = K.FOLEY.R;
b.balloon = { c: [X0, b.c[1] - 0.1 * ax[1], K.BLADDER.floor + R + 1], r: R };
b.shaft = { a: b.balloon.c, b: [X0, b.c[1] - 0.1 * ax[1] - 4, B.P.zPubis - 2], r: K.FOLEY.shaft };
b.br = Math.max(b.br, _af(b.balloon.c, b.c) + R + wall + 2);
}
if (_6.contents === 'clot') {
var _a6 = K.CLOT.r, _J = [X0 + 4, b.c[1] - 0.5 * ax[1], b.c[2] - 0.25 * ax[2]];
b.clot = [{ c: _J, r: _a6[0] }, { c: V.add(_J, [8, 2, 5]), r: _a6[1] }, { c: V.add(_J, [-7, 3, -4]), r: _a6[2] }];
}
b.neckZ = b.c[2] - ax[2] + 10;
return b;
}
function _gM(b, x, y, z) {
var _c = x - b.c[0], dy = y - b.c[1], _h = z - b.c[2];
if (_c * _c + dy * dy + _h * _h > b.br * b.br) return 0;
var q = shapeQ(b, x, y, z), rho = Math.hypot(_c, dy, _h) || 1e-6, _g7 = rho * (1 - 1 / q);  
var _hF = q <= 1, _ca = b.balloon ? _af([x, y, z], b.balloon.c) - b.balloon.r : 1e9;
if (b.shaft && _bQ([x, y, z], b.shaft.a, b.shaft.b) <= b.shaft.r && _ca > 0) {
return (_bQ([x, y, z], b.shaft.a, b.shaft.b) <= K.FOLEY.lumen ? MAT.FLUID : GBRIGHT) * 256 + S.CATH;
}
if (_ca <= 0) return (_ca > -K.FOLEY.wall ? GBRIGHT * 256 + S.FOLEY_W : MAT.FLUID * 256 + S.FOLEY);
if (_hF) {
if (b.clot) for (var i = 0; i < b.clot.length; i++) if (_af([x, y, z], b.clot[i].c) <= b.clot[i].r) return MAT.CLOT * 256 + S.CLOT;
return MAT.FLUID * 256 + (z < b.neckZ && Math.abs(_c) < 14 ? S.BL_NECK : _Y.BLADDER);
}
if (_g7 <= b.wall || _ca <= b.wall) return GBRIGHT * 256 + _Y.BLADDER_W;
return 0;
}
 
var CASE = {
right: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
left: { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' },
bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' },
sex: 'f', fluid: 0
};
var _ay = { right: null, left: null };
function getCase() { return JSON.parse(JSON.stringify(CASE)); }
function _fz(_cd, src) { for (var k in src) if (src[k] !== undefined) { if (src[k] && typeof src[k] === 'object' && _cd[k] && typeof _cd[k] === 'object') _fz(_cd[k], src[k]); else _cd[k] = src[k]; } }
function apply() {
_ay.right = _eu('right', CASE.right); _ay.left = _eu('left', CASE.left);
_j = buildBladder(CASE.bladder, CASE.sex);
_G.K.BLADDER.renal = { c: _j.c.slice(), r: [_j.ax[0], _j.ax[2], _j.ax[1]], w: _j.wall, mL: _j.mL };
_G.setCase({ volume: CASE.fluid || 0, source: 'pelvis', sex: CASE.sex, bladder: 'renal', position: 'supine' });
}
function setCase(c) { if (c) _fz(CASE, c); apply(); return getCase(); }
 
function kidneyPreset(side, _b) {
var k = {};
if (_b.length != null) k.length = typeof _b.length === 'number' ? _b.length : K.LENGTH[_b.length] || K.LENGTH.normal;
if (_b.cortex != null) k.cortex = typeof _b.cortex === 'number' ? _b.cortex : K.CORTEX[_b.cortex] || K.CORTEX.normal;
if (_b.hydro != null) k.hydro = _b.hydro; if (_b.echo != null) k.echo = _b.echo; if (_b.extra != null) k.extra = _b.extra;
var c = {}; c[side] = k; return setCase(c);
}
 
var _gz = _G.classify;
function classify(x, y, z) {
var g;
if (z > -275 && z < -90) {
g = _fm(_ay.right, x, y, z); if (g) return g;
g = _fm(_ay.left, x, y, z); if (g) return g;
if (_fe(_cx.RKID, x, y, z) || _fe(_cx.LKID, x, y, z)) return 0;  
}
if (z < -290) {
g = _gM(_j, x, y, z); if (g) return g;
var _A = _G.organs().BL;  
if (_A) { var _c = x - _A.c[0], dy = y - _A.c[1], _h = z - _A.c[2]; if (_c * _c + dy * dy + _h * _h <= (_A.br + _A.w + 1) * (_A.br + _A.w + 1)) {
var a = _A.ax, _2 = (_c * a[0][0] + dy * a[0][1] + _h * a[0][2]) / (_A.r[0] + _A.w), _3 = (_c * a[1][0] + dy * a[1][1] + _h * a[1][2]) / (_A.r[1] + _A.w), _M = (_c * a[2][0] + dy * a[2][1] + _h * a[2][2]) / (_A.r[2] + _A.w);
if (_2 * _2 + _3 * _3 + _M * _M <= 1) return MAT.SOFT * 256 + _Y.POUCH; } }
}
return _gz(x, y, z);
}
B.setAbdomen(classify);
 
function _T(side) { return _ay[side]; }
function _cM(_a, p, _cW) { var w = Math.sqrt(Math.max(0, 1 - p * p)), a = _cW * DEG; return world(_a, [_a.r[0] * p, -_a.r[1] * w * Math.cos(a), _a.r[2] * w * Math.sin(a)]); }
var L = {};
['right', 'left'].forEach(function (side) {
var P = side === 'right' ? 'RK_' : 'LK_';
L[P + 'C'] = function () { return _T(side).c.slice(); };
L[P + 'UP'] = function () { return world(_T(side), [_T(side).r[0] - 6, 0, 0]); };
L[P + 'LO'] = function () { return world(_T(side), [6 - _T(side).r[0], 0, 0]); };
L[P + 'HIL'] = function () { var _a = _T(side); return world(_a, V.add(_a.sinus.c, V.mul(_a.hil.dir, _a.hil.exit))); };
L[P + 'SIN'] = function () { var _a = _T(side); return world(_a, _a.sinus.c); };
L[P + 'LAT'] = function () { return _cM(_T(side), 0, 0); };
L[P + 'ANT'] = function () { return _cM(_T(side), 0, 90); };
L[P + 'POST'] = function () { return _cM(_T(side), 0, -90); };
L[P + 'MED'] = function () { return _cM(_T(side), 0, 180); };
});
L.BL_C = function () { return _j.c.slice(); };
L.BL_DOME = function () { return [_j.c[0], _j.c[1], _j.c[2] + _j.ax[2]]; };
L.BL_BASE = function () { return [_j.c[0], _j.c[1], _j.c[2] - _j.ax[2]]; };
L.BL_R = function () { return [_j.c[0] - _j.ax[0], _j.c[1], _j.c[2]]; };
L.BL_L = function () { return [_j.c[0] + _j.ax[0], _j.c[1], _j.c[2]]; };
L.BL_NECK = function () { return [_j.c[0], _j.c[1] - 0.1 * _j.ax[1], _j.c[2] - _j.ax[2] + 5]; };
L.BL_BACK = function () { return [_j.c[0], _j.c[1] - _j.ax[1] - 8, _j.c[2]]; };
L.SPL_UP = _G.L.SPL_UP; L.SPL_C = _G.L.SPL_C; L.LDIA = _G.L.LDIA; L.RDOME = _G.L.RDOME; L.LTIP = _G.L.LTIP;
L.UT_C = _G.L.UT_C; L.PR_C = _G.L.PR_C; L.RECT = _G.L.RECT;
function sampleCode(r, pose, pt) {
var rel = V.sub(pt, pose.apex || pose.tip), x = V.dot(rel, pose.L), y = V.dot(rel, pose.n), d = Math.abs(V.dot(rel, pose.N));
if (d > 2.5) return null;  
var i = Math.floor((x + r.W * r.px / 2) / r.px), j = Math.floor((y - r.yTop) / r.px);
if (i < 0 || j < 0 || i >= r.W || j >= r.H || !r.inS[j * r.W + i]) return null;
return r.codes[j * r.W + i];
}
function sinusFat(side, r, pose) {
var _a = _ay[side], cav = _a.sids.CAV, sin = _a.sids.SN, hil = _a.sids.HIL, inSin = 0, fat = 0, _ey = 0, halfW = r.W * r.px / 2, _b = pose.apex || pose.tip;
for (var j = 0; j < r.H; j++) for (var i = 0; i < r.W; i++) {
var k = j * r.W + i; if (!r.inS[k]) continue;
var s = r.codes[k] & 255; if (s === cav) _ey++;
var x = (i + 0.5) * r.px - halfW, y = r.yTop + (j + 0.5) * r.px;
var l = local(_a, _b[0] + pose.n[0] * y + pose.L[0] * x, _b[1] + pose.n[1] * y + pose.L[1] * x, _b[2] + pose.n[2] * y + pose.L[2] * x);
if (_aF(l, _a.sinus.c, _a.sinus.r) <= 1) { inSin++; if (s === sin || s === hil) fat++; }
}
return { fatFrac: inSin ? fat / inSin : 0, cavArea: _ey * r.px * r.px / 100, sinusPx: inSin };
}
var RULE = { severeFat: 0.08, moderateFat: 0.4, mildCav: 0.15 };  
function gradeOnRaster(side, r, pose) {
var _a = _ay[side], cav = _a.sids.CAV, seen = { papilla: 0, papillaTotal: 0, deep: 0, infund: 0, pelvis: 0, inPlane: 0 };
_a.pyr.forEach(function (_g) {
var _bH = sampleCode(r, pose, world(_a, V.add(_g.apex, V.mul(_g.out, 3)))), _fO = sampleCode(r, pose, world(_a, V.add(_g.apex, V.mul(_g.out, 8))));
if (_bH == null) return;
seen.papillaTotal++; seen.inPlane++;
if ((_bH & 255) === cav) seen.papilla++;
if (_fO != null && (_fO & 255) === cav) seen.deep++;
});
[_a.hubs.U, _a.hubs.L, _a.hubs.M].forEach(function (hb) { var c = sampleCode(r, pose, world(_a, V.lerp(_a.pelvisC, hb, 0.5))); if (c != null) { seen.inPlane++; if ((c & 255) === cav) seen.infund++; } });
var _u = sampleCode(r, pose, world(_a, _a.pelvisC)); if (_u != null) { seen.inPlane++; if ((_u & 255) === cav) seen.pelvis++; }
var _I = sinusFat(side, r, pose), grade = 'none';
 
 
if (_I.cavArea >= RULE.mildCav && _I.fatFrac < RULE.severeFat) grade = 'severe';
else if (_I.cavArea >= RULE.mildCav && (seen.papilla >= 1 || _I.fatFrac < RULE.moderateFat)) grade = 'moderate';
else if (_I.cavArea >= RULE.mildCav || seen.infund >= 1 || seen.pelvis) grade = 'mild';
seen.fatFrac = _I.fatFrac; seen.cavArea = _I.cavArea;
return { grade: grade, seen: seen };
}
 
function traceKidney(side, log) {
var _a = _ay[side], name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
function _s(title, _dz, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 0.5) { var w = world(_a, [_dz[0] + d[0] * s, _dz[1] + d[1] * s, _dz[2] + d[2] * s]); var m = name(A.classify(w[0], w[1], w[2])); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
}
log('\n' + side.toUpperCase() + ' KIDNEY  case ' + JSON.stringify(CASE[side]) + '  semi-axes ' + _a.r.map(function (x) { return x.toFixed(1); }).join(' × ') + '  sinus ' + _a.sinus.r.map(function (x) { return x.toFixed(1); }).join(' × ') + ' at +' + _a.sinus.c[1] + ' medial  hilum exit ' + _a.hil.exit.toFixed(1) + ' mm  cap keeps ' + (_a.r[0] - _a.cap[0]).toFixed(1) + ' mm');
log('  pyramids (' + _a.pyr.length + '): p, angle → height, base radius');
_a.pyr.forEach(function (_g) { log('    p ' + String(_g.p).padStart(5) + '  ' + String(_g.ang).padStart(4) + '°  h ' + _g.h.toFixed(1).padStart(5) + '  rb ' + _g.rb.toFixed(1)); });
log('  collecting system: ' + _a.tree.length + ' elements (grade ' + _a.grade + ': pelvis AP ' + _a.g.ap + ', major r ' + _a.g.major + ', minor r ' + _a.g.minor + ')');
log('  material along rays (mm from the sinus centre; sid/material):');
_s('sinus centre → lateral (mid)', _a.sinus.c, [0, -1, 0], 40);
_s('sinus centre → upper pole', _a.sinus.c, [1, 0, 0], 70);
_s('sinus centre → lower pole', _a.sinus.c, [-1, 0, 0], 70);
_s('sinus centre → hilum (out)', _a.sinus.c, _a.hil.dir, 60);
_s('sinus centre → anterior', _a.sinus.c, [0, 0, 1], 30);
_s('sinus centre → posterior', _a.sinus.c, [0, 0, -1], 30);
_a.pyr.slice(0, 4).forEach(function (_g, i) { _s('pyramid ' + i + ' (p ' + _g.p + ', ' + _g.ang + '°): sinus → capsule', _a.sinus.c, V.sub(_g.base, _a.sinus.c), _af(_a.sinus.c, _g.base) + 15); });
}
function traceBladder(log) {
var b = _j, name = function (c) { return SIDS[c & 255] + '/' + (c >> 8); };
log('\nBLADDER  case ' + JSON.stringify(CASE.bladder) + '  ' + b.mL + ' mL  shape ' + b.shape + ' (n ' + b.n + (b.taper ? ', taper ' + b.taper : '') + ', paper factor ' + b.f + ')  semi-axes ' + b.ax.map(function (x) { return x.toFixed(1); }).join(' × ') + '  centre ' + b.c.map(function (x) { return x.toFixed(0); }).join(',') + '  wall ' + b.wall + (b.balloon ? '  balloon r ' + b.balloon.r.toFixed(1) + ' at ' + b.balloon.c.map(function (x) { return x.toFixed(0); }).join(',') : ''));
function _s(title, _E, dir, len) {
var d = V.norm(dir), out = [], last = null, start = 0;
for (var s = 0; s <= len; s += 0.5) { var m = name(A.classify(_E[0] + d[0] * s, _E[1] + d[1] * s, _E[2] + d[2] * s)); if (m !== last) { if (last) out.push(last + ':' + start); last = m; start = s; } }
out.push(last + ':' + start + '-'); log('    ' + title.padEnd(40) + out.join(' '));
}
var _gx = b.c[2];
_s('suprapubic skin → back, at the centre height', [X0, B.skinY(X0, _gx), _gx], [0, -1, 0], 160);
_s('suprapubic skin → back, at the floor + 12', [X0, B.skinY(X0, K.BLADDER.floor + 12), K.BLADDER.floor + 12], [0, -1, 0], 160);
_s('bladder centre → up (dome)', b.c, [0, 0, 1], 80);
_s('bladder centre → down (floor)', b.c, [0, 0, -1], 70);
_s('bladder centre → patient left', b.c, [1, 0, 0], 80);
}
Z$.Renal = {
K: K, S: S, L: L, CASE: CASE, getCase: getCase, setCase: setCase, kidneyPreset: kidneyPreset, apply: apply,
kidney: _T, bladder: function () { return _j; }, world: world, local: local, classify: classify,
shapeVolumeFactor: shapeVolumeFactor, bladderScale: bladderScale, buildBladder: buildBladder, shapeQ: shapeQ,
gradeOnRaster: gradeOnRaster, sinusFat: sinusFat, RULE: RULE, sampleCode: sampleCode, traceKidney: traceKidney, traceBladder: traceBladder,
isUrine: function (_V) { var n = SIDS[_V]; return n === 'BLADDER' || n === 'BL_NECK'; }
};
apply();
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) { (_e.Z$ || (_e.Z$ = {})).BLADDER = JSON.parse(atob("eyJnZW5lcmF0ZWQiOiIyMDI2LTA5LTEyVDEyOjU0OjE2LjcyNloiLCJweCI6MSwiYmFzZSI6WzU1LDMwLDQ1XSwidGFibGVzIjp7ImVsbGlwc29pZCI6W1swLjI4LDEwLjddLFswLjMyLDE1LjldLFswLjM2LDIyLjVdLFswLjQsMzFdLFswLjQ1LDQzLjhdLFswLjUsNTkuOV0sWzAuNTUsNzkuOV0sWzAuNiwxMDQuM10sWzAuNjYsMTM4XSxbMC43MiwxNzkuOV0sWzAuNzgsMjI4XSxbMC44NSwyOTUuM10sWzAuOTIsMzc1LjJdLFsxLDQ4Mi4yXSxbMS4wOCw2MDYuOF0sWzEuMTYsNzUwLjFdLFsxLjI1LDkzNS44XV0sImN1Ym9pZCI6W1swLjI4LDExLjldLFswLjMyLDE3LjddLFswLjM2LDI1LjFdLFswLjQsMzQuNV0sWzAuNDUsNDguNV0sWzAuNSw2Ni4xXSxbMC41NSw4OC42XSxbMC42LDExNl0sWzAuNjYsMTUyLjddLFswLjcyLDE5OV0sWzAuNzgsMjUwLjRdLFswLjg1LDMyMy4xXSxbMC45Miw0MDkuNF0sWzEsNTIzLjZdLFsxLjA4LDY1Ni45XSxbMS4xNiw4MDkuMl0sWzEuMjUsMTAwNC45XV0sInVuZGVmaW5lZCI6W1swLjI4LDkuNV0sWzAuMzIsMTQuMV0sWzAuMzYsMjBdLFswLjQsMjcuNV0sWzAuNDUsMzguOV0sWzAuNSw1My4zXSxbMC41NSw3MS4xXSxbMC42LDkyLjZdLFswLjY2LDEyMi44XSxbMC43MiwxNTkuOF0sWzAuNzgsMjAyLjddLFswLjg1LDI2Mi41XSxbMC45MiwzMzMuM10sWzEsNDI4XSxbMS4wOCw1MzkuMV0sWzEuMTYsNjY3LjVdLFsxLjI1LDgzNC45XV0sInByaXNtIjpbWzAuMjgsOS4xXSxbMC4zMiwxMy42XSxbMC4zNiwxOS40XSxbMC40LDI2LjVdLFswLjQ1LDM3LjZdLFswLjUsNTEuNV0sWzAuNTUsNjguOF0sWzAuNiw4OS41XSxbMC42NiwxMTguN10sWzAuNzIsMTU0LjRdLFswLjc4LDE5NS45XSxbMC44NSwyNTMuN10sWzAuOTIsMzIyLjFdLFsxLDQxMy41XSxbMS4wOCw1MjAuM10sWzEuMTYsNjQzLjFdLFsxLjI1LDgwMi41XV19LCJmYWN0b3JzIjp7ImVsbGlwc29pZCI6MC44MSwiY3Vib2lkIjowLjg4NSwidW5kZWZpbmVkIjowLjcyLCJwcmlzbSI6MC42OTV9fQ==")); if (_e.Z$.Renal) _e.Z$.Renal.apply(); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$, V = Z$.V, A = Z$.Anatomy, B = Z$.Body, R = Z$.Renal, _f3 = R.L;
var _ct = { hydro: 'none', length: 110, cortex: 8, echo: 'normal', extra: 'none' };
var REF = { right: _ct, left: _ct, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'f', fluid: 0 };
var REF_M = { right: _ct, left: _ct, bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'm', fluid: 0 };
function _a0(p) { return typeof p === 'function' ? p() : p; }
function under(ref, _D) { var _J = R.getCase(); R.setCase(ref); try { return _D(); } finally { R.setCase(_J); } }
 
var P = under(REF, function () {
var _b = {}; Object.keys(_f3).forEach(function (k) { _b[k] = _a0(_f3[k]); });
var rk = R.kidney('right'), lk = R.kidney('left');
 
 
_b.RK_LONG_N = rk.eA.slice(); _b.LK_LONG_N = lk.eA.slice();
_b.RK_SHORT_N = rk.eL.slice(); _b.LK_SHORT_N = lk.eL.slice();
return _b;
});
var _i9 = V.norm([0, 0.5, -0.866]);  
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
target: { normal: _i9, normBand: 22, pts: [P.BL_C, P.BL_R, P.BL_L], centre: P.BL_C, right: [P.BL_L], left: [P.BL_R] },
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
 
function _iD(r) { return Array.isArray(r) ? r[0] : r; }
function reqArea(_n, r) { if (!Array.isArray(r)) return _n[r] || 0; var best = 0; r.forEach(function (s) { best = Math.max(best, _n[s] || 0); }); return best; }
function reqWant(v, r) { return want(v, _iD(r)); }
function reqKey(r) { return Array.isArray(r) ? r.join('|') : r; }
function reqSatisfied(v, c, _n, r) {
if (!Array.isArray(r)) { var key = r, need = c && c.req && c.req[key] != null ? c.req[key] : 0.3 * want(v, r); return (_n[r] || 0) >= need; }
for (var i = 0; i < r.length; i++) if ((_n[r[i]] || 0) >= 0.3 * want(v, r[i])) return true;
return false;
}
function canon(id) { return (Z$.CANON || {})[id]; }
 
function withRef(v, _D) {
var _J = R.getCase(), _E = Z$.TTE.position();
R.setCase(v.ref || REF); Z$.TTE.setPosition('supine');
try { return _D(); } finally { R.setCase(_J); Z$.TTE.setPosition(_E); }
}
var _bA = {};
function health(id) {
if (_bA[id]) return _bA[id];
var v = BY[id], c = canon(id);
if (!c) return (_bA[id] = { ok: false, missing: ['no canonical state'], unwanted: [] });
return (_bA[id] = withRef(v, function () {
var pose = Z$.TTE.pose(v.window, c.state);
var r = Z$.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4 }), _n = Z$.Echo.areas(r), _aV = [], extra = [];
v.req.forEach(function (s) {
if (!reqSatisfied(v, null, _n, s)) _aV.push({ sid: reqKey(s), area: reqArea(_n, s), want: reqWant(v, s) });
});
v.excl.forEach(function (s) { var a = _n[s] || 0; if (a > 1.5) extra.push({ sid: s, area: a }); });
var self = score(id, c.state, false), selfOK = !!(self.pass && self.stars === 3);
var cb = Z$.TTE.centreBlock(pose, 80);
return { ok: !_aV.length && !extra.length && selfOK, selfOK: selfOK, self: self, missing: _aV, unwanted: extra, areas: _n, blocked: blockedFraction(r), centreBlocked: cb };
}));
}
function shown(v) { return v.tier !== 'advanced' || health(v.id).ok; }
function planeMatch(v, pose) {
var c = canon(v.id); if (!c) return null;
var plane = V.angle(pose.Nc || pose.N, c.N) / V.DEG, beam = V.angle(pose.n, c.n) / V.DEG;
var rel = V.sub(c.anchor, pose.apex || pose.tip), _9 = Math.abs(V.dot(rel, pose.N));
var ax = V.dot(rel, pose.L), ay = V.dot(rel, pose.n), _bh = pose.R || 0, half = (pose.fov || 90) / 2 * V.DEG;
var rho = Math.sqrt(ax * ax + ay * ay);
var inSector = rho > _bh + 5 && Math.abs(Math.atan2(ax, ay)) < half * 0.95 && rho < _bh + v.scoreDepth;
return { plane: plane, beam: beam, anchor: _9, inSector: inSector };
}
function blockedFraction(r) {
var _B = A.SIDX.SHADOW, tot = 0, k;
for (k = 0; k < r.inS.length; k++) if (r.inS[k]) tot++;
return tot ? r.cnt[_B] / tot : 0;
}
function structureCheck(v, pose, _iz) {
var c = canon(v.id), r = Z$.Echo.raster(pose, v.scoreDepth, 1.2, _iz || { bins: 121, step: 1.4 });
var _n = Z$.Echo.areas(r), _aV = [], extra = [];
v.req.forEach(function (s) { if (!reqSatisfied(v, c, _n, s)) _aV.push(reqKey(s)); });
v.excl.forEach(function (s) { var max = c && c.excl && c.excl[s] != null ? c.excl[s] : 1.5; if ((_n[s] || 0) > max) extra.push(s); });
return { ok: !_aV.length && !extra.length, missing: _aV, unwanted: extra, areas: _n, blocked: blockedFraction(r), raster: r };
}
function score(id, state, _hu) {
var v = BY[id], pose = Z$.TTE.pose(v.window, state);
if (!pose) return { pass: false, stars: 0, offTorso: true };
var m = planeMatch(v, pose), s = structureCheck(v, pose);
var _eV = m.plane <= TOL.pass.plane && m.beam <= TOL.pass.beam && m.anchor <= TOL.pass.anchor && m.inSector;
var cb = Z$.TTE.centreBlock(pose, 80), _fL = cb != null && cb < 40;
var pass = _eV && s.ok && !_fL, stars = 0;
if (pass) {
stars = 1;
if (m.plane <= TOL.two.plane && m.anchor <= TOL.two.anchor) stars = 2;
if (m.plane <= TOL.three.plane && m.anchor <= TOL.three.anchor) stars = 3;
if (_hu && stars > 2) stars = 2;
}
var blockedWindow = false;
if (_eV && !s.ok && s.missing.length) {
var c = canon(id), _r = Z$.Echo.raster(pose, v.scoreDepth, 1.2, { bins: 121, step: 1.4, noBlock: true }), _gF = Z$.Echo.areas(_r);
blockedWindow = v.req.every(function (_f4) { var key = reqKey(_f4); if (s.missing.indexOf(key) < 0) return true; return reqSatisfied(v, c, _gF, _f4); });
}
return {
pass: pass, stars: stars, match: m, structures: s, pose: pose, state: pose.state,
position: Z$.TTE.position(), mirrored: m.plane > 150, blockedWindow: blockedWindow, centreBlocked: _fL ? cb : null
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
var v = BY[id], key = v.caudal || 'rock', steps = [0, -8, 8, -16, 16, -24, 24, -32, 32, -40, 40], _dg = [0, -10, -20, 10];
var W = Z$.TTE.WINDOWS[v.window], presses = W.press ? [0, 15, 30] : [0];  
for (var k = 0; k < presses.length; k++) for (var i = 0; i < steps.length; i++) for (var j = 0; j < _dg.length; j++) {
var st = Object.assign({}, state); st[key] += steps[i]; st.v += _dg[j]; if (W.press) st.press = Math.max(st.press || 0, presses[k]);
var sc = score(id, st); if (!sc.pass) continue;
if (need && need.length) { var _n = sc.structures.areas, _ib = need.every(function (s) { return (_n[s] || 0) >= 0.3 * want(v, s); }); if (!_ib) continue; }
return { state: st, moved: steps[i], dv: _dg[j], press: st.press || 0, score: sc };
}
return null;
}
function kidneyLength(r, side) {
var pre = side === 'right' ? 'RK' : 'LK', _aj = {}, s;
for (s = 1; s < A.SIDS.length; s++) { var n = A.SIDS[s]; if (n === pre + 'ID' || n === pre + 'ID_S' || n === pre + 'ID_C' || n.indexOf(pre + '_') === 0 && ['UP', 'LO', 'HIL', 'PYR', 'CAV'].indexOf(n.slice(3)) >= 0) _aj[s] = 1; }
var pts = [], halfW = r.W * r.px / 2, W = r.W, i, j;
for (j = 0; j < r.H; j++) for (i = 0; i < W; i++) { if (_aj[r.codes[j * W + i] & 255]) pts.push([(i + 0.5) * r.px - halfW, r.yTop + (j + 0.5) * r.px]); }
if (pts.length < 2) return 0;
var step = Math.max(1, Math.floor(pts.length / 900)), sub = pts.filter(function (_, k) { return k % step === 0; }), best = 0;
for (i = 0; i < sub.length; i++) for (j = i + 1; j < sub.length; j++) { var _c = sub[i][0] - sub[j][0], dy = sub[i][1] - sub[j][1], d = _c * _c + dy * dy; if (d > best) best = d; }
return Math.sqrt(best);
}
Z$.Views = { LIST: LIST, BASIC: BASIC, ADVANCED: [], BY: BY, GROUPS: GROUPS, PLANES: PLANES, forCase: forCase, TOL: TOL, REF: REF, REF_M: REF_M, P: P,
WANT: WANT, WANT_DEFAULT: WANT_DEFAULT, want: want, reqKey: reqKey, reqArea: reqArea, reqWant: reqWant, reqSatisfied: reqSatisfied, health: health, shown: shown, withRef: withRef, blockedFraction: blockedFraction,
planeMatch: planeMatch, structureCheck: structureCheck, score: score, nearest: nearest, nearestPose: nearestPose, canon: canon, kidneyLength: kidneyLength, sweepFor: sweepFor,
resetHealth: function () { _bA = {}; } };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) { (_e.Z$ || (_e.Z$ = {})).CANON = JSON.parse(atob("eyJyay1sb25nIjp7IndpbmRvdyI6InJ1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTU1LCJ2IjotMTk0LCJyb3QiOjEzLCJmYW4iOi0yNCwicm9jayI6MTV9LCJOIjpbLTAuMTUyMiwwLjk2NjgsMC4yMDU1XSwibiI6WzAuOTc5MywwLjExOTMsMC4xNjM4XSwiYW5jaG9yIjpbLTk3LjksLTU4LjY2LC0xNzUuMTRdLCJyZXEiOnsiUktJRCI6Mi41LCJSS19VUCI6MC42NSwiUktfTE8iOjAuNiwiTElWRVIiOjEuMTd9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0IjoxMTIuOSwic2hhZG93IjowLjQ3NiwiY2VudHJlQmxvY2tlZCI6bnVsbH0sInJrLXNob3J0Ijp7IndpbmRvdyI6InJ1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTQyLjUsInYiOi0xNjUsInJvdCI6LTkwLCJmYW4iOjEwLCJyb2NrIjotMzAuNn0sIk4iOlstMC4xNTUyLC0wLjA3NzksLTAuOTg0OF0sIm4iOlswLjk4NiwtMC4wNzQyLC0wLjE0OTVdLCJhbmNob3IiOlstOTcuOTUsLTU3Ljk4LC0xNzQuNzFdLCJyZXEiOnsiUktJRCI6Mi41LCJSS19ISUwiOjAuMjksIkxJVkVSIjoyLjV9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0Ijo2LjQsInNoYWRvdyI6MC4yNDgsImNlbnRyZUJsb2NrZWQiOm51bGx9LCJsay1sb25nIjp7IndpbmRvdyI6Imx1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTQwLCJ2IjotMTUxLCJyb3QiOi0xOSwiZmFuIjoyOC42LCJyb2NrIjotMC41fSwiTiI6Wy0wLjM0MzUsLTAuODk0NiwtMC4yODU4XSwibiI6Wy0wLjkwMjIsMC4zOTg5LC0wLjE2NDJdLCJhbmNob3IiOls1Mi4wOCwtNjcuNzksLTE1OS45M10sInJlcSI6eyJMS0lEIjoyLjUsIkxLX1VQIjowLjUzLCJMS19MTyI6MC45OSwiU1BMRUVOIjowLjY5fSwiZXhjbCI6eyJMViI6MC44LCJSViI6MC44fSwiY29zdCI6MzMuNSwic2hhZG93IjowLjU5MSwiY2VudHJlQmxvY2tlZCI6bnVsbH0sImxrLXNob3J0Ijp7IndpbmRvdyI6Imx1cSIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTMxLCJ2IjotMTUwLjMsInJvdCI6ODguOCwiZmFuIjotOS4xLCJyb2NrIjotMzAuMn0sIk4iOlstMC4xMjI4LDAuMTAxLDAuOTg3M10sIm4iOlstMC45NDY1LDAuMjg3MywtMC4xNDcxXSwiYW5jaG9yIjpbNTEuOTYsLTY3Ljk2LC0xNTkuNjVdLCJyZXEiOnsiTEtJRCI6Mi41LCJMS19ISUwiOjAuMjh9LCJleGNsIjp7IkxWIjowLjgsIlJWIjowLjh9LCJjb3N0Ijo3LjgsInNoYWRvdyI6MC4yOTcsImNlbnRyZUJsb2NrZWQiOm51bGx9LCJibC10cmFucyI6eyJ3aW5kb3ciOiJwZWx2aXMiLCJzZXgiOm51bGwsInN0YXRlIjp7InUiOi0xMiwidiI6LTM1Ny44LCJyb3QiOjkwLCJmYW4iOi0yMCwicm9jayI6MCwicHJlc3MiOjIuNn0sIk4iOlswLC0wLjE3NDksMC45ODQ2XSwibiI6WzAsLTAuOTg0NiwtMC4xNzQ5XSwiYW5jaG9yIjpbLTEyLDE4LjA5LC0zNjguMTddLCJyZXEiOnsiQkxBRERFUiI6Mi41LCJQT1VDSHxGRl9QRUwiOjIuNSwiVVRFUlVTfFBST1NUfFNFTVZ8UkVDVFVNIjoyLjV9LCJleGNsIjp7fSwiY29zdCI6My42LCJzaGFkb3ciOjAuMDA5LCJjZW50cmVCbG9ja2VkIjpudWxsfSwiYmwtc2FnIjp7IndpbmRvdyI6InBlbHZpcyIsInNleCI6bnVsbCwic3RhdGUiOnsidSI6LTEyLCJ2IjotMzMwLCJyb3QiOjAsImZhbiI6MCwicm9jayI6LTM4LjMsInByZXNzIjowfSwiTiI6WzEsMCwwXSwibiI6WzAsLTAuODc5OCwtMC40NzU0XSwiYW5jaG9yIjpbLTEyLDE4LjA5LC0zNjguMTNdLCJyZXEiOnsiQkxBRERFUiI6Mi41LCJCTF9ORUNLIjowLjU3LCJVVEVSVVN8UkVDVFVNfFBST1NUIjoyLjV9LCJleGNsIjp7fSwiY29zdCI6MTMuOSwic2hhZG93IjowLjI1MSwiY2VudHJlQmxvY2tlZCI6bnVsbH19")); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) { (_e.Z$ || (_e.Z$ = {})).FLUID = JSON.parse(atob("eyJnZW5lcmF0ZWQiOiIyMDI2LTA5LTEyVDA0OjM5OjA4LjE4MloiLCJweCI6MiwibGFkZGVyIjpbMiwzLDQsNSw2LDgsMTAsMTIsMTUsMTgsMjIsMjYsMzAsMzYsNDIsNTAsNjBdLCJ0YWJsZXMiOnsiTU9SIjpbWzAsMF0sWzIsOS45OF0sWzMsMTUuNl0sWzQsMjAuOTddLFs1LDI2Ljk5XSxbNiwzMi45XSxbOCw0NS43NF0sWzEwLDU5LjczXSxbMTIsNzQuNjFdLFsxNSw5OS4zOV0sWzE4LDEyNi42OF0sWzIyLDE2Ny44Nl0sWzI2LDIxMy44OV0sWzMwLDI2NC4xOV0sWzM2LDM0Ny4yM10sWzQyLDQzOC44XSxbNTAsNTY5Ljg0XSxbNjAsNzIwLjMzXV0sIlJTVUIiOltbMCwwXSxbMiwxNy40NF0sWzMsMjYuNTRdLFs0LDM1LjA3XSxbNSw0My40XSxbNiw1Mi4zN10sWzgsNjkuNzZdLFsxMCw4Ni45MV0sWzEyLDEwMy45MV0sWzE1LDEyOS44M10sWzE4LDE1Ni4wNV0sWzIyLDE5MC40NV0sWzI2LDIyNC45XSxbMzAsMjU5LjI1XSxbMzYsMzExLjJdLFs0MiwzNjIuOTRdLFs1MCw0MzIuMDRdLFs2MCw1MTguMzFdXSwiTFNVQiI6W1swLDBdLFsyLDQuNDVdLFszLDYuNjRdLFs0LDguOV0sWzUsMTEuMzldLFs2LDEzLjddLFs4LDE4LjU1XSxbMTAsMjMuMTRdLFsxMiwyOC4wOF0sWzE1LDM1LjQ2XSxbMTgsNDMuMDFdLFsyMiw1My41NV0sWzI2LDY0LjM0XSxbMzAsNzUuODhdLFszNiw5MS42XSxbNDIsMTA1LjRdLFs1MCwxMjEuMDZdLFs2MCwxMzcuNDJdXSwiU1BSIjpbWzAsMF0sWzIsMy45NF0sWzMsNS44XSxbNCw3LjkzXSxbNSwxMC40MV0sWzYsMTIuNjNdLFs4LDE3LjhdLFsxMCwyMy4yNl0sWzEyLDI5LjIzXSxbMTUsMzkuM10sWzE4LDUwLjY2XSxbMjIsNjcuNjddLFsyNiw4Ny4zNF0sWzMwLDEwOS4zMl0sWzM2LDE0NC45NV0sWzQyLDE4My45OF0sWzUwLDI0MC4yOV0sWzYwLDMxMy4xNF1dLCJQRUxfZW1wdHlfZiI6W1swLDBdLFsyLDMuMTldLFszLDQuNjZdLFs0LDYuNDZdLFs1LDguMjRdLFs2LDEwLjE1XSxbOCwxMy44Nl0sWzEwLDE4LjA5XSxbMTIsMjIuNzRdLFsxNSwzMC4xNF0sWzE4LDM3LjkxXSxbMjIsNDkuOTddLFsyNiw2My4zMV0sWzMwLDc4LjUxXSxbMzYsMTAzLjk0XSxbNDIsMTMxLjUzXSxbNTAsMTY4Ljk0XSxbNjAsMjE4Ljk4XV0sIlBFTF9lbXB0eV9tIjpbWzAsMF0sWzIsMi4wM10sWzMsMy4wN10sWzQsNC4zNF0sWzUsNS43Nl0sWzYsNi45Nl0sWzgsMTAuMThdLFsxMCwxNC4yNV0sWzEyLDE4LjQxXSxbMTUsMjYuMzhdLFsxOCwzNi4wM10sWzIyLDUxLjY3XSxbMjYsNzAuNjldLFszMCw5Mi45M10sWzM2LDEzMi41Ml0sWzQyLDE4MC4wNF0sWzUwLDI1NS40NV0sWzYwLDM3My42Nl1dLCJMT09QX2VtcHR5IjpbWzAsMF0sWzIsMC4wNl0sWzMsMC4xOV0sWzQsMC4zOF0sWzUsMC45XSxbNiwxLjQxXSxbOCwzLjUyXSxbMTAsNi42Nl0sWzEyLDExLjVdLFsxNSwyMS43NF0sWzE4LDM1LjkyXSxbMjIsNjMuMDJdLFsyNiwxMDIuMjhdLFszMCwxNTQuNzVdLFszNiwyNjQuOTldLFs0Miw0MzMuNzhdLFs1MCw3NDIuOV0sWzYwLDExNzEuMzZdXSwiUEVMX2hhbGZfZiI6W1swLDBdLFsyLDUuNTddLFszLDguNzRdLFs0LDExLjU2XSxbNSwxNC45Ml0sWzYsMTcuODFdLFs4LDI0LjA2XSxbMTAsMzAuN10sWzEyLDM3LjE5XSxbMTUsNDguMjVdLFsxOCw1OC42Nl0sWzIyLDc0LjM3XSxbMjYsOTMuMjhdLFszMCwxMTMuM10sWzM2LDE0My4wNl0sWzQyLDE2Ny42NV0sWzUwLDE5Ni43M10sWzYwLDIzMS40OF1dLCJQRUxfaGFsZl9tIjpbWzAsMF0sWzIsOC4wMl0sWzMsMTIuNTVdLFs0LDE3LjI2XSxbNSwyMi4xNF0sWzYsMjcuMTddLFs4LDM4LjAxXSxbMTAsNDkuNDddLFsxMiw2MS44OV0sWzE1LDgzLjIyXSxbMTgsMTA2XSxbMjIsMTQwLjk5XSxbMjYsMTgxLjExXSxbMzAsMjI2LjM5XSxbMzYsMzAxLjY0XSxbNDIsMzg0LjA1XSxbNTAsNDk2LjU4XSxbNjAsNjMyLjU4XV0sIkxPT1BfaGFsZiI6W1swLDBdLFsyLDAuMDZdLFszLDAuMTldLFs0LDAuMzhdLFs1LDAuOV0sWzYsMS40MV0sWzgsMy41Ml0sWzEwLDYuNjZdLFsxMiwxMS41XSxbMTUsMjEuNzRdLFsxOCwzNS45Ml0sWzIyLDYzLjAyXSxbMjYsMTAyLjI4XSxbMzAsMTU0Ljc1XSxbMzYsMjY0Ljk5XSxbNDIsNDMzLjc4XSxbNTAsNzQyLjldLFs2MCwxMTcxLjM2XV0sIlBFTF9mdWxsX2YiOltbMCwwXSxbMiw2LjE0XSxbMyw5LjQ2XSxbNCwxMy4xMV0sWzUsMTYuMjZdLFs2LDE5LjgzXSxbOCwyNi45OF0sWzEwLDM0LjQ2XSxbMTIsNDIuMjJdLFsxNSw1NC40Nl0sWzE4LDY3LjkxXSxbMjIsODcuMjhdLFsyNiwxMDcuNTZdLFszMCwxMjkuNTddLFszNiwxNjEuNzFdLFs0MiwxOTAuMjZdLFs1MCwyMjYuMjddLFs2MCwyNjguNTZdXSwiUEVMX2Z1bGxfbSI6W1swLDBdLFsyLDEzLjU0XSxbMywyMS4xNV0sWzQsMjguNzZdLFs1LDM2LjQyXSxbNiw0NC45NF0sWzgsNjIuMDFdLFsxMCw4MC4xOV0sWzEyLDk5Ljg3XSxbMTUsMTMxLjVdLFsxOCwxNjUuMDZdLFsyMiwyMTMuMzFdLFsyNiwyNjUuMTVdLFszMCwzMTcuNjVdLFszNiwzOTUuMDRdLFs0Miw0NzEuNDJdLFs1MCw1NzMuNjFdLFs2MCw2OTkuOTVdXSwiTE9PUF9mdWxsIjpbWzAsMF0sWzIsMC4wNl0sWzMsMC4xOV0sWzQsMC4zOF0sWzUsMC45XSxbNiwxLjQxXSxbOCwzLjUyXSxbMTAsNi42Nl0sWzEyLDExLjVdLFsxNSwyMS43NF0sWzE4LDM1LjkyXSxbMjIsNjMuMDJdLFsyNiwxMDIuMjhdLFszMCwxNTQuNzVdLFszNiwyNjQuOTldLFs0Miw0MzMuNzhdLFs1MCw3NDIuOV0sWzYwLDExNzEuMzZdXX19")); if (_e.Z$.Abdomen) _e.Z$.Abdomen.apply(); })(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
if (!_e.document) return;  
var Z$ = _e.Z$, V = Z$.V, B = Z$.Body, TTE = Z$.TTE, P = B.P, DEG = V.DEG;
var _ia = 'http://www.w3.org/2000/svg';
var WIN_LABEL = { ruq: 'Right flank', luq: 'Left flank', pelvis: 'Suprapubic' };
var WIN_SHORT = { ruq: 'RUQ', luq: 'LUQ', pelvis: 'Pelvis' };
var POS_LABEL = { supine: 'Supine', trend: 'Trendelenburg' };
function _d(tag, _bo, _fP) {
var e = document.createElementNS(_ia, tag);
for (var k in _bo) e.setAttribute(k, _bo[k]);
if (_fP) _fP.appendChild(e);
return e;
}
function pts(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + (-p[1]).toFixed(1); }).join(' '); }
function _a1(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
function _7(x, a, b) { return x < a ? a : x > b ? b : x; }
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
var W = TTE.WINDOWS[w], _i = W.u[0], hi = W.u[1];
function _dP(u) { var s = skin(w, u, v); return s ? s.phi : null; }
var pLo = _dP(_i), pHi = _dP(hi);
if (pLo == null || pHi == null) return null;
var _dt = pHi > pLo;
if (_dt ? phi <= pLo : phi >= pLo) return _i;
if (_dt ? phi >= pHi : phi <= pHi) return hi;
for (var k = 0; k < 40; k++) {
var mid = (_i + hi) / 2, _dS = _dP(mid);
if (_dS == null) return null;
if (_dt ? _dS < phi : _dS > phi) _i = mid; else hi = mid;
}
return (_i + hi) / 2;
}
var _gJ = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function _fU(E, n) {
var ax = E.ax || _gJ, r = E.r, c = E.c, out = [], k, i;
for (k = 0; k < (n || 40); k++) {
var a = 2 * Math.PI * k / (n || 40), _c = Math.cos(a), _h = Math.sin(a);
var w = [], h = 0;
for (i = 0; i < 3; i++) { w[i] = ax[i][0] * _c + ax[i][2] * _h; h += r[i] * r[i] * w[i] * w[i]; }
h = Math.sqrt(h) || 1e-9;
var px = c[0], _z = c[2];
for (i = 0; i < 3; i++) { var t = r[i] * r[i] * w[i] / h; px += ax[i][0] * t; _z += ax[i][2] * t; }
out.push([px, _z]);
}
return out;
}
function _iU(test, v, _f9) {
var b = B.by(v), cx = P.X0, cy = P.YC, seed = null, _ah, _ai;
if (_f9) { var _aI = _f9(v); if (_aI && test(_aI[0], _aI[1], v)) seed = _aI; }
for (_ah = -0.9; _ah <= 0.9 && !seed; _ah += 0.1) for (_ai = -0.9; _ai <= 0.9; _ai += 0.1) {
var x = cx + P.AX * _ah, y = cy + b * _ai;
if (test(x, y, v)) { seed = [x, y]; break; }
}
if (!seed) return null;
var out = [], n = 28;
for (var k = 0; k < n; k++) {
var a = 2 * Math.PI * k / n, _c = Math.cos(a), dy = Math.sin(a);
var _i = 0, hi = 4;
while (hi < 260 && test(seed[0] + _c * hi, seed[1] + dy * hi, v)) { _i = hi; hi *= 1.7; }
if (hi >= 260) hi = 260;
for (var s = 0; s < 14; s++) { var m = (_i + hi) / 2; if (test(seed[0] + _c * m, seed[1] + dy * m, v)) _i = m; else hi = m; }
out.push([seed[0] + _c * _i, seed[1] + dy * _i]);
}
return out;
}
function _d8(names) {
var A = Z$.Anatomy, set = {};
names.forEach(function (n) { if (n != null && A.SIDX[n] != null) set[A.SIDX[n]] = 1; else if (typeof n === 'number') set[n] = 1; });
return set;
}
function _c8(set) { var R = Z$.Renal; return function (x, y, z) { return !!set[R.classify(x, y, z) & 255]; }; }
function _fn(side) {
var R = Z$.Renal, _a = R.kidney(side), _x = _a.sids, ids = [];
['K', 'C', 'SN', 'UP', 'LO', 'HIL', 'PYR', 'CAV', 'ERP', 'CYST', 'CYSTW', 'MASS', 'STONE'].forEach(function (k) { if (_x[k] != null) ids.push(_x[k]); });
var test = _c8(_d8(ids));
return {
id: side === 'right' ? 'RKID' : 'LKID', name: side === 'right' ? 'R kidney' : 'L kidney', cls: 'kidney', dy: 30,
front: _fU({ c: _a.c, ax: [_a.eL, _a.eM, _a.eA], r: _a.r }, 40), anchor: _a.c, test: test,
seed: function (v) { var t = (v - _a.c[2]) / (_a.eL[2] || 1e-9); return [_a.c[0] + _a.eL[0] * t, _a.c[1] + _a.eL[1] * t]; }
};
}
function _fM() {
var _fJ = Z$.Abdomen.organs(), R = Z$.Renal, b = R.bladder();
var _er = _c8(_d8(['BLADDER', 'BLADDER_W', 'BL_NECK', 'CLOT', 'FOLEY', 'FOLEY_W']));
var list = [
{ id: 'LIVER', name: 'liver', cls: 'liver ctx', ell: [P.liver, P.liverL, P.liverR2], test: function (x, y, z) { return B.insideLiver(x, y, z); } },
{ id: 'SPLEEN', name: 'spleen', cls: 'spleen ctx', dy: -26, ell: [_fJ.SPL], test: function (x, y, z) { return B.inEll(_fJ.SPL, x, y, z); } },
_fn('right'), _fn('left'),
{ id: 'BLADDER', name: 'bladder', cls: 'bladder', dy: b.balloon ? -24 : -4, anchor: b.c, test: _er,
front: _h0(function (x, z) { return _er(x, b.c[1], z); }, [b.c[0], b.c[2]], 32),
seed: function () { return [b.c[0], b.c[1]]; } }
];
if (b.balloon) {
var _5 = b.balloon, _hl = _c8(_d8(['FOLEY', 'FOLEY_W']));
list.push({ id: 'FOLEY', name: '', cls: 'balloon', test: _hl,
front: circle(_5.c[0], _5.c[2], _5.r, 24),
seed: function (v) { return Math.abs(v - _5.c[2]) < _5.r ? [_5.c[0], _5.c[1]] : null; } });
}
return list;
}
function circle(cx, _b8, r, n) { var out = []; for (var k = 0; k < n; k++) { var a = 2 * Math.PI * k / n; out.push([cx + r * Math.cos(a), _b8 + r * Math.sin(a)]); } return out; }
 
function _h0(_ec, seed, n) {
if (!_ec(seed[0], seed[1])) return null;
var out = [];
for (var k = 0; k < n; k++) {
var a = 2 * Math.PI * k / n, _c = Math.cos(a), dy = Math.sin(a), _i = 0, hi = 4;
while (hi < 260 && _ec(seed[0] + _c * hi, seed[1] + dy * hi)) { _i = hi; hi *= 1.7; }
if (hi >= 260) hi = 260;
for (var s = 0; s < 14; s++) { var m = (_i + hi) / 2; if (_ec(seed[0] + _c * m, seed[1] + dy * m)) _i = m; else hi = m; }
out.push([seed[0] + _c * _i, seed[1] + dy * _i]);
}
return out;
}
function _ex() { return JSON.stringify(Z$.Renal.getCase()); }
 
function TorsoUI(host, app) {
this.app = app; this.host = host;
var X0 = P.X0, AX = P.AX;
var _gy = -30, _jk = P.zPubis - 13;
var vb = [X0 - AX - 26, -_gy - 16, 2 * AX + 52, (_gy - _jk) + 32].map(function (n) { return Math.round(n); });
this.vb = vb;  
var svg = this.svg = _d('svg', { viewBox: vb.join(' '), class: 'torso-svg', role: 'img', 'aria-label': 'The torso from the front, with the three windows, the kidneys, the bladder and the probe' });
host.appendChild(svg);
var defs = _d('defs', {}, svg);
var m = _d('marker', { id: 'aimHead', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
_d('path', { d: 'M0 0 L10 5 L0 10 z', class: 'aim-head' }, m);
this.gBody = _d('g', { class: 'body' }, svg);
this.gOrgans = _d('g', { class: 'organs' }, svg);
this.gWins = _d('g', { class: 'windows' }, svg);
this.gProbe = _d('g', { class: 'probe' }, svg);
this.drawBody();
this.drawOrgans();
this.drawWindows();
this.drawProbe();
this.bindPointer();
}
TorsoUI.prototype.drawBody = function () {
var g = this.gBody, X0 = P.X0, AX = P.AX, k, side, d, z;
 
 
var outline = [[X0 - AX, -18], [X0 - AX, P.zPubis + 28], [X0 - AX * 0.72, P.zPubis], [X0 + AX * 0.72, P.zPubis], [X0 + AX, P.zPubis + 28], [X0 + AX, -18]];
_d('polygon', { points: pts(outline), class: 'skin' }, g);
 
var ribs = [];
for (k = 0; k < P.ribN; k++) for (side = -1; side <= 1; side += 2) {
var _C = [];
for (d = P.sternHalf; d <= AX; d += 4) {
z = P.ribZ0 - k * P.ribPitch - P.ribSlope * d;
if (z < B.costalMargin(d) || z > -18) { if (_C.length > 1) ribs.push(_C); _C = []; continue; }
_C.push([X0 + side * d, z]);
}
if (_C.length > 1) ribs.push(_C);
}
ribs.forEach(function (_C) { _d('polyline', { points: pts(_C), class: 'rib-edge' }, g); });
ribs.forEach(function (_C) { _d('polyline', { points: pts(_C), class: 'bone rib' }, g); });
 
_d('rect', { x: X0 - P.sternHalf, y: 18, width: 2 * P.sternHalf, height: -18 - P.xiphoid, rx: 7, class: 'bone sternum' }, g);
_d('path', { d: 'M' + (X0 - 9) + ' ' + (-P.xiphoid) + ' L' + X0 + ' ' + (-P.xiphoid + 18) + ' L' + (X0 + 9) + ' ' + (-P.xiphoid) + ' z', class: 'bone sternum' }, g);
 
var cm = [];
for (d = 0; d <= AX; d += 6) cm.push([X0 - d, B.costalMargin(d)]);
_d('polyline', { points: pts(cm.slice().reverse().concat(cm.map(function (p) { return [2 * X0 - p[0], p[1]]; }).slice(1))), class: 'costal' }, g);
 
var _bL = P.pubis, _cn = P.ilium;
_d('rect', { x: X0 - 16, y: -_bL.z[1], width: 32, height: _bL.z[1] - _bL.z[0], rx: 5, class: 'bone sternum' }, g);
[-1, 1].forEach(function (s) {
 
 
var x0 = X0 + s * AX * Math.sin(_cn.deg[0] * DEG), x1 = X0 + s * AX;
_d('polyline', { points: pts([[x0, _cn.z[0]], [x1, _cn.z[1]]]), class: 'bone thin' }, g);
_d('polyline', { points: pts([[x0, _cn.z[0]], [X0 + s * 26, _bL.z[1] - 4]]), class: 'bone thin' }, g);
});
 
_d('line', { x1: X0, y1: -P.xiphoid + 18, x2: X0, y2: -(P.zPubis + 24), class: 'midline' }, g);
_d('circle', { cx: X0, cy: 200, r: 3.5, class: 'navel' }, g);
var _i6 = _d('text', { x: X0 + 8, y: 203, class: 'tag' }, g); _i6.textContent = 'umbilicus';
var _bk = _d('text', { x: X0 + 12, y: -P.xiphoid + 2, class: 'tag' }, g); _bk.textContent = 'xiphoid';
var _ea = _d('text', { x: X0 + 22, y: -_bL.z[1] + 4, class: 'tag' }, g); _ea.textContent = 'pubis';
 
var rl = _d('text', { x: X0 - P.AX + 4, y: 12, class: 'tag side-tag' }, g); rl.textContent = "patient's right";
var _hT = _d('text', { x: X0 + P.AX - 4, y: 12, class: 'tag side-tag', 'text-anchor': 'end' }, g); _hT.textContent = "patient's left";
this.posTag = _d('text', { x: X0 - P.AX + 4, y: -P.zPubis + 24, class: 'tag' }, g);
this.posTag.textContent = '';
};
TorsoUI.prototype.drawOrgans = function () {
var g = this.gOrgans, _bS = _ex();
if (this.organSig === _bS) return;
this.organSig = _bS;
while (g.firstChild) g.removeChild(g.firstChild);
_fM().forEach(function (_b) {
if (_b.front) { if (_b.front.length) _d('polygon', { points: pts(_b.front), class: 'organ ' + _b.cls }, g); }
else _b.ell.forEach(function (E) { if (E) _d('polygon', { points: pts(_fU(E, 40)), class: 'organ ' + _b.cls }, g); });
var c = _b.anchor || (_b.ell && _b.ell[0] && _b.ell[0].c);
if (c && _b.name) { var t = _d('text', { x: c[0], y: -c[2] + (_b.dy || 0), class: 'organ-lbl' + (/ctx/.test(_b.cls) ? ' ctx' : ''), 'text-anchor': 'middle' }, g); t.textContent = _b.name; }
});
};
TorsoUI.prototype.drawWindows = function () {
var self = this, g = this.gWins, X0 = P.X0, AX = P.AX;
this.winEls = {};
TTE.ORDER.forEach(function (w) {
var W = TTE.WINDOWS[w], r;
if (!W.side || W.side === 'front') {
r = _d('rect', { x: W.u[0] - 7, y: -W.v[1] - 7, width: W.u[1] - W.u[0] + 14, height: W.v[1] - W.v[0] + 14, rx: 9, class: 'win', 'data-win': w }, g);
var t = _d('text', { x: W.u[1] + 10, y: -W.v[0] + 18, class: 'win-lbl' }, g);
t.textContent = WIN_LABEL[w];
} else {
var s = W.side === 'right' ? -1 : 1, x = X0 + s * AX;
r = _d('rect', { x: x - (s < 0 ? 0 : 22), y: -W.v[1], width: 22, height: W.v[1] - W.v[0], rx: 7, class: 'win flank', 'data-win': w }, g);
var _bk = _d('text', { x: x - s * 8, y: -W.v[1] - 8, class: 'win-lbl', 'text-anchor': s < 0 ? 'start' : 'end' }, g);
_bk.textContent = WIN_LABEL[w];
}
r.setAttribute('tabindex', '0'); r.setAttribute('role', 'button');
r.setAttribute('aria-label', WIN_LABEL[w] + ' window: tap to put the probe there');
self.winEls[w] = r;
});
};
TorsoUI.prototype.drawProbe = function () {
var g = this.gProbe, R = TTE.PROBE.R, half = TTE.PROBE.fov / 2 * DEG, hl = R * Math.sin(half);
this.aim = _d('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'aim', 'marker-end': 'url(#aimHead)' }, g);
this.gRot = _d('g', {}, g);
this.ring = _d('circle', { cx: 0, cy: 0, r: hl + 9, class: 'ring' }, this.gRot);
this.gFoot = _d('g', {}, this.gRot);
 
 
_d('rect', { x: -hl - 4, y: -14, width: 2 * hl + 8, height: 28, rx: 8, fill: 'transparent', class: 'foot-grab' }, this.gFoot);
_d('rect', { x: -hl, y: -7.5, width: 2 * hl, height: 15, rx: 5, class: 'foot' }, this.gFoot);
_d('line', { x1: -hl + 6, y1: 0, x2: hl - 12, y2: 0, class: 'foot-line' }, this.gFoot);
this.indDot = _d('circle', { cx: hl - 6, cy: 0, r: 2.8, class: 'indicator' }, this.gFoot);
this.knob = _d('circle', { cx: hl + 9, cy: 0, r: 7, class: 'knob' }, this.gFoot);
this.gFoot.setAttribute('tabindex', '0'); this.gFoot.setAttribute('role', 'img');
this.gFoot.setAttribute('aria-label', 'Probe footprint. Drag up and down to slide along the body; drag the knob to rotate.');
this.gOut = _d('g', { class: 'ind-out' }, this.gRot);
_d('circle', { cx: 0, cy: 0, r: 8.5, class: 'ind-ring' }, this.gOut);
this.outDot = _d('circle', { cx: 0, cy: 0, r: 3.4, class: 'ind-fill' }, this.gOut);
this.outX1 = _d('line', { x1: -5.6, y1: -5.6, x2: 5.6, y2: 5.6, class: 'ind-x' }, this.gOut);
this.outX2 = _d('line', { x1: -5.6, y1: 5.6, x2: 5.6, y2: -5.6, class: 'ind-x' }, this.gOut);
this.gOut.style.display = 'none';
this.indLbl = _d('text', { x: 0, y: 0, class: 'tag ind-lbl', 'text-anchor': 'middle' }, g);
this.indNote = _d('text', { x: 0, y: 0, class: 'tag ind-lbl ind-note', 'text-anchor': 'middle' }, g);
};
TorsoUI.prototype.place = function (t, cx, cy) {
var vb = this.vb, x0 = vb[0] + 8, x1 = vb[0] + vb[2] - 8, y1 = vb[1] + vb[3] - 4;
var w = 0;
try { w = t.getComputedTextLength(); } catch (e) { }
var half = w / 2;
t.setAttribute('x', _7(cx, x0 + half, Math.max(x0 + half, x1 - half)).toFixed(1));
t.setAttribute('y', Math.min(cy, y1).toFixed(1));
};
TorsoUI.prototype.update = function (pose) {
var app = this.app, st = app.state, w = app.win, self = this;
if (!pose) pose = TTE.pose(w, st);
var pos = TTE.position();
this.drawOrgans();
Object.keys(this.winEls).forEach(function (k) { self.winEls[k].classList.toggle('active', k === w); });
var s = skin(w, st.u, st.v), x = s ? s.p[0] : st.u;
this.gRot.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + (-st.v).toFixed(1) + ')');
if (pose) {
var _ff = Math.hypot(pose.i[0], pose.i[2]), out = pose.i[1];
var ang = _ff > 1e-6 ? Math.atan2(pose.i[2], pose.i[0]) / DEG : this.lastAng || 0;
this.lastAng = ang;
this.gFoot.setAttribute('transform', 'rotate(' + (-ang).toFixed(1) + ')');
var _ce = Math.abs(out) > _ff;
this.gOut.style.display = _ce ? '' : 'none';
this.indDot.style.opacity = _ce ? 0 : 1;
if (_ce) {
var toward = out > 0;  
this.outDot.style.display = toward ? '' : 'none';
this.outX1.style.display = this.outX2.style.display = toward ? 'none' : '';
this.gOut.setAttribute('aria-label', 'indicator pointing ' + (toward ? 'anteriorly, toward you' : 'posteriorly, away from you'));
}
this.indLbl.textContent = 'indicator → ' + indicatorSay(pose.i);
this.indNote.textContent = _ce ? (out > 0 ? '(toward you, out of this page)' : '(away from you, into this page)') : '';
this.place(this.indLbl, x, -st.v + 34);
this.place(this.indNote, x, -st.v + 47);
var k = 58, _bE = pose.n[0], _bF = pose.n[2];
this.aim.setAttribute('x1', x); this.aim.setAttribute('y1', -st.v);
this.aim.setAttribute('x2', x + _bE * k); this.aim.setAttribute('y2', -(st.v + _bF * k));
this.aim.style.opacity = Math.hypot(_bE, _bF) < 0.08 ? 0 : 1;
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
var _fS = app.pointerLocked && app.pointerLocked() && !app.locked;
if (t === self.knob || t === self.ring) {
if (_fS) return;
var s = skin(app.win, st.u, st.v), cx = s ? s.p[0] : st.u;
drag = { kind: 'rotate', rot0: st.rot, a0: Math.atan2(m.z - st.v, m.x - cx) / DEG, cx: cx };
} else if (self.gFoot.contains(t)) {
if (_fS) return;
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
var a = Math.atan2(m.z - st.v, m.x - drag.cx) / DEG, _g3 = _a1(a - drag.a0);
drag.rot0 = _a1(drag.rot0 + _g3); drag.a0 = a;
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
var svg = this.svg = _d('svg', { viewBox: "-215 -165 430 330", class: "ring-svg", role: 'img', 'aria-label': 'Cross-section of the body at the probe, seen from above' });
host.appendChild(svg);
this.gBody = _d('g', { class: 'body' }, svg);
this.outline = _d('ellipse', { cx: 0, cy: 0, rx: P.AX, ry: P.BY, class: 'skin' }, this.gBody);
this.spine = _d('circle', { cx: 0, cy: 0, r: 20, class: 'bone' }, this.gBody);
var fr = _d('text', { x: 0, y: -P.BY - 14, class: 'tag', 'text-anchor': 'middle' }, this.gBody); fr.textContent = 'front';
var _gL = _d('text', { x: 0, y: P.BY + 26, class: 'tag', 'text-anchor': 'middle' }, this.gBody); _gL.textContent = 'back';
var _iI = _d('text', { x: -P.AX - 36, y: 4, class: 'tag side-tag', 'text-anchor': 'middle' }, this.gBody); _iI.textContent = 'right';
var lt = _d('text', { x: P.AX + 36, y: 4, class: 'tag side-tag', 'text-anchor': 'middle' }, this.gBody); lt.textContent = 'left';
var _bU = _d('text', { x: 0, y: 0, class: 'tag', 'text-anchor': 'middle' }, this.gBody); _bU.textContent = 'spine'; this.spineLbl = _bU;
this.gOrgans = _d('g', { class: 'organs' }, svg);
this.gWins = _d('g', { class: 'windows' }, svg);
this.arcs = {};
var self = this;
TTE.ORDER.forEach(function (w) { self.arcs[w] = _d('path', { d: '', class: 'ring-win', 'data-win': w }, self.gWins); });
this.gProbe = _d('g', { class: 'probe' }, svg);
this.beam = _d('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'aim' }, this.gProbe);
this.ind = _d('line', { x1: 0, y1: 0, x2: 0, y2: 0, class: 'ind-arm', 'marker-end': 'url(#indHead)' }, this.gProbe);
var defs = _d('defs', {}, svg);
var m = _d('marker', { id: 'indHead', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 4.5, markerHeight: 4.5, orient: 'auto-start-reverse' }, defs);
_d('path', { d: 'M0 0 L10 5 L0 10 z', class: 'ind-head' }, m);
this.dot = _d('circle', { cx: 0, cy: 0, r: 9, class: 'ring-dot' }, this.gProbe);
this.indLbl = _d('text', { x: 0, y: 0, class: 'tag ind-lbl', 'text-anchor': 'middle' }, this.gProbe);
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
var _bS = Math.round(v / 3) + '|' + _ex();
if (this.sliceSig === _bS) return;
this.sliceSig = _bS;
var g = this.gOrgans, self = this;
while (g.firstChild) g.removeChild(g.firstChild);
_fM().forEach(function (_b) {
var _bN = _iU(_b.test, v, _b.seed);
if (!_bN) return;
var d = _bN.map(function (q) { var p = self.pt(q[0], q[1]); return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
_d('polygon', { points: d, class: 'organ ' + _b.cls }, g);
var cx = 0, cy = 0;
_bN.forEach(function (q) { cx += q[0]; cy += q[1]; });
var _u = self.pt(cx / _bN.length, cy / _bN.length);
if (!_b.name) return;
var t = _d('text', { x: _u[0].toFixed(1), y: (_u[1] + 5).toFixed(1), class: 'organ-lbl' + (/ctx/.test(_b.cls) ? ' ctx' : ''), 'text-anchor': 'middle' }, g);
t.textContent = _b.name;
});
};
RingUI.prototype.update = function (pose) {
var app = this.app, st = app.state, w = app.win, self = this;
var v = st.v, _aI = skin(w, st.u, v);
 
var ry = B.by(v);
this.outline.setAttribute('ry', ry.toFixed(1));
 
var _I = v < P.sacrumTop ? B.sacrumFront(v) : B.spineFront(v);
var _f8 = -(_I - 20 - P.YC);
this.spine.setAttribute('cy', _f8.toFixed(1));
this.spineLbl.setAttribute('y', (_f8 + 38).toFixed(1));
this.drawSliceOrgans(v);
TTE.ORDER.forEach(function (k) { self.arcs[k].setAttribute('d', self.arcPath(k, v)); self.arcs[k].classList.toggle('active', k === w); });
if (_aI) {
var p = this.pt(_aI.p[0], _aI.p[1]);
this.dot.setAttribute('cx', p[0].toFixed(1)); this.dot.setAttribute('cy', p[1].toFixed(1));
if (pose) {
var L = 70;
this.beam.setAttribute('x1', p[0]); this.beam.setAttribute('y1', p[1]);
this.beam.setAttribute('x2', (p[0] + pose.n[0] * L).toFixed(1));
this.beam.setAttribute('y2', (p[1] - pose.n[1] * L).toFixed(1));
var _dw = pose.i[0], _dx = pose.i[1], _fd = Math.hypot(_dw, _dx);
var A = 52 * _fd;
this.ind.setAttribute('x1', p[0]); this.ind.setAttribute('y1', p[1]);
this.ind.setAttribute('x2', (p[0] + _dw * A).toFixed(1));
this.ind.setAttribute('y2', (p[1] - _dx * A).toFixed(1));
this.ind.style.opacity = _fd < 0.12 ? 0 : 1;
var say = 'indicator → ' + indicatorSay(pose.i);
this.indLbl.textContent = say;
var _hY = p[0] + _dw * (A + 30), _hZ = p[1] - _dx * (A + 30) + 5, _cr = 0;
try { _cr = this.indLbl.getComputedTextLength(); } catch (e) { }
this.indLbl.setAttribute('text-anchor', 'middle');
this.indLbl.setAttribute('x', _7(_hY, -207 + _cr / 2, Math.max(-207 + _cr / 2, 207 - _cr / 2)).toFixed(1));
this.indLbl.setAttribute('y', _7(_hZ, -150, 155).toFixed(1));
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
app.set({ u: _7(P.X0 + P.AX * Math.sin(phi), W.u[0], W.u[1]) });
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
var svg = this.svg = _d('svg', { viewBox: '0 0 100 100', class: 'pad-svg', role: 'slider', 'aria-label': 'Tilt pad: left-right rocks the beam toward the feet or the head, up-down fans the plane', tabindex: '0' });
host.appendChild(svg);
_d('rect', { x: 4, y: 4, width: 92, height: 92, rx: 10, class: 'pad-bg' }, svg);
_d('line', { x1: 50, y1: 8, x2: 50, y2: 92, class: 'pad-axis' }, svg);
_d('line', { x1: 8, y1: 50, x2: 92, y2: 50, class: 'pad-axis' }, svg);
[20, 35, 65, 80].forEach(function (p) {
_d('line', { x1: p, y1: 47, x2: p, y2: 53, class: 'pad-tick' }, svg);
_d('line', { x1: 47, y1: p, x2: 53, y2: p, class: 'pad-tick' }, svg);
});
var _cO = _d('text', { x: 50, y: 15, class: 'pad-lbl', 'text-anchor': 'middle' }, svg); _cO.textContent = 'fan';
var tr = _d('text', { x: 90, y: 46, class: 'pad-lbl', 'text-anchor': 'end' }, svg); tr.textContent = 'rock ▶';
var tl = _d('text', { x: 10, y: 46, class: 'pad-lbl' }, svg); tl.textContent = '◀ rock';
this.dot = _d('circle', { cx: 50, cy: 50, r: 7, class: 'pad-dot' }, svg);
var drag = false;
function from(e) {
var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var p = pt.matrixTransform(svg.getScreenCTM().inverse());
var lim = TTE.WINDOWS[app.win].lim;
app.set({ rock: _7((p.x - 50) / 42, -1, 1) * lim.rock, fan: _7((50 - p.y) / 42, -1, 1) * lim.fan });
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
var svg = this.svg = _d('svg', { viewBox: '0 0 36 100', class: 'gauge-svg', role: 'slider', 'aria-label': 'Press: how hard the probe is pushed in above the pubis', tabindex: '0' });
host.appendChild(svg);
_d('rect', { x: 12, y: 6, width: 12, height: 84, rx: 6, class: 'gauge-bg' }, svg);
this.fill = _d('rect', { x: 12, y: 90, width: 12, height: 0, rx: 6, class: 'gauge-fill' }, svg);
this.handle = _d('rect', { x: 6, y: 84, width: 24, height: 10, rx: 4, class: 'gauge-handle' }, svg);
var drag = false;
function from(e) {
var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var p = pt.matrixTransform(svg.getScreenCTM().inverse());
var W = TTE.WINDOWS[app.win]; if (!W.press) return;
app.set({ press: W.press[0] + _7((90 - p.y) / 84, 0, 1) * (W.press[1] - W.press[0]) });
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
var f = e.shiftKey ? 0.5 : 2, k = e.key, _e0 = true;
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
default: _e0 = false;
}
if (_e0) e.preventDefault();
});
}
Z$.TorsoUI = { TorsoUI: TorsoUI, RingUI: RingUI, TiltPad: TiltPad, PressGauge: PressGauge, keys: keys,
WIN_LABEL: WIN_LABEL, WIN_SHORT: WIN_SHORT, POS_LABEL: POS_LABEL, uForPhi: uForPhi,
indicatorSay: indicatorSay };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$;
var _fk = 'renalsim.profiles.v1', _eF = 'renalsim.current.v1', GUEST = 'guest';
var _he = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
var _aj = null;  
function _c3() { return { created: new Date().toISOString(), acquire: {}, measure: { n: 0, passed: 0, best: null, last: null }, identify: {}, explored: {}, rounds: [] }; }
function _bO() {
try { var s = localStorage.getItem(_fk); return s ? JSON.parse(s) : {}; } catch (e) { return _aj || (_aj = {}); }
}
function _cT(all) {
try { localStorage.setItem(_fk, JSON.stringify(all)); } catch (e) { _aj = all; }
}
function current() { try { return localStorage.getItem(_eF) || GUEST; } catch (e) { return GUEST; } }
function _d5(id) { try { localStorage.setItem(_eF, id); } catch (e) {   } }
var P = {
GUEST: GUEST,
valid: function (email) { return _he.test(String(email || '').trim()); },
id: function () { return current(); },
isGuest: function () { return current() === GUEST; },
list: function () { return Object.keys(_bO()).filter(function (k) { return k !== GUEST; }).sort(); },
data: function () {
var all = _bO(), id = current();
if (!all[id]) { all[id] = _c3(); _cT(all); }
if (!all[id].measure) all[id].measure = { n: 0, passed: 0, best: null, last: null };
return all[id];
},
update: function (_D) {
var all = _bO(), id = current();
if (!all[id]) all[id] = _c3();
_D(all[id]);
_cT(all);
return all[id];
},
signIn: function (email) {
var id = String(email).trim().toLowerCase(), all = _bO();
if (!all[id]) {
all[id] = _c3();
 
if (all[GUEST] && current() === GUEST) { var g = all[GUEST]; all[id] = g; all[id].created = new Date().toISOString(); delete all[GUEST]; }
}
_cT(all); _d5(id);
},
signOut: function () { _d5(GUEST); },
exportJSON: function () {
return JSON.stringify({ app: 'Renal-GU POCUS Simulator', exported: new Date().toISOString(), profile: current(), data: P.data() }, null, 2);
},
erase: function () {
var all = _bO(), id = current();
delete all[id]; _cT(all); _d5(GUEST);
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
(function (_e) {
'use strict';
var Z$ = _e.Z$, FORM = 'view-feedback';
function isLocal() { return _e.location && _e.location.protocol === 'file:'; }
function _hf(p) {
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
return new Promise(function (_m, _iB) {
try { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); _m(); } catch (e) { _iB(e); }
});
}
function submit(p) {
if (isLocal()) return Promise.reject({ reason: 'local', message: 'Sending needs the published site — this copy is running from a file on your computer.' });
return fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: _hf(p) })
.then(function (r) { if (!r.ok) throw 0; return true; })
.catch(function () { throw { reason: 'unavailable', message: 'Could not send right now.' }; });
}
Z$.Feedback = { submit: submit, asText: asText, copy: copy, isLocal: isLocal, FORM: FORM };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$ || (_e.Z$ = {});
var _b9 = Math.PI / 180, _dZ = 180 / Math.PI;
 
function quatFromEuler(alpha, beta, gamma) {
var a = (alpha || 0) * _b9 / 2, b = (beta || 0) * _b9 / 2, g = (gamma || 0) * _b9 / 2;
var _au = Math.cos(a), _aJ = Math.sin(a), cb = Math.cos(b), _A = Math.sin(b), _b6 = Math.cos(g), _cG = Math.sin(g);
return [  
_A * _au * _b6 - cb * _aJ * _cG,
cb * _au * _cG + _A * _aJ * _b6,
cb * _aJ * _b6 + _A * _au * _cG,
cb * _au * _b6 - _A * _aJ * _cG
];
}
 
function adjustForScreen(q, _d3) {
var h = -(_d3 || 0) * _b9 / 2, c = Math.cos(h), s = Math.sin(h);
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
function _gY(x) { return x < -1 ? -1 : x > 1 ? 1 : x; }
 
function decompose(M) {
 
var n = [-M[1], -M[4], -M[7]], i = [M[0], M[3], M[6]];
 
var _bf = [n[0], n[2], -n[1]], _S = [i[0], i[2], -i[1]];
var _di = [_bf[1] * _S[2] - _bf[2] * _S[1], _bf[2] * _S[0] - _bf[0] * _S[2], _bf[0] * _S[1] - _bf[1] * _S[0]];
var fan = Math.asin(_gY(_di[2]));
var rot = Math.atan2(-_di[0], _di[1]);
var _a6 = Math.cos(rot), sr = Math.sin(rot), _I = Math.sin(fan), _gW = Math.cos(fan);
var _bb = [_a6, sr, 0], n2 = [sr * _I, -_a6 * _I, _gW];
var rock = Math.atan2(-(_S[0] * n2[0] + _S[1] * n2[1] + _S[2] * n2[2]),
_S[0] * _bb[0] + _S[1] * _bb[1] + _S[2] * _bb[2]);
return { rot: rot * _dZ, fan: fan * _dZ, rock: rock * _dZ };
}
function Tracker() {
this.q = null; this.M0T = null;
}
Tracker.prototype.feed = function (alpha, beta, gamma, _d3) {
if (alpha == null && beta == null && gamma == null) return;
this.q = adjustForScreen(quatFromEuler(alpha, beta, gamma), _d3);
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
(function (_e) {
'use strict';
var Z$ = _e.Z$ || (_e.Z$ = {});
var _gR = [
'wss://broker.emqx.io:8084/mqtt',
'wss://broker.hivemq.com:8884/mqtt',
'wss://test.mosquitto.org:8081/mqtt'
];
var _cV = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';  
function makeCode(n) {
var s = '', i, A = _cV.length;
if (_e.crypto && _e.crypto.getRandomValues) {
var b = new Uint8Array(n); _e.crypto.getRandomValues(b);
for (i = 0; i < n; i++) s += _cV[b[i] % A];
} else for (i = 0; i < n; i++) s += _cV[Math.floor(Math.random() * A)];
return s;
}
 
function _gp(s) {
var out = [], i, c;
for (i = 0; i < s.length; i++) {
c = s.charCodeAt(i);
if (c < 128) out.push(c);
else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
else out.push(224 | c >> 12, 128 | (c >> 6) & 63, 128 | c & 63);
}
return out;
}
function _cL(s) { var b = _gp(s); return [b.length >> 8, b.length & 255].concat(b); }
function _iC(n) { var out = []; do { var d = n % 128; n = Math.floor(n / 128); out.push(n ? d | 128 : d); } while (n); return out; }
function _bJ(type, body) { return new Uint8Array([type].concat(_iC(body.length)).concat(body)); }
function _cs(url, _ie, _cw, _id) {
var self = this;
this.ok = false; this.closed = false; this.pid = 1;
var ws;
try { ws = new WebSocket(url, 'mqtt'); } catch (e) { setTimeout(_cw, 0); return; }
this.ws = ws;
ws.binaryType = 'arraybuffer';
var _R = new Uint8Array(0);
var _eD = setTimeout(function () { self.close(); _cw(); }, 6000);
ws.onopen = function () {
var body = _cL('MQTT').concat([4, 2, 0, 60]).concat(_cL('pcs-' + makeCode(8).toLowerCase()));
ws.send(_bJ(0x10, body));
};
ws.onclose = ws.onerror = function () { if (self.closed) return; self.closed = true; clearTimeout(_eD); clearInterval(self.ping); _cw(); };
ws.onmessage = function (_t) {
var _dI = new Uint8Array(_R.length + _t.data.byteLength);
_dI.set(_R); _dI.set(new Uint8Array(_t.data), _R.length); _R = _dI;
for (; ;) {  
if (_R.length < 2) return;
var _fF = 1, len = 0, pos = 1, d;
do {
if (pos >= _R.length) return;
d = _R[pos++]; len += (d & 127) * _fF; _fF *= 128;
} while (d & 128);
if (_R.length < pos + len) return;
var type = _R[0] >> 4, body = _R.subarray(pos, pos + len);
_R = _R.slice(pos + len);
if (type === 2) {  
clearTimeout(_eD);
if (body[1] === 0) { self.ok = true; self.ping = setInterval(function () { try { ws.send(_bJ(0xC0, [])); } catch (e) { } }, 25000); _ie(); }
else { self.close(); _cw(); }
} else if (type === 3) {  
var tl = body[0] << 8 | body[1], _aZ = '', i;
for (i = 0; i < tl; i++) _aZ += String.fromCharCode(body[2 + i]);
var _fQ = body.subarray(2 + tl), _an = '';
try { _an = decodeURIComponent(escape(String.fromCharCode.apply(null, _fQ))); } catch (e) { _an = String.fromCharCode.apply(null, _fQ); }
_id(_aZ, _an);
}
}
};
}
_cs.prototype.sub = function (_aZ) {
var body = [this.pid >> 8, this.pid & 255].concat(_cL(_aZ)).concat([0]); this.pid++;
try { this.ws.send(_bJ(0x82, body)); } catch (e) { }
};
_cs.prototype.pub = function (_aZ, text) {
var body = _cL(_aZ).concat(_gp(text));
try { this.ws.send(_bJ(0x30, body)); } catch (e) { }
};
_cs.prototype.close = function () {
this.closed = true; clearInterval(this.ping);
try { this.ws.send(_bJ(0xE0, [])); } catch (e) { }
try { this.ws.close(); } catch (e) { }
};
 
var _f5 = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
function _P(role, code, _ak) {
var self = this;
_ak = _ak || {};
this.code = code;
this.state = 'connecting';
this.onstatus = null; this.onmessage = null;
this._mine = role === 'host' ? '/c2h' : '/h2c';  
this._theirs = role === 'host' ? '/h2c' : '/c2h';
this._base = 'renal1/' + code;  
this._role = role;
this._peerSeen = 0; this._dc = null; this._pc = null; this._mq = null;
this._closed = false;
var brokers = (_ak.brokers || _gR).slice(), _p = 0;
function _gl() {
if (self._closed) return;
if (_p >= brokers.length) { self._set('failed', 'No pairing server reachable — check the internet connection.'); return; }
var url = brokers[_p++];
var _dE = new _cs(url,
function () {  
self._mq = _dE;
_dE.sub(self._base + self._mine);
self._set(role === 'host' ? 'waiting' : 'searching');
if (role === 'join') self._hello();
},
function () {  
if (self._closed) return;
if (self._mq === _dE) { self._mq = null; if (self.state !== 'direct') self._set('connecting'); }
_gl();
},
function (_aZ, _an) { self._recv(_an); });
}
_gl();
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
_P.prototype._set = function (s, d) { this.state = s; if (this.onstatus) try { this.onstatus(s, d); } catch (e) { } };
_P.prototype._hello = function () {
var self = this;
self._raw({ t: 'hello' });
clearInterval(self._helloT);
self._helloT = setInterval(function () {
if (self._closed || self.state === 'relay' || self.state === 'direct') { clearInterval(self._helloT); return; }
self._raw({ t: 'hello' });
}, 2000);
};
_P.prototype._raw = function (_cv) {  
if (this._mq && this._mq.ok) this._mq.pub(this._base + this._theirs, JSON.stringify(_cv));
};
_P.prototype.send = function (_cv) {  
if (this._dc && this._dc.readyState === 'open') { try { this._dc.send(JSON.stringify(_cv)); return; } catch (e) { } }
this._raw(_cv);
};
_P.prototype._alive = function () {
var first = !this._peerSeen;
this._peerSeen = Date.now();
if (first || (this.state !== 'relay' && this.state !== 'direct')) {
this._set('relay');
if (this._role === 'host' && !this._pc) this._offer();
}
};
_P.prototype._recv = function (_an) {
var m; try { m = JSON.parse(_an); } catch (e) { return; }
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
function _eU(_u) {  
return new Promise(function (_m) {
if (_u.iceGatheringState === 'complete') return _m();
var t = setTimeout(_m, 2500);
_u.addEventListener('icegatheringstatechange', function () {
if (_u.iceGatheringState === 'complete') { clearTimeout(t); _m(); }
});
});
}
_P.prototype._wireDc = function (_a7) {
var self = this;
this._dc = _a7;
_a7.onopen = function () { self._set('direct'); };
_a7.onmessage = function (_t) { self._recv(_t.data); };
_a7.onclose = _a7.onerror = function () {
if (self._closed) return;
if (self._dc === _a7) { self._dc = null; if (self.state === 'direct') self._set(self._peerSeen ? 'relay' : (self._role === 'host' ? 'waiting' : 'searching')); }
};
};
_P.prototype._offer = function () {
var self = this;
if (!_e.RTCPeerConnection) return;  
try {
var _u = this._pc = new RTCPeerConnection(_f5);
this._wireDc(_u.createDataChannel('probe'));
_u.createOffer().then(function (_b) { return _u.setLocalDescription(_b); })
.then(function () { return _eU(_u); })
.then(function () { self._raw({ t: 'offer', sdp: _u.localDescription.sdp }); })
.catch(function () { });
} catch (e) { this._pc = null; }
};
_P.prototype._answer = function (sdp) {
var self = this;
if (!_e.RTCPeerConnection) return;
this._teardownRtc();
try {
var _u = this._pc = new RTCPeerConnection(_f5);
_u.ondatachannel = function (_t) { self._wireDc(_t.channel); };
_u.setRemoteDescription({ type: 'offer', sdp: sdp })
.then(function () { return _u.createAnswer(); })
.then(function (a) { return _u.setLocalDescription(a); })
.then(function () { return _eU(_u); })
.then(function () { self._raw({ t: 'answer', sdp: _u.localDescription.sdp }); })
.catch(function () { });
} catch (e) { this._pc = null; }
};
_P.prototype._teardownRtc = function () {
if (this._dc) { try { this._dc.close(); } catch (e) { } this._dc = null; }
if (this._pc) { try { this._pc.close(); } catch (e) { } this._pc = null; }
};
_P.prototype.close = function () {
this._closed = true;
clearInterval(this._hb); clearInterval(this._helloT);
this._teardownRtc();
if (this._mq) this._mq.close();
this._set('closed');
};
Z$.Link = {
host: function (_ak) { return new _P('host', (_ak && _ak.code) || makeCode(5), _ak); },
join: function (code, _ak) { return new _P('join', String(code || '').toUpperCase().replace(/[^A-Z2-9]/g, ''), _ak); },
makeCode: makeCode
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
var Z$ = _e.Z$ || (_e.Z$ = {});
 
var _bV = [null,
[26, 7, 1, 19, 0, 0], [44, 10, 1, 34, 0, 0], [70, 15, 1, 55, 0, 0], [100, 20, 1, 80, 0, 0], [134, 26, 1, 108, 0, 0],
[172, 18, 2, 68, 0, 0], [196, 20, 2, 78, 0, 0], [242, 24, 2, 97, 0, 0], [292, 30, 2, 116, 0, 0], [346, 18, 2, 68, 2, 69]];
var _ek = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
 
var _bu = new Uint8Array(512), _dB = new Uint8Array(256);
(function () {
var x = 1;
for (var i = 0; i < 255; i++) { _bu[i] = x; _dB[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
for (i = 255; i < 512; i++) _bu[i] = _bu[i - 255];
})();
function _eY(a, b) { return a && b ? _bu[_dB[a] + _dB[b]] : 0; }
function _hm(n) {
var p = [1];
for (var i = 0; i < n; i++) {
var q = new Array(p.length + 1).fill(0);
for (var j = 0; j < p.length; j++) { q[j] ^= _eY(p[j], _bu[i]); q[j + 1] ^= p[j]; }
p = q;
}
return p;
}
function rs(data, n) {
var g = _hm(n), _al = new Array(n).fill(0);
for (var i = 0; i < data.length; i++) {
var f = data[i] ^ _al[0];
_al.shift(); _al.push(0);
if (f) for (var j = 0; j < n; j++) _al[j] ^= _eY(g[n - 1 - j], f);
}
return _al;
}
function _gU(text) {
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
var data = _gU(text), v;
for (v = 1; v <= 10; v++) {
var cap = _bV[v][2] * _bV[v][3] + _bV[v][4] * _bV[v][5];
if (cap - 2 >= data.length + (v > 9 ? 1 : 0)) break;  
}
if (v > 10) return null;
var T = _bV[v], _eG = T[2] * T[3] + T[4] * T[5];
 
var _v = [], push = function (_a0, n) { for (var b = n - 1; b >= 0; b--) _v.push((_a0 >> b) & 1); };
push(4, 4); push(data.length, v <= 9 ? 8 : 16);
for (var i = 0; i < data.length; i++) push(data[i], 8);
for (i = 0; i < 4 && _v.length < _eG * 8; i++) _v.push(0);
while (_v.length % 8) _v.push(0);
var _br = [];
for (i = 0; i < _v.length; i += 8) { var _c4 = 0; for (var b = 0; b < 8; b++) _c4 = _c4 << 1 | _v[i + b]; _br.push(_c4); }
for (i = 0; _br.length < _eG; i++) _br.push(i % 2 ? 17 : 236);
 
var _b3 = [], _eL = [], p = 0, _p;
for (_p = 0; _p < T[2]; _p++) { _b3.push(_br.slice(p, p + T[3])); p += T[3]; }
for (_p = 0; _p < T[4]; _p++) { _b3.push(_br.slice(p, p + T[5])); p += T[5]; }
_b3.forEach(function (blk) { _eL.push(rs(blk, T[1])); });
var _d4 = [], _h2 = Math.max(T[3], T[5]);
for (i = 0; i < _h2; i++) _b3.forEach(function (blk) { if (i < blk.length) _d4.push(blk[i]); });
for (i = 0; i < T[1]; i++) _eL.forEach(function (_dh) { _d4.push(_dh[i]); });
var N = 17 + 4 * v;
var m = [], _m = [];  
for (i = 0; i < N; i++) { m.push(new Uint8Array(N)); _m.push(new Uint8Array(N)); }
function set(x, y, _a0) { m[y][x] = _a0 ? 1 : 0; _m[y][x] = 1; }
function _dj(cx, cy) {
for (var dy = -1; dy <= 7; dy++) for (var _c = -1; _c <= 7; _c++) {
var x = cx + _c, y = cy + dy;
if (x < 0 || y < 0 || x >= N || y >= N) continue;
var on = _c >= 0 && _c <= 6 && dy >= 0 && dy <= 6 &&
(_c === 0 || _c === 6 || dy === 0 || dy === 6 || (_c >= 2 && _c <= 4 && dy >= 2 && dy <= 4));
set(x, y, on);
}
}
_dj(0, 0); _dj(N - 7, 0); _dj(0, N - 7);
_ek[v].forEach(function (cy) {
_ek[v].forEach(function (cx) {
if (_m[cy][cx]) return;  
for (var dy = -2; dy <= 2; dy++) for (var _c = -2; _c <= 2; _c++)
set(cx + _c, cy + dy, Math.max(Math.abs(_c), Math.abs(dy)) !== 1);
});
});
for (i = 8; i < N - 8; i++) { if (!_m[6][i]) set(i, 6, i % 2 === 0); if (!_m[i][6]) set(6, i, i % 2 === 0); }
set(8, N - 8, 1);  
 
for (i = 0; i < 9; i++) { if (!_m[8][i]) _m[8][i] = 1; if (!_m[i][8]) _m[i][8] = 1; }
for (i = 0; i < 8; i++) { _m[8][N - 1 - i] = 1; _m[N - 1 - i][8] = 1; }
if (v >= 7) for (i = 0; i < 6; i++) for (var j = 0; j < 3; j++) { _m[i][N - 11 + j] = 1; _m[N - 11 + j][i] = 1; }
 
var _c2 = [];
_d4.forEach(function (c) { for (var b = 7; b >= 0; b--) _c2.push((c >> b) & 1); });
var _bB = 0, col, row, up = true;
for (col = N - 1; col > 0; col -= 2) {
if (col === 6) col--;
for (var r0 = 0; r0 < N; r0++) {
row = up ? N - 1 - r0 : r0;
for (var _J = 0; _J < 2; _J++) {
var x = col - _J;
if (_m[row][x]) continue;
m[row][x] = _bB < _c2.length ? _c2[_bB++] : 0;
}
}
up = !up;
}
 
function _h1(k, x, y) {
switch (k) {
case 0: return (x + y) % 2 === 0; case 1: return y % 2 === 0; case 2: return x % 3 === 0;
case 3: return (x + y) % 3 === 0; case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
case 5: return (x * y) % 2 + (x * y) % 3 === 0; case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
}
}
function _gE(k) {
var out = [];
for (var y = 0; y < N; y++) { out.push(new Uint8Array(N)); for (var x = 0; x < N; x++) out[y][x] = _m[y][x] ? m[y][x] : (m[y][x] ^ (_h1(k, x, y) ? 1 : 0)); }
return out;
}
function _ij(g) {
var s = 0, x, y, _C, dark = 0;
for (y = 0; y < N; y++) {  
for (x = 0, _C = 1; x < N; x++) { dark += g[y][x]; if (x && g[y][x] === g[y][x - 1]) { if (++_C === 5) s += 3; else if (_C > 5) s++; } else _C = 1; }
for (x = 0, _C = 1; x < N; x++) { if (x && g[x][y] === g[x - 1][y]) { if (++_C === 5) s += 3; else if (_C > 5) s++; } else _C = 1; }
}
for (y = 0; y < N - 1; y++) for (x = 0; x < N - 1; x++)
if (g[y][x] === g[y][x + 1] && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 1][x + 1]) s += 3;
var _dM = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], _f2 = _dM.slice().reverse();
for (y = 0; y < N; y++) for (x = 0; x + 11 <= N; x++) {
var a = true, b = true, c = true, d = true;
for (var _N = 0; _N < 11; _N++) {
if (g[y][x + _N] !== _dM[_N]) a = false; if (g[y][x + _N] !== _f2[_N]) b = false;
if (g[x + _N][y] !== _dM[_N]) c = false; if (g[x + _N][y] !== _f2[_N]) d = false;
}
s += 40 * ((a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) + (d ? 1 : 0));
}
var _ih = dark * 100 / (N * N), _g6 = Math.floor(Math.abs(_ih - 50) / 5);
return s + _g6 * 10;
}
var best = null, _ep = 1e9, _c1 = 0;
for (var k = 0; k < 8; k++) { var g = _gE(k), sc = _ij(g); if (sc < _ep) { _ep = sc; best = g; _c1 = k; } }
 
var _cg = (1 << 3 | _c1) << 10, _hn = 0x537;
var r = _cg;
for (i = 14; i >= 10; i--) if (r >> i & 1) r ^= _hn << (i - 10);
_cg = ((_cg | r) ^ 0x5412) & 0x7fff;
function _aT(_bc) { return _cg >> _bc & 1; }
for (i = 0; i < 6; i++) best[8][i] = _aT(14 - i);  
best[8][7] = _aT(8); best[8][8] = _aT(7); best[7][8] = _aT(6);
for (i = 0; i < 6; i++) best[5 - i][8] = _aT(5 - i);
for (i = 0; i < 7; i++) best[N - 1 - i][8] = _aT(14 - i);  
for (i = 0; i < 8; i++) best[8][N - 8 + i] = _aT(7 - i);
best[N - 8][8] = 1;  
if (v >= 7) {  
var _aK = v << 12, _r = _aK;
for (i = 17; i >= 12; i--) if (_r >> i & 1) _r ^= 0x1f25 << (i - 12);
_aK |= _r;
for (i = 0; i < 18; i++) {
var _eq = _aK >> i & 1, _aM = Math.floor(i / 3), _eo = N - 11 + i % 3;
best[_aM][_eo] = _eq; best[_eo][_aM] = _eq;
}
}
return { size: N, version: v, mask: _c1, get: function (x, y) { return best[y][x] === 1; } };
}
function draw(canvas, text, _iv) {
var q = matrix(text);
if (!q) return null;
var px = _iv || 4, _dX = 4, S = (q.size + _dX * 2) * px;
canvas.width = S; canvas.height = S;
var ctx = canvas.getContext('2d');
ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, S, S);
ctx.fillStyle = '#000';
for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++)
if (q.get(x, y)) ctx.fillRect((x + _dX) * px, (y + _dX) * px, px, px);
return q;
}
Z$.QR = { matrix: matrix, draw: draw };
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
if (!_e.document) return;  
var Z$ = _e.Z$, Views = Z$.Views, TTE = Z$.TTE, Echo = Z$.Echo, R = Z$.Renal,
Profile = Z$.Profile, Feedback = Z$.Feedback, V = Z$.V;
function $(id) { return document.getElementById(id); }
function _a8(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function _i0(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }
var POS_LABEL = Z$.TorsoUI.POS_LABEL, WIN_LABEL = Z$.TorsoUI.WIN_LABEL;
var _iR = { ruq: 'right', luq: 'left' };
 
var app = {
win: 'ruq', states: {}, mode: 'explore', imgDepth: TTE.WINDOWS.ruq.depth, labels: true,
interacting: 0, locked: false, anim: null, frozen: null, kside: 'right'
};
TTE.ORDER.forEach(function (w) { app.states[w] = TTE.clampState(w, TTE.WINDOWS[w].home); });
Object.defineProperty(app, 'state', { get: function () { return app.states[app.win]; }, set: function (s) { app.states[app.win] = s; } });
_e.RenalApp = app;
 
var _eK = $('echo'), _hd = _eK.getContext('2d');
var off = document.createElement('canvas'), _fK = off.getContext('2d');
var last = { raster: null, pose: null }, _d0 = 0, _cS = false, _gb = 0;
var _dk = null;  
function _d6(D) { return Math.max(0.5, D / 300); }
function _aH(fine) {
_cS = _cS || !!fine;
if (_d0) return;
_d0 = requestAnimationFrame(function () { _d0 = 0; var f = _cS; _cS = false; _f1(f); });
}
function paint(_q, cx, r) {
_q.width = r.W; _q.height = r.H;
cx.putImageData(new ImageData(Echo.shade(r), r.W, r.H), 0, 0);
}
function _f1(fine) {
_ew();
if (app.frozen) { _aS(); return; }
var pose = TTE.pose(app.win, app.state), D = app.imgDepth;
if (!pose) { $('offTorso').hidden = false; return; }
$('offTorso').hidden = true;
 
 
var r = fine ? Echo.raster(pose, D, _d6(D), { bins: 161, step: 1 })
: Echo.raster(pose, D, D / 130, { bins: 91, step: 1.6 });
paint(off, _fK, r);
last.raster = r; last.pose = pose;
_aS();
readouts(pose);
if (fine) { last.settled = r; _hC(); _i1(pose, D); }
}
var _K = { gen: 0, ms2: null };
app.detail = (function () { try { var d = localStorage.getItem('renalsim.detail'); if (d === 'auto' || d === '2' || d === '4' || d === 'off') return d; } catch (e) { } return 'auto'; })();
function _ew() { _K.gen++; }
function _i1(pose, D) {
if (app.detail === 'off' || app.frozen) return;
var gen = ++_K.gen;
var _hP = app.detail === '2' ? [2] : [2, 4];
var _r = null;  
_f6(0);
function _f6(_bB) {
var F = _hP[_bB];
if (!F || gen !== _K.gen) return;
 
if (F === 4 && app.detail === 'auto' && !(_K.ms2 != null && _K.ms2 < 500)) return;
var r = Echo.rasterBegin(pose, D, _d6(D) / F, { bins: 161 * F, step: 1, keepBins: true });
var img = new Uint8ClampedArray(r.W * r.H * 4);
var j = 0, _cy = 0, _gK = Math.max(4, Math.round(r.H / 48)), _cN = performance.now();
(function slice() {
if (gen !== _K.gen) return;
var _ja = performance.now();
while (_cy < 2 && performance.now() - _ja < 12) {
var _H = Math.min(r.H, j + _gK);
if (_cy === 0) { if (F === 4 && _r) Echo.rasterRefineRows(r, _r, j, _H); else Echo.rasterRows(r, j, _H); }
else Echo.shadeRows(r, img, j, _H, 1, { noiseGrid: F });
j = _H;
if (j >= r.H) { _cy++; j = 0; }
}
if (_cy < 2) { setTimeout(slice, 0); return; }
if (gen !== _K.gen || app.frozen) return;
if (F === 2) { _K.ms2 = performance.now() - _cN; _r = r; }
app.hdLast = { W: r.W, H: r.H, F: F, ms: Math.round(performance.now() - _cN) };
off.width = r.W; off.height = r.H;
_fK.putImageData(new ImageData(img, r.W, r.H), 0, 0);
last.raster = r;
_aS();
_f6(_bB + 1);
})();
}
}
app.setDetail = function (d) {
if (d !== 'auto' && d !== '2' && d !== '4' && d !== 'off') return;
app.detail = d;
try { localStorage.setItem('renalsim.detail', d); } catch (e) {   }
var lbl = { auto: 'Auto', 2: 'High', 4: 'Max', off: 'Off' };
var b = $('btnDetail'); if (b) { b.textContent = 'Detail: ' + lbl[d]; b.setAttribute('aria-pressed', d !== 'off'); }
if (!app.frozen) _aH(true);
};
function _hi(_q) {
var dpr = _e.devicePixelRatio || 1, w = _q.clientWidth, h = _q.clientHeight;
if (_q.width !== Math.round(w * dpr) || _q.height !== Math.round(h * dpr)) { _q.width = Math.round(w * dpr); _q.height = Math.round(h * dpr); }
return { w: w, h: h, dpr: dpr };
}
 
function _io(r, W, _L) {
var top = 22, bot = 28, _bh = r.R || 0, half = r.half || Math.PI / 4, yTop = r.yTop || 0;
var _jh = 2 * (_bh + r.D) * Math.sin(half), _hv = _bh + r.D - yTop;
var s = Math.min((W - 66) / _jh, (_L - top - bot) / _hv);
return { ax: W / 2, ay: top - yTop * s, s: s, R: _bh, half: half, yTop: yTop, D: r.D, top: top };
}
function _eI(ctx, img, r, W, _L) {
var g = _io(r, W, _L), ax = g.ax, ay = g.ay, s = g.s, halfW = r.W * r.px / 2;
_dk = g;
ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
ctx.drawImage(img, ax - halfW * s, ay + g.yTop * s, r.W * r.px * s, r.H * r.px * s);
var _ic = Echo.outline(r, 40);
ctx.strokeStyle = 'rgba(160,170,180,.28)'; ctx.lineWidth = 1;
ctx.beginPath(); _ic.forEach(function (q, k) { if (k) ctx.lineTo(ax + q[0] * s, ay + q[1] * s); else ctx.moveTo(ax + q[0] * s, ay + q[1] * s); }); ctx.closePath(); ctx.stroke();
var sx = Math.min(W - 28, ax + (g.R + g.D) * Math.sin(g.half) * s + 10);
ctx.fillStyle = '#8a929c'; ctx.font = '10px ui-monospace, Menlo, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
for (var cm = 0; cm * 10 <= g.D; cm++) {
var y = ay + (g.R + cm * 10) * s, major = cm % 5 === 0;
ctx.fillRect(sx, y - 0.5, major ? 8 : 4, major ? 1.5 : 1);
if (major && cm) ctx.fillText(cm, sx + 10, y);
}
 
var side = TTE.convention() === 'cardiac' ? 1 : -1, an = g.half * 0.8, _w = g.R + g.D * 0.06;
ctx.fillStyle = '#f2ae2e';
ctx.beginPath(); ctx.arc(ax + side * (Math.sin(an) * _w * s + 8), ay + Math.cos(an) * _w * s + 4, 4.5, 0, Math.PI * 2); ctx.fill();
if (app.labels) {
var _hO = Echo.labels(r, 0.8);
ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
_hO.forEach(function (l) {
var x = ax + l.x * s, _bn = ay + l.y * s;
ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(l.name, x, _bn);
ctx.fillStyle = '#9fe3ff'; ctx.fillText(l.name, x, _bn);
});
}
}
function _aS() {
var r = app.frozen ? app.frozen.raster : last.raster; if (!r) return;
var img = app.frozen ? app.frozen.canvas : off;
var c = _hi(_eK), ctx = _hd;
if (c.w < 80 || c.h < 90) return;  
ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, c.w, c.h);
_eI(ctx, img, r, c.w, c.h);
}
function _hk(f) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? '↺ ' : '↻ ') + Math.abs(f).toFixed(0) + '°'; }
function _hE(i) { return Z$.TorsoUI.indicatorSay(i, true); }
function _eR(f, pos, _h8) { return Math.abs(f) < 0.5 ? '0°' : (f > 0 ? pos : _h8) + ' ' + Math.abs(f).toFixed(0) + '°'; }
function readouts(pose) {
var s = app.state, W = TTE.WINDOWS[app.win];
var flank = W.side && W.side !== 'front';
$('roPos').textContent = flank
? (s.u >= 0 ? '+' : '') + Math.round(s.u) + ' fwd · ' + Math.round(-s.v - 62) + ' ↓xiph'
: Math.round(s.u - Z$.Body.P.X0) + ' · ' + Math.round(-s.v - 62) + ' ↓xiph';
$('roPos').title = flank
? Math.round(Math.abs(s.u)) + ' mm ' + (s.u >= 0 ? 'in front of' : 'behind') + ' the window centre line, ' + Math.round(-s.v - 62) + ' mm below the xiphoid'
: Math.round(s.u - Z$.Body.P.X0) + ' mm from the midline, ' + Math.round(-s.v - 62) + ' mm below the xiphoid';
$('roInd').textContent = pose ? _hE(pose.i) : '—';
$('roRot').textContent = _hk(s.rot);
$('roFan').textContent = _eR(s.fan, '+', '−');
$('roRock').textContent = _eR(s.rock, '▲ head', '▼ feet');
$('roPress').textContent = Math.round(s.press || 0) + ' mm';
$('roPressWrap').hidden = !W.press;
$('scrPos').textContent = POS_LABEL[TTE.position()] + ' · ' + WIN_LABEL[app.win];
$('scrImgDepth').textContent = (app.imgDepth / 10).toFixed(0) + ' cm';
$('scrConv').textContent = TTE.convention() === 'cardiac' ? 'indicator right ▶' : '◀ indicator left';
$('scrCase').textContent = _gV();
torso.update(pose);
}
 
var _hS = function (mm) { var L = R.K.LENGTH; for (var k in L) if (L[k] === mm) return k; return null; };
var _g1 = function (mm) { var C = R.K.CORTEX; for (var k in C) if (C[k] === mm) return k; return null; };
var _eO = { none: '', cyst: 'simple cyst', complex: 'complex cyst', parapelvic: 'parapelvic cyst', mass: 'mass', erp: 'extra-renal pelvis',
stone: 'stone', vessels: 'dilated hilar vessels', prominent: 'prominent pyramids' };
function _fq(k) {
var _v = [];
_v.push(k.hydro === 'none' ? 'no hydronephrosis' : k.hydro + ' hydronephrosis');
_v.push(k.length + ' mm');
_v.push('cortex ' + k.cortex + ' mm');
if (k.echo === 'increased') _v.push('bright cortex');
if (k.extra && k.extra !== 'none') _v.push(_eO[k.extra] || k.extra);
return _v.join(', ');
}
function _fo(k) {
var n = k.hydro === 'none' ? '' : k.hydro + ' hydro';
var chronic = (k.length < R.K.LENGTH.normal || k.cortex < R.K.CORTEX.normal || k.echo === 'increased') ? 'chronic' : '';
var x = k.extra && k.extra !== 'none' ? (_eO[k.extra] || k.extra) : '';
return [n, chronic, x].filter(Boolean).join(', ') || 'normal';
}
function _gN() {
var c = R.getCase(), b = R.bladder(), _B = R.K.BLADDER.shapes[b.shape];
return 'bladder ' + b.mL + ' mL (' + c.bladder.volume + '), ' + _B.name + ' shape, ' + (b.foley ? 'Foley balloon in place' : 'no Foley') +
(b.contents === 'clot' ? ', echodensity in the lumen' : '') + ', wall ' + b.wall + ' mm';
}
function _c7() {
var c = R.getCase();
return 'Right kidney: ' + _fq(c.right) + '. Left kidney: ' + _fq(c.left) + '. ' +
_gN().replace(/^b/, 'B') + '. ' + (c.sex === 'm' ? 'Male.' : 'Female.');
}
function _gV() {
var c = R.getCase(), b = R.bladder();
return 'R ' + _fo(c.right) + ' · L ' + _fo(c.left) + ' · bladder ' + b.mL + ' mL' + (b.foley ? ' + Foley' : '') + ' · ' + (c.sex === 'm' ? 'male' : 'female');
}
app.caseLine = _c7;
 
var torso = new Z$.TorsoUI.TorsoUI($('torsoHost'), app);
torso.ringUI = new Z$.TorsoUI.RingUI($('ringHost'), app);
torso.pad = new Z$.TorsoUI.TiltPad($('padHost'), app);
torso.gauge = new Z$.TorsoUI.PressGauge($('gaugeHost'), app);
function _a1(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
app.nudge = function (k, dv) {
if (app.locked) return;
var _b = {}; _b[k] = (app.state[k] || 0) + dv; app.set(_b);
};
app.set = function (_bK, _iM) {
if (app.locked) return;
_c5();
var s = Object.assign({}, app.state, _bK);
if (_bK.rot != null) s.rot = _a1(s.rot);
app.state = TTE.clampState(app.win, s);
_aQ();
if (_iM) app.settleSoon();
};
app.setWindow = function (w, _bK) {
if (app.locked || !TTE.WINDOWS[w]) return;
var _gX = w !== app.win;
app.win = w;
if (_bK) app.states[w] = TTE.clampState(w, Object.assign({}, app.states[w], _bK));
app.imgDepth = TTE.WINDOWS[w].depth;
_eh();
_eT();
if (_gX && phone.session) _dQ();
_aQ(); app.settleSoon();
};
function _eh() {
document.querySelectorAll('#winSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-win') === app.win); });
$('winHint').textContent = TTE.WINDOWS[app.win].hint;
}
app.setConvention = function (c) {
TTE.setConvention(c);
try { localStorage.setItem('renalsim.convention', TTE.convention()); } catch (e) {   }
document.querySelectorAll('#convSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-conv') === TTE.convention()); });
if (app.frozen) unfreeze();
_aH(true);
};
app.beginInteraction = function () { app.interacting++; };
app.endInteraction = function () { app.interacting = Math.max(0, app.interacting - 1); app.settleSoon(); };
app.settleSoon = function () { clearTimeout(_gb); _gb = setTimeout(settled, 150); };
app.resetProbe = function () { if (app.locked) return; app.set(Object.assign({}, TTE.WINDOWS[app.win].home), true); };
app.toggleLabels = function () { _ga(!app.labels); _aS(); };
function _aQ() {
_aH(false);
app.settleSoon();
}
function settled() {
if (app.interacting || app.anim) return;
_aH(true);
setTimeout(_go, 0);
}
function _c5() { if (app.anim) { cancelAnimationFrame(app.anim.raf); app.anim = null; $('sweepCaption').textContent = ''; } }
function _el(target, ms, _cc, tick) {
_c5();
var from = Object.assign({}, app.state), _cN = performance.now(), a = { raf: 0 }, w = app.win;
if (target.rot != null) { var d = _a1(target.rot - from.rot); target = Object.assign({}, target, { rot: from.rot + d }); }
app.anim = a;
function step(now) {
if (app.anim !== a) return;
var f = Math.min(1, (now - _cN) / ms), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, s = {};
for (var k in from) s[k] = from[k] + ((target[k] == null ? from[k] : target[k]) - from[k]) * e;
s.rot = _a1(s.rot);
app.states[w] = TTE.clampState(w, s);
_f1(false);
if (tick) tick(f);
if (f < 1) a.raf = requestAnimationFrame(step);
else { app.anim = null; _aH(true); _go(); if (_cc) _cc(); }
}
a.raf = requestAnimationFrame(step);
}
 
function goToView(id, ms, _cc) {
var v = Views.BY[id], c = Views.canon(id); if (!c) return;
if (app.frozen) unfreeze();
if (v.window !== app.win) { app.win = v.window; _eh(); _eT(); if (phone.session) _dQ(); }
app.imgDepth = v.scoreDepth;
_el(c.state, ms || 1500, _cc);
}
app.goToView = goToView;
 
document.querySelectorAll('#winSeg button').forEach(function (b) { b.onclick = function () { app.setWindow(b.getAttribute('data-win')); }; });
document.querySelectorAll('#convSeg button').forEach(function (b) { b.onclick = function () { app.setConvention(b.getAttribute('data-conv')); }; });
app.nudgeDepth = function (dv) {
if (app.frozen) unfreeze();
var _eH = TTE.WINDOWS[app.win].depthRange || [80, 240];
var d = Math.max(_eH[0], Math.min(_eH[1], app.imgDepth + dv));
if (d === app.imgDepth) return;
app.imgDepth = d; $('scrImgDepth').textContent = (d / 10).toFixed(0) + ' cm';
_aH(true);
};
$('btnDepthMinus').onclick = function () { app.nudgeDepth(-10); };
$('btnDepthPlus').onclick = function () { app.nudgeDepth(10); };
$('btnFreezeAny').onclick = function () { _gj(); };
$('btnSave').onclick = function () { saveImage(); };
$('btnLabels').onclick = function () { app.toggleLabels(); };
$('btnDetail').onclick = function () {
var next = { auto: '2', 2: '4', 4: 'off', off: 'auto' };
app.setDetail(next[app.detail] || 'auto');
};
app.setDetail(app.detail);  
$('btnResetProbe').onclick = function () { app.resetProbe(); };
function _ga(on) { app.labels = on; $('btnLabels').setAttribute('aria-pressed', on); }
function _eT() { var s = _iR[app.win]; if (s && s !== app.kside) { app.kside = s; _cE(); } }
app.setKidneySide = function (s) { if (s !== 'right' && s !== 'left') return; app.kside = s; _cE(); };
function press(_bR, _c0, _a0) {
document.querySelectorAll(_bR + ' button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute(_c0) === String(_a0)); });
}
function _cE() {
var c = R.getCase(), k = c[app.kside];
press('#kSideSeg', 'data-kside', app.kside);
$('kidneyHead').textContent = app.kside === 'right' ? 'Right kidney' : 'Left kidney';
press('#hydroSeg', 'data-hydro', k.hydro);
press('#sizeSeg', 'data-size', _hS(k.length));
press('#cortexSeg', 'data-cortex', _g1(k.cortex));
press('#echoSeg', 'data-echo', k.echo);
press('#extraSeg', 'data-extra', k.extra);
press('#volSeg', 'data-vol', c.bladder.volume);
press('#shapeSeg', 'data-shape', c.bladder.shape);
press('#foleySeg', 'data-foley', c.bladder.foley);
press('#contentsSeg', 'data-contents', c.bladder.contents);
press('#wallSeg', 'data-wall', c.bladder.wall);
press('#sexSeg', 'data-sex', c.sex);
$('caseLine').textContent = _c7();
}
function _bY() {
_cE();
if (app.frozen) unfreeze();
_aQ();
}
function setKidney(_b) { R.kidneyPreset(app.kside, _b); _bY(); }
function setBladder(_b) { R.setCase({ bladder: _b }); _bY(); }
app.setKidney = setKidney; app.setBladder = setBladder;
app.setSex = function (s) { R.setCase({ sex: s }); _bY(); };
function _Q(_bR, _c0, _D) { document.querySelectorAll(_bR + ' button').forEach(function (b) { b.onclick = function () { _D(b.getAttribute(_c0)); }; }); }
_Q('#kSideSeg', 'data-kside', app.setKidneySide);
_Q('#hydroSeg', 'data-hydro', function (v) { setKidney({ hydro: v }); });
_Q('#sizeSeg', 'data-size', function (v) { setKidney({ length: v }); });
_Q('#cortexSeg', 'data-cortex', function (v) { setKidney({ cortex: v }); });
_Q('#echoSeg', 'data-echo', function (v) { setKidney({ echo: v }); });
_Q('#extraSeg', 'data-extra', function (v) { setKidney({ extra: v }); });
_Q('#volSeg', 'data-vol', function (v) { setBladder({ volume: v }); });
_Q('#shapeSeg', 'data-shape', function (v) { setBladder({ shape: v }); });
_Q('#foleySeg', 'data-foley', function (v) { setBladder({ foley: v }); });
_Q('#contentsSeg', 'data-contents', function (v) { setBladder({ contents: v }); });
_Q('#wallSeg', 'data-wall', function (v) { setBladder({ wall: v }); });
_Q('#sexSeg', 'data-sex', app.setSex);
$('btnCaseReset').onclick = function () {
var N = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
R.kidneyPreset('right', N); R.kidneyPreset('left', N);
R.setCase({ bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' } });
_bY();
};
 
function _go() {
var _m = Views.nearest(app.win, app.state), v = _m.view, name, teach, stars = '';
if (v) { name = v.name; teach = v.teach; stars = _i0(_m.quality); }
else { name = 'No standard view'; teach = _m.closest ? 'Closest: ' + _m.closest.name + ' — ' + _m.closest.how : ''; }
$('nearName').textContent = name;
$('nearStars').textContent = stars;
$('nearTeach').textContent = teach;
$('scrNearest').innerHTML = v ? '<span class="nv">≈ ' + _a8(v.short) + ' ' + stars + '</span>' : '<span class="nv none">no standard view</span>';
if (v) Profile.update(function (d) { d.explored[v.id] = true; });
_iL(v);
}
function _hC() {
var r = last.settled || last.raster; if (!r) return;
var _n = Echo.areas(r), W = TTE.WINDOWS[app.win], tot = 0, k;
for (k in _n) tot += _n[k];
var _B = tot ? Math.round(100 * (_n.SHADOW || 0) / tot) : 0, parts = [];
if (W.side === 'right' || W.side === 'left') {
var pre = W.side === 'right' ? 'RK' : 'LK', _fl = 0;
for (k in _n) if ((k === pre + 'ID' || k.indexOf(pre + '_') === 0) && k !== pre + '_VEIN') _fl += _n[k];
parts.push((W.side === 'right' ? 'right' : 'left') + ' kidney ' + _fl.toFixed(1) + ' cm²');
if (_n[pre + '_CAV']) parts.push('collecting system ' + _n[pre + '_CAV'].toFixed(1) + ' cm²');
} else {
var bl = (_n.BLADDER || 0) + (_n.BL_NECK || 0);
parts.push(bl ? 'bladder ' + bl.toFixed(1) + ' cm²' : 'no bladder in this image');
if (R.bladder().foley) parts.push(_n.FOLEY ? 'Foley balloon ' + _n.FOLEY.toFixed(1) + ' cm²' : 'the balloon is not in this plane — sweep to find it');
}
parts.push(_B + ' % of the frame in shadow');
$('imgLine').innerHTML = '<b>In this image:</b> ' + _a8(parts.join(' · '));
}
(function () {
var _bR = $('gotoSelect');
Views.PLANES.forEach(function (p) {
var v = Views.forCase(p); if (!v) return;
var _b = document.createElement('option'); _b.value = p; _b.textContent = v.name; _bR.appendChild(_b);
});
})();
$('btnGoto').onclick = function () {
var v = Views.forCase($('gotoSelect').value);
if (v) goToView(v.id, 1500);
};
function caption(t) { $('sweepCaption').textContent = t; }
function _ez(ids, _hJ, _ig, gap) {
caption(_hJ);
(function next(i) {
if (i >= ids.length) { caption(_ig); return; }
goToView(ids[i], i ? (gap || 2200) : 900, function () { setTimeout(function () { next(i + 1); }, 550); });
})(0);
}
var _i3 = {
exam: function () { _ez(Views.PLANES.slice(), 'The six views, in order: each kidney in long and short axis, then the bladder in two planes…', 'That is the exam: right kidney, left kidney, then the bladder in two planes.'); },
turn: function () { _ez(['rk-long', 'rk-short'], 'Right kidney, long axis — now rotating a quarter turn to the short axis…', 'From the long axis a quarter turn gives the short axis through the hilum.', 2600); },
balloon: function () {
var foley = R.bladder().foley, st = Views.canon('bl-trans').state;
caption(foley ? 'Bladder, transverse — now sweeping down toward the bladder floor, where the balloon sits…' : 'This case has no Foley. Sweeping down toward the bladder floor anyway…');
goToView('bl-trans', 900, function () {
var sw = Views.sweepFor('bl-trans', st, foley ? ['FOLEY'] : []);
if (!sw) { caption('No sweep from the transverse view reaches the balloon in this case.'); return; }
_el(Object.assign({}, app.state, sw.state), 2600, function () {
caption(foley ? 'The balloon: the plane now catches it, at the bladder floor.' : 'The bladder floor — with a Foley in place, the balloon would sit here.');
});
});
}
};
document.querySelectorAll('[data-sweep]').forEach(function (b) { b.onclick = function () { var f = _i3[b.getAttribute('data-sweep')]; if (f) f(); }; });
app.keyFreeze = function () { _gj(); };
function _gj() { if (app.frozen) unfreeze(); else freeze(); }
function _iK(a, b) {
return Math.abs(a.tip[0] - b.tip[0]) + Math.abs(a.tip[1] - b.tip[1]) + Math.abs(a.tip[2] - b.tip[2]) < 1e-6 &&
Math.abs(a.n[0] - b.n[0]) + Math.abs(a.n[1] - b.n[1]) + Math.abs(a.n[2] - b.n[2]) +
Math.abs(a.L[0] - b.L[0]) + Math.abs(a.L[1] - b.L[1]) + Math.abs(a.L[2] - b.L[2]) < 1e-9;
}
function freeze() {
if (!last.raster) return;
_c5(); _ew();
var pose = TTE.pose(app.win, app.state), D = app.imgDepth, _fW = _d6(D), r, _q;
if (!pose) return;
if (last.raster.px <= _fW + 1e-9 && last.raster.D === D && last.pose && _iK(last.pose, pose)) {
r = last.raster; _q = document.createElement('canvas'); _q.width = off.width; _q.height = off.height; _q.getContext('2d').drawImage(off, 0, 0);
} else {
r = Echo.raster(pose, D, _fW, { bins: 161, step: 1 });
_q = document.createElement('canvas'); paint(_q, _q.getContext('2d'), r);
}
app.frozen = { raster: r, canvas: _q, pose: pose, position: TTE.position(), state: Object.assign({}, app.state), depth: D, win: app.win, mode: app.mode };
app.locked = true;
$('freezeTag').hidden = false;
$('btnFreezeAny').textContent = 'Unfreeze'; $('btnFreezeAny').setAttribute('aria-pressed', 'true');
_aS();
}
function unfreeze() {
app.frozen = null; app.locked = false;
$('freezeTag').hidden = true;
$('btnFreezeAny').textContent = 'Freeze'; $('btnFreezeAny').setAttribute('aria-pressed', 'false');
_aH(true);
}
app.freeze = freeze; app.unfreeze = unfreeze;
function saveImage() {
var r = app.frozen ? app.frozen.raster : last.raster; if (!r) return;
var W = 1200, _L = 900, top = 34, bot = 30, S = 2;
var _q = document.createElement('canvas'); _q.width = W * S; _q.height = (_L + top + bot) * S;
var ctx = _q.getContext('2d'); ctx.setTransform(S, 0, 0, S, 0, 0);
ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, _L + top + bot);
ctx.save(); ctx.translate(0, top);
var keep = _dk;
_eI(ctx, app.frozen ? app.frozen.canvas : off, r, W, _L);
_dk = keep;  
ctx.restore();
var _fC = '600 15px ui-monospace, Menlo, monospace';
ctx.font = _fC; ctx.textBaseline = 'middle';
ctx.fillStyle = '#f2ae2e'; ctx.textAlign = 'left'; ctx.fillText($('scrPos').textContent, 14, 12);
ctx.fillStyle = '#9aa3ad'; ctx.font = '13px ui-monospace, Menlo, monospace'; ctx.fillText($('scrCase').textContent, 14, 26);
ctx.textAlign = 'right'; ctx.fillStyle = '#e6e8eb'; ctx.font = _fC; ctx.fillText($('scrConv').textContent, W - 14, 12);
ctx.font = '13px ui-monospace, Menlo, monospace'; ctx.fillStyle = '#9aa3ad';
ctx.fillText('depth ' + $('scrImgDepth').textContent + (app.frozen ? ' · frozen' : ''), W - 14, 26);
var y = _L + top + bot / 2, near = $('scrNearest').textContent.trim();
ctx.textAlign = 'left'; ctx.fillStyle = '#9fe3ff'; ctx.fillText(near, 14, y);
ctx.textAlign = 'right'; ctx.fillStyle = '#6f7780'; ctx.font = '12px system-ui, sans-serif';
ctx.fillText('Renal-GU POCUS Simulator · teaching model, not a diagnostic image · © 2026 POCUS Bedside Simulator contributors', W - 14, y);
var _bj = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
var name = 'renal-sim-' + app.mode + '-' + app.win + '-' + _bj.getFullYear() + pad(_bj.getMonth() + 1) + pad(_bj.getDate()) +
'-' + pad(_bj.getHours()) + pad(_bj.getMinutes()) + pad(_bj.getSeconds()) + '.png';
app.lastSaved = name;  
_q.toBlob(function (blob) {
if (!blob) return;
var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}, 'image/png');
}
app.saveImage = saveImage;
 
var _bv = null, _hQ = '';
function _iL(v) { _bv = v; $('fbView').textContent = v ? v.short : 'this image'; }
function _g5(st) {
var W = TTE.WINDOWS[app.win], _v = [];
_v.push(W.side && W.side !== 'front'
? 'footprint ' + Math.round(st.u) + ' mm ' + (st.u >= 0 ? 'in front of' : 'behind') + ' the ' + WIN_LABEL[app.win].toLowerCase() + ' centre line, ' + Math.round(-st.v - 62) + ' mm below the xiphoid'
: 'footprint ' + Math.round(st.u - Z$.Body.P.X0) + ' mm from the midline, ' + Math.round(-st.v - 62) + ' mm below the xiphoid');
_v.push('rotated ' + Math.round(st.rot) + '°');
_v.push(Math.abs(st.fan) < 3 ? 'no fan' : 'fanned ' + Math.round(st.fan) + '°');
_v.push(Math.abs(st.rock) < 3 ? 'no rock' : 'rocked ' + Math.round(st.rock) + '° toward the ' + (st.rock > 0 ? 'head' : 'feet'));
if (W.press) _v.push('pressed ' + Math.round(st.press || 0) + ' mm');
return _v.join(', ');
}
$('btnFb').onclick = function () {
var f = $('fbForm'), open = f.hidden; f.hidden = !open; this.setAttribute('aria-expanded', open);
if (open) { $('fbStatus').hidden = true; $('btnFbCopy').hidden = true; $('fbText').focus(); }
};
function _eP() {
return { viewId: _bv ? _bv.id : 'free-explore', viewName: _bv ? _bv.name : 'Free explore', mode: app.mode,
probeState: TTE.position() + ', ' + WIN_LABEL[app.win] + ', ' + _g5(app.state) + ', image depth ' + app.imgDepth + ' mm, ' +
TTE.convention() + ' orientation, case: ' + _c7(),
result: _hQ, profile: Profile.isGuest() ? 'guest' : 'signed-in', comment: $('fbText').value.trim() };
}
$('fbForm').onsubmit = function (e) {
e.preventDefault();
var p = _eP(), st = $('fbStatus');
if (!p.comment) { st.textContent = 'Write something first.'; st.hidden = false; return; }
$('btnFbSend').disabled = true; st.textContent = 'Sending…'; st.hidden = false;
Feedback.submit(p).then(function () {
st.textContent = 'Thank you — sent to the author.'; $('fbText').value = '';
setTimeout(function () { $('fbForm').hidden = true; $('btnFb').setAttribute('aria-expanded', false); }, 1800);
}, function (_hg) {
st.textContent = _hg.message + ' You can copy the comment instead.'; $('btnFbCopy').hidden = false;
}).then(function () { $('btnFbSend').disabled = false; });
};
$('btnFbCopy').onclick = function () {
Feedback.copy(Feedback.asText(_eP())).then(
function () { $('fbStatus').textContent = 'Copied to the clipboard with the view reference.'; },
function () { $('fbStatus').textContent = 'Copy failed — select the text and copy it manually.'; });
};
 
function _bX() {
var b = $('btnUser'), d = Profile.data();
$('userLabel').textContent = Profile.isGuest() ? 'Guest · sign in' : Profile.id();
b.classList.toggle('signed', !Profile.isGuest());
var seen = Views.LIST.filter(function (v) { return d.explored[v.id]; }).length;
b.title = 'Seen ' + seen + ' of ' + Views.LIST.length + ' standard views';
}
function _dJ(id) { var m = $(id); m.hidden = false; var f = m.querySelector('input, button'); if (f) f.focus(); }
function _c9() { document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; }); }
document.querySelectorAll('.modal').forEach(function (m) {
m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) _c9(); });
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') _c9(); });
$('btnHelp').onclick = function () { _dJ('helpModal'); };
$('btnUser').onclick = function () { _bP(); _dJ('userModal'); };
function _bP() {
$('eraseConfirm').hidden = true;
$('signinMsg').textContent = Profile.isGuest() ? 'You are working as a guest.' : 'Signed in as ' + Profile.id() + '.';
var list = Profile.list(), h = '';
if (list.length) h = '<span class="small muted">Profiles on this device:</span> ' + list.map(function (p) { return '<button data-p="' + _a8(p) + '" class="' + (p === Profile.id() ? 'on' : '') + '">' + _a8(p) + '</button>'; }).join('');
$('profileList').innerHTML = h;
$('profileList').querySelectorAll('button').forEach(function (b) { b.onclick = function () { Profile.signIn(b.getAttribute('data-p')); _bP(); _bX(); }; });
var d = Profile.data(), rows = Views.LIST.map(function (v) {
return '<tr><td>' + _a8(v.name) + '</td><td>' + (d.explored[v.id] ? '✓ seen' : '—') + '</td></tr>';
}).join('');
$('progressTable').innerHTML = '<table><thead><tr><th>Standard view</th><th>Explored</th></tr></thead><tbody>' + rows + '</tbody></table>';
$('btnErase').disabled = false;
}
$('signinForm').onsubmit = function (e) {
e.preventDefault();
var v = $('emailInput').value;
if (!Profile.valid(v)) { $('signinMsg').textContent = 'That does not look like an email address.'; return; }
Profile.signIn(v); $('emailInput').value = ''; _bP(); _bX();
};
$('btnSignOut').onclick = function () { Profile.signOut(); _bP(); _bX(); };
$('btnExport').onclick = function () {
var blob = new Blob([Profile.exportJSON()], { type: 'application/json' }), a = document.createElement('a');
a.href = URL.createObjectURL(blob); a.download = 'renal-simulator-progress-' + Profile.id().replace(/[^a-z0-9]+/gi, '_') + '.json';
document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
$('btnErase').onclick = function () { $('eraseWho').textContent = Profile.isGuest() ? 'the guest profile' : Profile.id(); $('eraseConfirm').hidden = false; };
$('btnEraseNo').onclick = function () { $('eraseConfirm').hidden = true; };
$('btnEraseYes').onclick = function () { Profile.erase(); _bP(); _bX(); };
var phone = { session: null, base: null, unseen: true };
function phoneRebase(_iW) {
var st = app.state, W = TTE.WINDOWS[app.win];
var _E = TTE.pose(app.win, { u: st.u, v: st.v, rot: 0, fan: 0, rock: 0, press: st.press || 0 });
var _d2 = 0;
if (_E) {
var flank = !!(W.side && W.side !== 'front');
var X = flank ? [0, W.side === 'left' ? -1 : 1, 0] : [1, 0, 0], n = _E.n;
var _O = V.sub(X, V.mul(n, V.dot(X, n)));  
if (Math.hypot(_O[0], _O[1], _O[2]) > 0.15) {
var T = V.norm(_O);
_d2 = Math.atan2(V.dot(V.cross(_E.i, T), n), V.dot(_E.i, T)) / V.DEG;
}
}
phone.base = { rot: _d2, fan: 0, rock: 0 };
if (_iW !== false) app.set({ rot: _d2, fan: 0, rock: 0 }, true);
}
app.phoneRebase = phoneRebase;  
function phoneLinked() { return !!(phone.session && (phone.session.state === 'direct' || phone.session.state === 'relay')); }
app.pointerLocked = function () { return !!app.locked || phoneLinked(); };
function _im(linked) {
document.body.classList.toggle('phone-drives', linked);
var n = $('phoneDriveNote'); if (n) n.hidden = !linked;
var n2 = $('phoneDriveNote2'); if (n2) n2.hidden = !linked;
}
function _dQ() {
if (!phone.session) return;
phoneRebase();
phone.session.send({ t: 'win', name: WIN_LABEL[app.win] || 'Right flank', press: !!TTE.WINDOWS[app.win].press });
}
function _cz(s, d) {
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
_im(linked);
}
function _in() {
if (phone.session && phone.session.state !== 'failed' && phone.session.state !== 'closed') return;
var brokers;
try { var m = location.search.match(/[?&]relay=([^&]+)/); if (m) brokers = [decodeURIComponent(m[1])]; } catch (e) { }
phone.unseen = true;  
var s = phone.session = Z$.Link.host({ brokers: brokers });
$('phoneCode').textContent = s.code;
var _fg = /^https?:$/.test(location.protocol);
$('phoneWhere').innerHTML = _fg
? 'On the phone, scan the code or open <b>' + _a8(location.host) + '/probe.html</b> and enter:'
: 'This offline copy can still pair: on the phone, open the <b>online simulator</b>, add <b>/probe.html</b>, and enter:';
var _dW = $('phoneQR');
if (_fg && Z$.QR) {
var url = new URL('probe.html#' + s.code, location.href).toString();
Z$.QR.draw(_dW, url, 4); _dW.hidden = false;
} else _dW.hidden = true;
s.onstatus = function (st, d) {
_cz(st, d);
 
 
 
if (st === 'relay' || st === 'direct') { if (phone.unseen) { phone.unseen = false; _dQ(); } }
};
s.onmessage = function (m) {
if (m.t === 'z') { phoneRebase(); return; }
if (m.t !== 'p' || app.locked) return;
if (!phone.base) phoneRebase();
var st = app.state, _b = {};
if (m.m) {  
_b.rot = _a1(phone.base.rot + m.rot);
_b.fan = phone.base.fan + m.fan;
_b.rock = phone.base.rock + m.rock;
}
if (m.du) _b.u = st.u + m.du;
if (m.dv) _b.v = st.v + m.dv;
if (m.press != null && TTE.WINDOWS[app.win].press) _b.press = m.press * TTE.WINDOWS[app.win].press[1];
app.set(_b, true);
};
_cz(s.state);
}
$('btnPhone').onclick = function () {
_dJ('phoneModal');
if (!Z$.Link) return;
if (phoneLinked()) _cz(phone.session.state);
else _in();
};
$('btnPhoneUnlink').onclick = function () {
if (phone.session) { phone.session.close(); phone.session = null; }
_cz('closed');
$('phonePairing').hidden = false; $('phoneLinked').hidden = true;
_c9();
};
 
$('btnTheme').onclick = function () {
var cur = document.documentElement.getAttribute('data-theme');
var dark = cur ? cur === 'dark' : _e.matchMedia('(prefers-color-scheme: dark)').matches;
var next = dark ? 'light' : 'dark';
document.documentElement.setAttribute('data-theme', next);
try { localStorage.setItem('renalsim.theme', next); } catch (e) {   }
};
 
Z$.TorsoUI.keys(app);
if (_e.ResizeObserver) new ResizeObserver(function () { _aS(); }).observe($('screen'));
else _e.addEventListener('resize', function () { _aS(); });
try { var conv = localStorage.getItem('renalsim.convention'); if (conv) TTE.setConvention(conv); } catch (e) {   }
document.querySelectorAll('#convSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-conv') === TTE.convention()); });
_bX();
TTE.setPosition('supine');
_ga(true);
_cE();
_eh();
 
app.states.ruq = TTE.clampState('ruq', Views.canon('rk-long').state);
app.imgDepth = Views.BY['rk-long'].scoreDepth;
 
(function _jg(i) {
if (i >= Views.LIST.length) return;
Views.health(Views.LIST[i].id);
setTimeout(function () { _jg(i + 1); }, 30);
})(0);
_aH(true);
app.settleSoon();  
})(typeof window !== 'undefined' ? window : globalThis);

