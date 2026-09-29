/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* link.js — pairs a phone with the app so the phone becomes the probe (v0.11).

   How a session comes up, in order:
   1. RENDEZVOUS. Both sides connect to a public MQTT broker over secure WebSocket (a tiny
      hand-rolled MQTT 3.1.1 client below — no libraries, per the no-CDN rule) and meet on
      topics derived from a short pairing code. Several brokers are tried in order, so one
      being down only slows pairing, and the code is drawn from a 32-character alphabet with
      no lookalikes (5 chars ≈ 33 million combinations, valid for one sitting).
   2. RELAY. As soon as the two sides see each other, probe frames flow through the broker
      (~10–25 per second). Usable at once, but with internet round-trip latency.
   3. DIRECT. Meanwhile a WebRTC data channel is negotiated through the same topics (STUN
      only, no TURN). On the same Wi-Fi this nearly always connects; frames then move
      peer-to-peer at ~30 per second with a few ms latency, and the broker goes quiet. If
      the channel ever drops, frames fall back to the relay without the learner noticing.

   Nothing personal transits: probe angles, a window name, a view label. The public broker
   sees only those and the pairing SDP blobs.

   API (both roles): Link.host(opts) / Link.join(code, opts) → session with
     .code .send(obj) .close() and callbacks .onstatus(state, detail) .onmessage(obj)
   states: connecting → waiting (host) / searching (phone) → relay → direct, plus lost, failed.
   opts.brokers overrides the broker list (used by the automated tests to run offline).

   Exposes TEE.Link. */
