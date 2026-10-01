/* Renal-GU POCUS Simulator — © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
(function (_d) {
'use strict';
var Z$ = _d.Z$ || (_d.Z$ = {});
var _ch = Math.PI / 180, _ee = 180 / Math.PI;
 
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
 
function adjustForScreen(q, _ek) {
var h = -(_ek || 0) * _ch / 2, c = Math.cos(h), s = Math.sin(h);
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
function _ht(x) { return x < -1 ? -1 : x > 1 ? 1 : x; }
 
function decompose(M) {
 
var n = [-M[1], -M[4], -M[7]], i = [M[0], M[3], M[6]];
 
var _bl = [n[0], n[2], -n[1]], _Y = [i[0], i[2], -i[1]];
var _dy = [_bl[1] * _Y[2] - _bl[2] * _Y[1], _bl[2] * _Y[0] - _bl[0] * _Y[2], _bl[0] * _Y[1] - _bl[1] * _Y[0]];
var fan = Math.asin(_ht(_dy[2]));
var rot = Math.atan2(-_dy[0], _dy[1]);
var _bd = Math.cos(rot), sr = Math.sin(rot), _L = Math.sin(fan), _hr = Math.cos(fan);
var _bh = [_bd, sr, 0], n2 = [sr * _L, -_bd * _L, _hr];
var rock = Math.atan2(-(_Y[0] * n2[0] + _Y[1] * n2[1] + _Y[2] * n2[2]),
_Y[0] * _bh[0] + _Y[1] * _bh[1] + _Y[2] * _bh[2]);
return { rot: rot * _ee, fan: fan * _ee, rock: rock * _ee };
}
function Tracker() {
this.q = null; this.M0T = null;
}
Tracker.prototype.feed = function (alpha, beta, gamma, _ek) {
if (alpha == null && beta == null && gamma == null) return;
this.q = adjustForScreen(quatFromEuler(alpha, beta, gamma), _ek);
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
var _hl = [
'wss://broker.emqx.io:8084/mqtt',
'wss://broker.hivemq.com:8884/mqtt',
'wss://test.mosquitto.org:8081/mqtt'
];
var _dd = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';  
function makeCode(n) {
var s = '', i, A = _dd.length;
if (_d.crypto && _d.crypto.getRandomValues) {
var b = new Uint8Array(n); _d.crypto.getRandomValues(b);
for (i = 0; i < n; i++) s += _dd[b[i] % A];
} else for (i = 0; i < n; i++) s += _dd[Math.floor(Math.random() * A)];
return s;
}
 
function _gP(s) {
var out = [], i, c;
for (i = 0; i < s.length; i++) {
c = s.charCodeAt(i);
if (c < 128) out.push(c);
else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
else out.push(224 | c >> 12, 128 | (c >> 6) & 63, 128 | c & 63);
}
return out;
}
function _c1(s) { var b = _gP(s); return [b.length >> 8, b.length & 255].concat(b); }
function _i2(n) { var out = []; do { var d = n % 128; n = Math.floor(n / 128); out.push(n ? d | 128 : d); } while (n); return out; }
function _bQ(type, body) { return new Uint8Array([type].concat(_i2(body.length)).concat(body)); }
function _cF(url, _iG, _cJ, _iF) {
var self = this;
this.ok = false; this.closed = false; this.pid = 1;
var ws;
try { ws = new WebSocket(url, 'mqtt'); } catch (e) { setTimeout(_cJ, 0); return; }
this.ws = ws;
ws.binaryType = 'arraybuffer';
var _X = new Uint8Array(0);
var _eV = setTimeout(function () { self.close(); _cJ(); }, 6000);
ws.onopen = function () {
var body = _c1('MQTT').concat([4, 2, 0, 60]).concat(_c1('pcs-' + makeCode(8).toLowerCase()));
ws.send(_bQ(0x10, body));
};
ws.onclose = ws.onerror = function () { if (self.closed) return; self.closed = true; clearTimeout(_eV); clearInterval(self.ping); _cJ(); };
ws.onmessage = function (_w) {
var _dX = new Uint8Array(_X.length + _w.data.byteLength);
_dX.set(_X); _dX.set(new Uint8Array(_w.data), _X.length); _X = _dX;
for (; ;) {  
if (_X.length < 2) return;
var _f1 = 1, len = 0, pos = 1, d;
do {
if (pos >= _X.length) return;
d = _X[pos++]; len += (d & 127) * _f1; _f1 *= 128;
} while (d & 128);
if (_X.length < pos + len) return;
var type = _X[0] >> 4, body = _X.subarray(pos, pos + len);
_X = _X.slice(pos + len);
if (type === 2) {  
clearTimeout(_eV);
if (body[1] === 0) { self.ok = true; self.ping = setInterval(function () { try { ws.send(_bQ(0xC0, [])); } catch (e) { } }, 25000); _iG(); }
else { self.close(); _cJ(); }
} else if (type === 3) {  
var tl = body[0] << 8 | body[1], _a7 = '', i;
for (i = 0; i < tl; i++) _a7 += String.fromCharCode(body[2 + i]);
var _ge = body.subarray(2 + tl), _ax = '';
try { _ax = decodeURIComponent(escape(String.fromCharCode.apply(null, _ge))); } catch (e) { _ax = String.fromCharCode.apply(null, _ge); }
_iF(_a7, _ax);
}
}
};
}
_cF.prototype.sub = function (_a7) {
var body = [this.pid >> 8, this.pid & 255].concat(_c1(_a7)).concat([0]); this.pid++;
try { this.ws.send(_bQ(0x82, body)); } catch (e) { }
};
_cF.prototype.pub = function (_a7, text) {
var body = _c1(_a7).concat(_gP(text));
try { this.ws.send(_bQ(0x30, body)); } catch (e) { }
};
_cF.prototype.close = function () {
this.closed = true; clearInterval(this.ping);
try { this.ws.send(_bQ(0xE0, [])); } catch (e) { }
try { this.ws.close(); } catch (e) { }
};
 
var _gt = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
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
var brokers = (_at.brokers || _hl).slice(), _s = 0;
function _gL() {
if (self._closed) return;
if (_s >= brokers.length) { self._set('failed', 'No pairing server reachable — check the internet connection.'); return; }
var url = brokers[_s++];
var _dT = new _cF(url,
function () {  
self._mq = _dT;
_dT.sub(self._base + self._mine);
self._set(role === 'host' ? 'waiting' : 'searching');
if (role === 'join') self._hello();
},
function () {  
if (self._closed) return;
if (self._mq === _dT) { self._mq = null; if (self.state !== 'direct') self._set('connecting'); }
_gL();
},
function (_a7, _ax) { self._recv(_ax); });
}
_gL();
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
function _fd(_x) {  
return new Promise(function (_g) {
if (_x.iceGatheringState === 'complete') return _g();
var t = setTimeout(_g, 2500);
_x.addEventListener('icegatheringstatechange', function () {
if (_x.iceGatheringState === 'complete') { clearTimeout(t); _g(); }
});
});
}
_U.prototype._wireDc = function (_be) {
var self = this;
this._dc = _be;
_be.onopen = function () { self._set('direct'); };
_be.onmessage = function (_w) { self._recv(_w.data); };
_be.onclose = _be.onerror = function () {
if (self._closed) return;
if (self._dc === _be) { self._dc = null; if (self.state === 'direct') self._set(self._peerSeen ? 'relay' : (self._role === 'host' ? 'waiting' : 'searching')); }
};
};
_U.prototype._offer = function () {
var self = this;
if (!_d.RTCPeerConnection) return;  
try {
var _x = this._pc = new RTCPeerConnection(_gt);
this._wireDc(_x.createDataChannel('probe'));
_x.createOffer().then(function (_b) { return _x.setLocalDescription(_b); })
.then(function () { return _fd(_x); })
.then(function () { self._raw({ t: 'offer', sdp: _x.localDescription.sdp }); })
.catch(function () { });
} catch (e) { this._pc = null; }
};
_U.prototype._answer = function (sdp) {
var self = this;
if (!_d.RTCPeerConnection) return;
this._teardownRtc();
try {
var _x = this._pc = new RTCPeerConnection(_gt);
_x.ondatachannel = function (_w) { self._wireDc(_w.channel); };
_x.setRemoteDescription({ type: 'offer', sdp: sdp })
.then(function () { return _x.createAnswer(); })
.then(function (a) { return _x.setLocalDescription(a); })
.then(function () { return _fd(_x); })
.then(function () { self._raw({ t: 'answer', sdp: _x.localDescription.sdp }); })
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
if (!_d.document) return;  
var Z$ = _d.Z$, Motion = Z$.Motion, Link = Z$.Link;
function $(id) { return document.getElementById(id); }
var _b5 = new Motion.Tracker();
var session = null, _fY = false, du = 0, dv = 0, _fN = null;
var _gC = 0.35;
 
var _ie = { direct: 'direct link', relay: 'via relay' };
function status(state, detail) {
var dot = $('statusDot'), _ax = $('statusTxt');
dot.className = state === 'direct' ? 'direct' : state === 'relay' ? 'relay' : (state === 'failed' ? 'bad' : '');
_ax.textContent = state === 'direct' || state === 'relay' ? 'linked' :
state === 'searching' ? 'searching…' : state === 'connecting' ? 'connecting…' :
state === 'failed' ? 'failed' : 'not linked';
$('linkKind').textContent = _ie[state] || '';
var linked = state === 'direct' || state === 'relay';
$('probeUI').className = linked ? 'on' : '';
$('connectCard').style.display = linked ? 'none' : '';
if (detail) $('connectMsg').textContent = detail;
}
 
function _js(then) {
function _fP() {
_d.addEventListener('deviceorientation', function (_w) {
var ang = (_d.screen && _d.screen.orientation && _d.screen.orientation.angle) || _d.orientation || 0;
_b5.feed(_w.alpha, _w.beta, _w.gamma, ang);
_fY = true;
});
then();
}
if (_d.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
DeviceOrientationEvent.requestPermission().then(function (r) {
if (r === 'granted') _fP();
else { $('connectMsg').textContent = 'Motion access was declined — allow it to steer the probe by tilting.'; then(); }
}).catch(function () { $('connectMsg').textContent = 'Motion sensors need the online (https) version of this page.'; then(); });
} else if (_d.DeviceOrientationEvent) _fP();
else { $('connectMsg').textContent = 'No motion sensor on this device — the drag pad still slides the probe.'; then(); }
if (navigator.wakeLock && navigator.wakeLock.request) {  
navigator.wakeLock.request('screen').catch(function () { });
document.addEventListener('visibilitychange', function () {
if (!document.hidden) navigator.wakeLock.request('screen').catch(function () { });
});
}
}
 
function _eU() {
var code = $('codeIn').value.toUpperCase().replace(/[^A-Z2-9]/g, '');
if (code.length !== 5) { $('connectMsg').textContent = 'The code has 5 characters.'; return; }
$('btnConnect').disabled = true;
$('connectMsg').textContent = '';
_js(function () {
if (session) session.close();
session = Link.join(code, { brokers: _hm() });
var _gU = false;
session.onstatus = function (s, d) {
status(s, d); $('btnConnect').disabled = false;
 
 
if ((s === 'relay' || s === 'direct') && !_gU) { _gU = true; _b5.zero(); du = dv = 0; }
};
session.onmessage = function (m) {
if (m.t === 'win') {
$('winName').textContent = m.name || '—';
$('pressWrap').classList.toggle('on', !!m.press);
if (!m.press) $('press').value = 0;
_b5.zero(); du = dv = 0;  
}
};
});
}
function _hm() {  
try {
var m = location.search.match(/[?&]relay=([^&]+)/);
return m ? [decodeURIComponent(m[1])] : undefined;
} catch (e) { return undefined; }
}
 
var pad = $('pad'), touch = null;
pad.addEventListener('pointerdown', function (_w) { touch = { x: _w.clientX, y: _w.clientY }; pad.classList.add('touching'); pad.setPointerCapture(_w.pointerId); _w.preventDefault(); });
pad.addEventListener('pointermove', function (_w) {
if (!touch) return;
du += (_w.clientX - touch.x) * _gC;  
dv -= (_w.clientY - touch.y) * _gC;  
touch = { x: _w.clientX, y: _w.clientY };
});
function _e5() { touch = null; pad.classList.remove('touching'); }
pad.addEventListener('pointerup', _e5); pad.addEventListener('pointercancel', _e5);
 
$('btnConnect').onclick = _eU;
$('codeIn').addEventListener('keydown', function (_w) { if (_w.key === 'Enter') _eU(); });
$('btnZero').onclick = function () { _b5.zero(); du = dv = 0; if (session) session.send({ t: 'z' }); };
$('btnUnlink').onclick = function () { if (session) { session.close(); session = null; } status('idle'); };
if (navigator.vibrate) $('btnZero').addEventListener('click', function () { navigator.vibrate(30); });
 
var h = (location.hash || '').replace('#', '');
if (h) { $('codeIn').value = h.toUpperCase(); }
 
setInterval(function () {
if (!session || (session.state !== 'direct' && session.state !== 'relay')) return;
var a = _fY ? _b5.read() : null;
 
 
 
 
var _ai = {
t: 'p',
rot: a ? Math.round(a.rot * 10) / 10 : 0,
fan: a ? -Math.round(a.fan * 10) / 10 : 0,
rock: a ? -Math.round(a.rock * 10) / 10 : 0,
du: Math.round(du * 10) / 10, dv: Math.round(dv * 10) / 10,
press: $('pressWrap').classList.contains('on') ? (+$('press').value) / 100 : null,
m: !!a
};
du = dv = 0;
var key = JSON.stringify([_ai.rot, _ai.fan, _ai.rock, _ai.press]);
if (!_ai.du && !_ai.dv && key === _fN) return;  
_fN = key;
session.send(_ai);
$('aRot').textContent = Math.round(_ai.rot) + '°';
$('aFan').textContent = Math.round(_ai.fan) + '°';
$('aRock').textContent = Math.round(_ai.rock) + '°';
}, 40);
})(typeof window !== 'undefined' ? window : globalThis);

