/* Renal-GU POCUS Simulator — © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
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
function _gX(x) { return x < -1 ? -1 : x > 1 ? 1 : x; }
 
function decompose(M) {
 
var n = [-M[1], -M[4], -M[7]], i = [M[0], M[3], M[6]];
 
var _bf = [n[0], n[2], -n[1]], _S = [i[0], i[2], -i[1]];
var _di = [_bf[1] * _S[2] - _bf[2] * _S[1], _bf[2] * _S[0] - _bf[0] * _S[2], _bf[0] * _S[1] - _bf[1] * _S[0]];
var fan = Math.asin(_gX(_di[2]));
var rot = Math.atan2(-_di[0], _di[1]);
var _a6 = Math.cos(rot), sr = Math.sin(rot), _I = Math.sin(fan), _gV = Math.cos(fan);
var _bb = [_a6, sr, 0], n2 = [sr * _I, -_a6 * _I, _gV];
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
var _gQ = [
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
 
function _go(s) {
var out = [], i, c;
for (i = 0; i < s.length; i++) {
c = s.charCodeAt(i);
if (c < 128) out.push(c);
else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
else out.push(224 | c >> 12, 128 | (c >> 6) & 63, 128 | c & 63);
}
return out;
}
function _cL(s) { var b = _go(s); return [b.length >> 8, b.length & 255].concat(b); }
function _iA(n) { var out = []; do { var d = n % 128; n = Math.floor(n / 128); out.push(n ? d | 128 : d); } while (n); return out; }
function _bJ(type, body) { return new Uint8Array([type].concat(_iA(body.length)).concat(body)); }
function _cs(url, _id, _cw, _ic) {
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
if (body[1] === 0) { self.ok = true; self.ping = setInterval(function () { try { ws.send(_bJ(0xC0, [])); } catch (e) { } }, 25000); _id(); }
else { self.close(); _cw(); }
} else if (type === 3) {  
var tl = body[0] << 8 | body[1], _aZ = '', i;
for (i = 0; i < tl; i++) _aZ += String.fromCharCode(body[2 + i]);
var _fQ = body.subarray(2 + tl), _an = '';
try { _an = decodeURIComponent(escape(String.fromCharCode.apply(null, _fQ))); } catch (e) { _an = String.fromCharCode.apply(null, _fQ); }
_ic(_aZ, _an);
}
}
};
}
_cs.prototype.sub = function (_aZ) {
var body = [this.pid >> 8, this.pid & 255].concat(_cL(_aZ)).concat([0]); this.pid++;
try { this.ws.send(_bJ(0x82, body)); } catch (e) { }
};
_cs.prototype.pub = function (_aZ, text) {
var body = _cL(_aZ).concat(_go(text));
try { this.ws.send(_bJ(0x30, body)); } catch (e) { }
};
_cs.prototype.close = function () {
this.closed = true; clearInterval(this.ping);
try { this.ws.send(_bJ(0xE0, [])); } catch (e) { }
try { this.ws.close(); } catch (e) { }
};
 
var _f4 = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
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
var brokers = (_ak.brokers || _gQ).slice(), _p = 0;
function _gk() {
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
_gk();
},
function (_aZ, _an) { self._recv(_an); });
}
_gk();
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
var _u = this._pc = new RTCPeerConnection(_f4);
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
var _u = this._pc = new RTCPeerConnection(_f4);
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
if (!_e.document) return;  
var Z$ = _e.Z$, Motion = Z$.Motion, Link = Z$.Link;
function $(id) { return document.getElementById(id); }
var _bW = new Motion.Tracker();
var session = null, _fD = false, du = 0, dv = 0, _ft = null;
var _gd = 0.35;
 
var _hK = { direct: 'direct link', relay: 'via relay' };
function status(state, detail) {
var dot = $('statusDot'), _an = $('statusTxt');
dot.className = state === 'direct' ? 'direct' : state === 'relay' ? 'relay' : (state === 'failed' ? 'bad' : '');
_an.textContent = state === 'direct' || state === 'relay' ? 'linked' :
state === 'searching' ? 'searching…' : state === 'connecting' ? 'connecting…' :
state === 'failed' ? 'failed' : 'not linked';
$('linkKind').textContent = _hK[state] || '';
var linked = state === 'direct' || state === 'relay';
$('probeUI').className = linked ? 'on' : '';
$('connectCard').style.display = linked ? 'none' : '';
if (detail) $('connectMsg').textContent = detail;
}
 
function _i0(then) {
function _fv() {
_e.addEventListener('deviceorientation', function (_t) {
var ang = (_e.screen && _e.screen.orientation && _e.screen.orientation.angle) || _e.orientation || 0;
_bW.feed(_t.alpha, _t.beta, _t.gamma, ang);
_fD = true;
});
then();
}
if (_e.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
DeviceOrientationEvent.requestPermission().then(function (r) {
if (r === 'granted') _fv();
else { $('connectMsg').textContent = 'Motion access was declined — allow it to steer the probe by tilting.'; then(); }
}).catch(function () { $('connectMsg').textContent = 'Motion sensors need the online (https) version of this page.'; then(); });
} else if (_e.DeviceOrientationEvent) _fv();
else { $('connectMsg').textContent = 'No motion sensor on this device — the drag pad still slides the probe.'; then(); }
if (navigator.wakeLock && navigator.wakeLock.request) {  
navigator.wakeLock.request('screen').catch(function () { });
document.addEventListener('visibilitychange', function () {
if (!document.hidden) navigator.wakeLock.request('screen').catch(function () { });
});
}
}
 
function _eC() {
var code = $('codeIn').value.toUpperCase().replace(/[^A-Z2-9]/g, '');
if (code.length !== 5) { $('connectMsg').textContent = 'The code has 5 characters.'; return; }
$('btnConnect').disabled = true;
$('connectMsg').textContent = '';
_i0(function () {
if (session) session.close();
session = Link.join(code, { brokers: _gR() });
var _gt = false;
session.onstatus = function (s, d) {
status(s, d); $('btnConnect').disabled = false;
 
 
if ((s === 'relay' || s === 'direct') && !_gt) { _gt = true; _bW.zero(); du = dv = 0; }
};
session.onmessage = function (m) {
if (m.t === 'win') {
$('winName').textContent = m.name || '—';
$('pressWrap').classList.toggle('on', !!m.press);
if (!m.press) $('press').value = 0;
_bW.zero(); du = dv = 0;  
}
};
});
}
function _gR() {  
try {
var m = location.search.match(/[?&]relay=([^&]+)/);
return m ? [decodeURIComponent(m[1])] : undefined;
} catch (e) { return undefined; }
}
 
var pad = $('pad'), touch = null;
pad.addEventListener('pointerdown', function (_t) { touch = { x: _t.clientX, y: _t.clientY }; pad.classList.add('touching'); pad.setPointerCapture(_t.pointerId); _t.preventDefault(); });
pad.addEventListener('pointermove', function (_t) {
if (!touch) return;
du += (_t.clientX - touch.x) * _gd;  
dv -= (_t.clientY - touch.y) * _gd;  
touch = { x: _t.clientX, y: _t.clientY };
});
function _eN() { touch = null; pad.classList.remove('touching'); }
pad.addEventListener('pointerup', _eN); pad.addEventListener('pointercancel', _eN);
 
$('btnConnect').onclick = _eC;
$('codeIn').addEventListener('keydown', function (_t) { if (_t.key === 'Enter') _eC(); });
$('btnZero').onclick = function () { _bW.zero(); du = dv = 0; if (session) session.send({ t: 'z' }); };
$('btnUnlink').onclick = function () { if (session) { session.close(); session = null; } status('idle'); };
if (navigator.vibrate) $('btnZero').addEventListener('click', function () { navigator.vibrate(30); });
 
var h = (location.hash || '').replace('#', '');
if (h) { $('codeIn').value = h.toUpperCase(); }
 
setInterval(function () {
if (!session || (session.state !== 'direct' && session.state !== 'relay')) return;
var a = _fD ? _bW.read() : null;
 
 
 
 
var _ab = {
t: 'p',
rot: a ? Math.round(a.rot * 10) / 10 : 0,
fan: a ? -Math.round(a.fan * 10) / 10 : 0,
rock: a ? -Math.round(a.rock * 10) / 10 : 0,
du: Math.round(du * 10) / 10, dv: Math.round(dv * 10) / 10,
press: $('pressWrap').classList.contains('on') ? (+$('press').value) / 100 : null,
m: !!a
};
du = dv = 0;
var key = JSON.stringify([_ab.rot, _ab.fan, _ab.rock, _ab.press]);
if (!_ab.du && !_ab.dv && key === _ft) return;  
_ft = key;
session.send(_ab);
$('aRot').textContent = Math.round(_ab.rot) + '°';
$('aFan').textContent = Math.round(_ab.fan) + '°';
$('aRock').textContent = Math.round(_ab.rock) + '°';
}, 40);
})(typeof window !== 'undefined' ? window : globalThis);

