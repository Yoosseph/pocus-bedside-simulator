/* Renal-GU POCUS Simulator — © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
(function (_e) {
'use strict';
var Z$ = _e.Z$ || (_e.Z$ = {});
var _ca = Math.PI / 180, _d0 = 180 / Math.PI;
 
function quatFromEuler(alpha, beta, gamma) {
var a = (alpha || 0) * _ca / 2, b = (beta || 0) * _ca / 2, g = (gamma || 0) * _ca / 2;
var _av = Math.cos(a), _aK = Math.sin(a), cb = Math.cos(b), _B = Math.sin(b), _b7 = Math.cos(g), _cH = Math.sin(g);
return [  
_B * _av * _b7 - cb * _aK * _cH,
cb * _av * _cH + _B * _aK * _b7,
cb * _aK * _b7 + _B * _av * _cH,
cb * _av * _b7 - _B * _aK * _cH
];
}
 
function adjustForScreen(q, _d4) {
var h = -(_d4 || 0) * _ca / 2, c = Math.cos(h), s = Math.sin(h);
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
 
var _bg = [n[0], n[2], -n[1]], _T = [i[0], i[2], -i[1]];
var _dj = [_bg[1] * _T[2] - _bg[2] * _T[1], _bg[2] * _T[0] - _bg[0] * _T[2], _bg[0] * _T[1] - _bg[1] * _T[0]];
var fan = Math.asin(_gY(_dj[2]));
var rot = Math.atan2(-_dj[0], _dj[1]);
var _a7 = Math.cos(rot), sr = Math.sin(rot), _J = Math.sin(fan), _gW = Math.cos(fan);
var _bc = [_a7, sr, 0], n2 = [sr * _J, -_a7 * _J, _gW];
var rock = Math.atan2(-(_T[0] * n2[0] + _T[1] * n2[1] + _T[2] * n2[2]),
_T[0] * _bc[0] + _T[1] * _bc[1] + _T[2] * _bc[2]);
return { rot: rot * _d0, fan: fan * _d0, rock: rock * _d0 };
}
function Tracker() {
this.q = null; this.M0T = null;
}
Tracker.prototype.feed = function (alpha, beta, gamma, _d4) {
if (alpha == null && beta == null && gamma == null) return;
this.q = adjustForScreen(quatFromEuler(alpha, beta, gamma), _d4);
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
var _cW = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';  
function makeCode(n) {
var s = '', i, A = _cW.length;
if (_e.crypto && _e.crypto.getRandomValues) {
var b = new Uint8Array(n); _e.crypto.getRandomValues(b);
for (i = 0; i < n; i++) s += _cW[b[i] % A];
} else for (i = 0; i < n; i++) s += _cW[Math.floor(Math.random() * A)];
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
function _cM(s) { var b = _gp(s); return [b.length >> 8, b.length & 255].concat(b); }
function _iB(n) { var out = []; do { var d = n % 128; n = Math.floor(n / 128); out.push(n ? d | 128 : d); } while (n); return out; }
function _bK(type, body) { return new Uint8Array([type].concat(_iB(body.length)).concat(body)); }
function _ct(url, _ie, _cx, _id) {
var self = this;
this.ok = false; this.closed = false; this.pid = 1;
var ws;
try { ws = new WebSocket(url, 'mqtt'); } catch (e) { setTimeout(_cx, 0); return; }
this.ws = ws;
ws.binaryType = 'arraybuffer';
var _S = new Uint8Array(0);
var _eE = setTimeout(function () { self.close(); _cx(); }, 6000);
ws.onopen = function () {
var body = _cM('MQTT').concat([4, 2, 0, 60]).concat(_cM('pcs-' + makeCode(8).toLowerCase()));
ws.send(_bK(0x10, body));
};
ws.onclose = ws.onerror = function () { if (self.closed) return; self.closed = true; clearTimeout(_eE); clearInterval(self.ping); _cx(); };
ws.onmessage = function (_u) {
var _dJ = new Uint8Array(_S.length + _u.data.byteLength);
_dJ.set(_S); _dJ.set(new Uint8Array(_u.data), _S.length); _S = _dJ;
for (; ;) {  
if (_S.length < 2) return;
var _fG = 1, len = 0, pos = 1, d;
do {
if (pos >= _S.length) return;
d = _S[pos++]; len += (d & 127) * _fG; _fG *= 128;
} while (d & 128);
if (_S.length < pos + len) return;
var type = _S[0] >> 4, body = _S.subarray(pos, pos + len);
_S = _S.slice(pos + len);
if (type === 2) {  
clearTimeout(_eE);
if (body[1] === 0) { self.ok = true; self.ping = setInterval(function () { try { ws.send(_bK(0xC0, [])); } catch (e) { } }, 25000); _ie(); }
else { self.close(); _cx(); }
} else if (type === 3) {  
var tl = body[0] << 8 | body[1], _a0 = '', i;
for (i = 0; i < tl; i++) _a0 += String.fromCharCode(body[2 + i]);
var _fR = body.subarray(2 + tl), _ao = '';
try { _ao = decodeURIComponent(escape(String.fromCharCode.apply(null, _fR))); } catch (e) { _ao = String.fromCharCode.apply(null, _fR); }
_id(_a0, _ao);
}
}
};
}
_ct.prototype.sub = function (_a0) {
var body = [this.pid >> 8, this.pid & 255].concat(_cM(_a0)).concat([0]); this.pid++;
try { this.ws.send(_bK(0x82, body)); } catch (e) { }
};
_ct.prototype.pub = function (_a0, text) {
var body = _cM(_a0).concat(_gp(text));
try { this.ws.send(_bK(0x30, body)); } catch (e) { }
};
_ct.prototype.close = function () {
this.closed = true; clearInterval(this.ping);
try { this.ws.send(_bK(0xE0, [])); } catch (e) { }
try { this.ws.close(); } catch (e) { }
};
 
var _f5 = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
function _Q(role, code, _al) {
var self = this;
_al = _al || {};
this.code = code;
this.state = 'connecting';
this.onstatus = null; this.onmessage = null;
this._mine = role === 'host' ? '/c2h' : '/h2c';  
this._theirs = role === 'host' ? '/h2c' : '/c2h';
this._base = 'renal1/' + code;  
this._role = role;
this._peerSeen = 0; this._dc = null; this._pc = null; this._mq = null;
this._closed = false;
var brokers = (_al.brokers || _gR).slice(), _q = 0;
function _gl() {
if (self._closed) return;
if (_q >= brokers.length) { self._set('failed', 'No pairing server reachable — check the internet connection.'); return; }
var url = brokers[_q++];
var _dF = new _ct(url,
function () {  
self._mq = _dF;
_dF.sub(self._base + self._mine);
self._set(role === 'host' ? 'waiting' : 'searching');
if (role === 'join') self._hello();
},
function () {  
if (self._closed) return;
if (self._mq === _dF) { self._mq = null; if (self.state !== 'direct') self._set('connecting'); }
_gl();
},
function (_a0, _ao) { self._recv(_ao); });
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
_Q.prototype._set = function (s, d) { this.state = s; if (this.onstatus) try { this.onstatus(s, d); } catch (e) { } };
_Q.prototype._hello = function () {
var self = this;
self._raw({ t: 'hello' });
clearInterval(self._helloT);
self._helloT = setInterval(function () {
if (self._closed || self.state === 'relay' || self.state === 'direct') { clearInterval(self._helloT); return; }
self._raw({ t: 'hello' });
}, 2000);
};
_Q.prototype._raw = function (_cw) {  
if (this._mq && this._mq.ok) this._mq.pub(this._base + this._theirs, JSON.stringify(_cw));
};
_Q.prototype.send = function (_cw) {  
if (this._dc && this._dc.readyState === 'open') { try { this._dc.send(JSON.stringify(_cw)); return; } catch (e) { } }
this._raw(_cw);
};
_Q.prototype._alive = function () {
var first = !this._peerSeen;
this._peerSeen = Date.now();
if (first || (this.state !== 'relay' && this.state !== 'direct')) {
this._set('relay');
if (this._role === 'host' && !this._pc) this._offer();
}
};
_Q.prototype._recv = function (_ao) {
var m; try { m = JSON.parse(_ao); } catch (e) { return; }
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
function _eV(_v) {  
return new Promise(function (_n) {
if (_v.iceGatheringState === 'complete') return _n();
var t = setTimeout(_n, 2500);
_v.addEventListener('icegatheringstatechange', function () {
if (_v.iceGatheringState === 'complete') { clearTimeout(t); _n(); }
});
});
}
_Q.prototype._wireDc = function (_a8) {
var self = this;
this._dc = _a8;
_a8.onopen = function () { self._set('direct'); };
_a8.onmessage = function (_u) { self._recv(_u.data); };
_a8.onclose = _a8.onerror = function () {
if (self._closed) return;
if (self._dc === _a8) { self._dc = null; if (self.state === 'direct') self._set(self._peerSeen ? 'relay' : (self._role === 'host' ? 'waiting' : 'searching')); }
};
};
_Q.prototype._offer = function () {
var self = this;
if (!_e.RTCPeerConnection) return;  
try {
var _v = this._pc = new RTCPeerConnection(_f5);
this._wireDc(_v.createDataChannel('probe'));
_v.createOffer().then(function (_b) { return _v.setLocalDescription(_b); })
.then(function () { return _eV(_v); })
.then(function () { self._raw({ t: 'offer', sdp: _v.localDescription.sdp }); })
.catch(function () { });
} catch (e) { this._pc = null; }
};
_Q.prototype._answer = function (sdp) {
var self = this;
if (!_e.RTCPeerConnection) return;
this._teardownRtc();
try {
var _v = this._pc = new RTCPeerConnection(_f5);
_v.ondatachannel = function (_u) { self._wireDc(_u.channel); };
_v.setRemoteDescription({ type: 'offer', sdp: sdp })
.then(function () { return _v.createAnswer(); })
.then(function (a) { return _v.setLocalDescription(a); })
.then(function () { return _eV(_v); })
.then(function () { self._raw({ t: 'answer', sdp: _v.localDescription.sdp }); })
.catch(function () { });
} catch (e) { this._pc = null; }
};
_Q.prototype._teardownRtc = function () {
if (this._dc) { try { this._dc.close(); } catch (e) { } this._dc = null; }
if (this._pc) { try { this._pc.close(); } catch (e) { } this._pc = null; }
};
_Q.prototype.close = function () {
this._closed = true;
clearInterval(this._hb); clearInterval(this._helloT);
this._teardownRtc();
if (this._mq) this._mq.close();
this._set('closed');
};
Z$.Link = {
host: function (_al) { return new _Q('host', (_al && _al.code) || makeCode(5), _al); },
join: function (code, _al) { return new _Q('join', String(code || '').toUpperCase().replace(/[^A-Z2-9]/g, ''), _al); },
makeCode: makeCode
};
})(typeof window !== 'undefined' ? window : globalThis);

;
(function (_e) {
'use strict';
if (!_e.document) return;  
var Z$ = _e.Z$, Motion = Z$.Motion, Link = Z$.Link;
function $(id) { return document.getElementById(id); }
var _bX = new Motion.Tracker();
var session = null, _fE = false, du = 0, dv = 0, _fu = null;
var _ge = 0.35;
 
var _hL = { direct: 'direct link', relay: 'via relay' };
function status(state, detail) {
var dot = $('statusDot'), _ao = $('statusTxt');
dot.className = state === 'direct' ? 'direct' : state === 'relay' ? 'relay' : (state === 'failed' ? 'bad' : '');
_ao.textContent = state === 'direct' || state === 'relay' ? 'linked' :
state === 'searching' ? 'searching…' : state === 'connecting' ? 'connecting…' :
state === 'failed' ? 'failed' : 'not linked';
$('linkKind').textContent = _hL[state] || '';
var linked = state === 'direct' || state === 'relay';
$('probeUI').className = linked ? 'on' : '';
$('connectCard').style.display = linked ? 'none' : '';
if (detail) $('connectMsg').textContent = detail;
}
 
function _i1(then) {
function _fw() {
_e.addEventListener('deviceorientation', function (_u) {
var ang = (_e.screen && _e.screen.orientation && _e.screen.orientation.angle) || _e.orientation || 0;
_bX.feed(_u.alpha, _u.beta, _u.gamma, ang);
_fE = true;
});
then();
}
if (_e.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
DeviceOrientationEvent.requestPermission().then(function (r) {
if (r === 'granted') _fw();
else { $('connectMsg').textContent = 'Motion access was declined — allow it to steer the probe by tilting.'; then(); }
}).catch(function () { $('connectMsg').textContent = 'Motion sensors need the online (https) version of this page.'; then(); });
} else if (_e.DeviceOrientationEvent) _fw();
else { $('connectMsg').textContent = 'No motion sensor on this device — the drag pad still slides the probe.'; then(); }
if (navigator.wakeLock && navigator.wakeLock.request) {  
navigator.wakeLock.request('screen').catch(function () { });
document.addEventListener('visibilitychange', function () {
if (!document.hidden) navigator.wakeLock.request('screen').catch(function () { });
});
}
}
 
function _eD() {
var code = $('codeIn').value.toUpperCase().replace(/[^A-Z2-9]/g, '');
if (code.length !== 5) { $('connectMsg').textContent = 'The code has 5 characters.'; return; }
$('btnConnect').disabled = true;
$('connectMsg').textContent = '';
_i1(function () {
if (session) session.close();
session = Link.join(code, { brokers: _gS() });
var _gu = false;
session.onstatus = function (s, d) {
status(s, d); $('btnConnect').disabled = false;
 
 
if ((s === 'relay' || s === 'direct') && !_gu) { _gu = true; _bX.zero(); du = dv = 0; }
};
session.onmessage = function (m) {
if (m.t === 'win') {
$('winName').textContent = m.name || '—';
$('pressWrap').classList.toggle('on', !!m.press);
if (!m.press) $('press').value = 0;
_bX.zero(); du = dv = 0;  
}
};
});
}
function _gS() {  
try {
var m = location.search.match(/[?&]relay=([^&]+)/);
return m ? [decodeURIComponent(m[1])] : undefined;
} catch (e) { return undefined; }
}
 
var pad = $('pad'), touch = null;
pad.addEventListener('pointerdown', function (_u) { touch = { x: _u.clientX, y: _u.clientY }; pad.classList.add('touching'); pad.setPointerCapture(_u.pointerId); _u.preventDefault(); });
pad.addEventListener('pointermove', function (_u) {
if (!touch) return;
du += (_u.clientX - touch.x) * _ge;  
dv -= (_u.clientY - touch.y) * _ge;  
touch = { x: _u.clientX, y: _u.clientY };
});
function _eO() { touch = null; pad.classList.remove('touching'); }
pad.addEventListener('pointerup', _eO); pad.addEventListener('pointercancel', _eO);
 
$('btnConnect').onclick = _eD;
$('codeIn').addEventListener('keydown', function (_u) { if (_u.key === 'Enter') _eD(); });
$('btnZero').onclick = function () { _bX.zero(); du = dv = 0; if (session) session.send({ t: 'z' }); };
$('btnUnlink').onclick = function () { if (session) { session.close(); session = null; } status('idle'); };
if (navigator.vibrate) $('btnZero').addEventListener('click', function () { navigator.vibrate(30); });
 
var h = (location.hash || '').replace('#', '');
if (h) { $('codeIn').value = h.toUpperCase(); }
 
setInterval(function () {
if (!session || (session.state !== 'direct' && session.state !== 'relay')) return;
var a = _fE ? _bX.read() : null;
 
 
 
 
var _ac = {
t: 'p',
rot: a ? Math.round(a.rot * 10) / 10 : 0,
fan: a ? -Math.round(a.fan * 10) / 10 : 0,
rock: a ? -Math.round(a.rock * 10) / 10 : 0,
du: Math.round(du * 10) / 10, dv: Math.round(dv * 10) / 10,
press: $('pressWrap').classList.contains('on') ? (+$('press').value) / 100 : null,
m: !!a
};
du = dv = 0;
var key = JSON.stringify([_ac.rot, _ac.fan, _ac.rock, _ac.press]);
if (!_ac.du && !_ac.dv && key === _fu) return;  
_fu = key;
session.send(_ac);
$('aRot').textContent = Math.round(_ac.rot) + '°';
$('aFan').textContent = Math.round(_ac.fan) + '°';
$('aRock').textContent = Math.round(_ac.rock) + '°';
}, 40);
})(typeof window !== 'undefined' ? window : globalThis);