(function (G) {
  'use strict';
  var TEE = G.TEE || (G.TEE = {});

  var BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ];
  var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';       // no I L O 0 1 — 31 characters
  function makeCode(n) {
    var s = '', i, A = ALPHABET.length;
    if (G.crypto && G.crypto.getRandomValues) {
      var b = new Uint8Array(n); G.crypto.getRandomValues(b);
      for (i = 0; i < n; i++) s += ALPHABET[b[i] % A];
    } else for (i = 0; i < n; i++) s += ALPHABET[Math.floor(Math.random() * A)];
    return s;
  }

  /* ---------- minimal MQTT 3.1.1 over WebSocket ---------- */
  function utf8(s) {
    var out = [], i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else out.push(224 | c >> 12, 128 | (c >> 6) & 63, 128 | c & 63);
    }
    return out;
  }
  function str16(s) { var b = utf8(s); return [b.length >> 8, b.length & 255].concat(b); }
  function remLen(n) { var out = []; do { var d = n % 128; n = Math.floor(n / 128); out.push(n ? d | 128 : d); } while (n); return out; }
  function packet(type, body) { return new Uint8Array([type].concat(remLen(body.length)).concat(body)); }

  function Mqtt(url, onup, ondown, onpub) {
    var self = this;
    this.ok = false; this.closed = false; this.pid = 1;
    var ws;
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { setTimeout(ondown, 0); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    var buf = new Uint8Array(0);
    var connTimer = setTimeout(function () { self.close(); ondown(); }, 6000);
    ws.onopen = function () {
      var body = str16('MQTT').concat([4, 2, 0, 60]).concat(str16('pcs-' + makeCode(8).toLowerCase()));
      ws.send(packet(0x10, body));
    };
    ws.onclose = ws.onerror = function () { if (self.closed) return; self.closed = true; clearTimeout(connTimer); clearInterval(self.ping); ondown(); };
    ws.onmessage = function (ev) {
      var nu = new Uint8Array(buf.length + ev.data.byteLength);
      nu.set(buf); nu.set(new Uint8Array(ev.data), buf.length); buf = nu;
      for (; ;) {                                          // parse complete packets
        if (buf.length < 2) return;
        var mult = 1, len = 0, pos = 1, d;
        do {
          if (pos >= buf.length) return;
          d = buf[pos++]; len += (d & 127) * mult; mult *= 128;
        } while (d & 128);
        if (buf.length < pos + len) return;
        var type = buf[0] >> 4, body = buf.subarray(pos, pos + len);
        buf = buf.slice(pos + len);
        if (type === 2) {                                  // CONNACK
          clearTimeout(connTimer);
          if (body[1] === 0) { self.ok = true; self.ping = setInterval(function () { try { ws.send(packet(0xC0, [])); } catch (e) { } }, 25000); onup(); }
          else { self.close(); ondown(); }
        } else if (type === 3) {                           // PUBLISH (qos 0 only)
          var tl = body[0] << 8 | body[1], topic = '', i;
          for (i = 0; i < tl; i++) topic += String.fromCharCode(body[2 + i]);
          var pay = body.subarray(2 + tl), txt = '';
          try { txt = decodeURIComponent(escape(String.fromCharCode.apply(null, pay))); } catch (e) { txt = String.fromCharCode.apply(null, pay); }
          onpub(topic, txt);
        }
      }
    };
  }
  Mqtt.prototype.sub = function (topic) {
    var body = [this.pid >> 8, this.pid & 255].concat(str16(topic)).concat([0]); this.pid++;
    try { this.ws.send(packet(0x82, body)); } catch (e) { }
  };
  Mqtt.prototype.pub = function (topic, text) {
    var body = str16(topic).concat(utf8(text));
    try { this.ws.send(packet(0x30, body)); } catch (e) { }
  };
  Mqtt.prototype.close = function () {
    this.closed = true; clearInterval(this.ping);
    try { this.ws.send(packet(0xE0, [])); } catch (e) { }
    try { this.ws.close(); } catch (e) { }
  };

  /* ---------- the pairing session ---------- */
  var RTC_CONF = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };

  function Session(role, code, opts) {
    var self = this;
    opts = opts || {};
    this.code = code;
    this.state = 'connecting';
    this.onstatus = null; this.onmessage = null;
    this._mine = role === 'host' ? '/c2h' : '/h2c';        // topic I LISTEN on
    this._theirs = role === 'host' ? '/h2c' : '/c2h';
    this._base = 'renal1/' + code;      // per-app topic prefix: POCUS = pcs11/, gastric = gsim1/, FAST = fast1/, renal = renal1/
    this._role = role;
    this._peerSeen = 0; this._dc = null; this._pc = null; this._mq = null;
    this._closed = false;
    var brokers = (opts.brokers || BROKERS).slice(), bi = 0;
    function tryBroker() {
      if (self._closed) return;
      if (bi >= brokers.length) { self._set('failed', 'No pairing server reachable — check the internet connection.'); return; }
      var url = brokers[bi++];
      var mq = new Mqtt(url,
        function () {                                       // up
          self._mq = mq;
          mq.sub(self._base + self._mine);
          self._set(role === 'host' ? 'waiting' : 'searching');
          if (role === 'join') self._hello();
        },
        function () {                                       // down
          if (self._closed) return;
          if (self._mq === mq) { self._mq = null; if (self.state !== 'direct') self._set('connecting'); }
          tryBroker();
        },
        function (topic, txt) { self._recv(txt); });
    }
    tryBroker();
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
  Session.prototype._set = function (s, d) { this.state = s; if (this.onstatus) try { this.onstatus(s, d); } catch (e) { } };
  Session.prototype._hello = function () {
    var self = this;
    self._raw({ t: 'hello' });
    clearInterval(self._helloT);
    self._helloT = setInterval(function () {
      if (self._closed || self.state === 'relay' || self.state === 'direct') { clearInterval(self._helloT); return; }
      self._raw({ t: 'hello' });
    }, 2000);
  };
  Session.prototype._raw = function (obj) {                 // via broker
    if (this._mq && this._mq.ok) this._mq.pub(this._base + this._theirs, JSON.stringify(obj));
  };
  Session.prototype.send = function (obj) {                 // via best channel
    if (this._dc && this._dc.readyState === 'open') { try { this._dc.send(JSON.stringify(obj)); return; } catch (e) { } }
    this._raw(obj);
  };
  Session.prototype._alive = function () {
    var first = !this._peerSeen;
    this._peerSeen = Date.now();
    if (first || (this.state !== 'relay' && this.state !== 'direct')) {
      this._set('relay');
      if (this._role === 'host' && !this._pc) this._offer();
    }
  };
  Session.prototype._recv = function (txt) {
    var m; try { m = JSON.parse(txt); } catch (e) { return; }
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
  function gathered(pc) {                                    // full SDP: gathering done or 2.5 s
    return new Promise(function (res) {
      if (pc.iceGatheringState === 'complete') return res();
      var t = setTimeout(res, 2500);
      pc.addEventListener('icegatheringstatechange', function () {
        if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); }
      });
    });
  }
  Session.prototype._wireDc = function (dc) {
    var self = this;
    this._dc = dc;
    dc.onopen = function () { self._set('direct'); };
    dc.onmessage = function (ev) { self._recv(ev.data); };
    dc.onclose = dc.onerror = function () {
      if (self._closed) return;
      if (self._dc === dc) { self._dc = null; if (self.state === 'direct') self._set(self._peerSeen ? 'relay' : (self._role === 'host' ? 'waiting' : 'searching')); }
    };
  };
  Session.prototype._offer = function () {
    var self = this;
    if (!G.RTCPeerConnection) return;                        // relay-only, still works
    try {
      var pc = this._pc = new RTCPeerConnection(RTC_CONF);
      this._wireDc(pc.createDataChannel('probe'));
      pc.createOffer().then(function (o) { return pc.setLocalDescription(o); })
        .then(function () { return gathered(pc); })
        .then(function () { self._raw({ t: 'offer', sdp: pc.localDescription.sdp }); })
        .catch(function () { });
    } catch (e) { this._pc = null; }
  };
  Session.prototype._answer = function (sdp) {
    var self = this;
    if (!G.RTCPeerConnection) return;
    this._teardownRtc();
    try {
      var pc = this._pc = new RTCPeerConnection(RTC_CONF);
      pc.ondatachannel = function (ev) { self._wireDc(ev.channel); };
      pc.setRemoteDescription({ type: 'offer', sdp: sdp })
        .then(function () { return pc.createAnswer(); })
        .then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { return gathered(pc); })
        .then(function () { self._raw({ t: 'answer', sdp: pc.localDescription.sdp }); })
        .catch(function () { });
    } catch (e) { this._pc = null; }
  };
  Session.prototype._teardownRtc = function () {
    if (this._dc) { try { this._dc.close(); } catch (e) { } this._dc = null; }
    if (this._pc) { try { this._pc.close(); } catch (e) { } this._pc = null; }
  };
  Session.prototype.close = function () {
    this._closed = true;
    clearInterval(this._hb); clearInterval(this._helloT);
    this._teardownRtc();
    if (this._mq) this._mq.close();
    this._set('closed');
  };

  TEE.Link = {
    host: function (opts) { return new Session('host', (opts && opts.code) || makeCode(5), opts); },
    join: function (code, opts) { return new Session('join', String(code || '').toUpperCase().replace(/[^A-Z2-9]/g, ''), opts); },
    makeCode: makeCode
  };
})(typeof window !== 'undefined' ? window : globalThis);
