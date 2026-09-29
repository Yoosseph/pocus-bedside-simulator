/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* probepage.js — the phone side of the phone-as-probe link (probe.html) (v0.11).

   The phone streams, ~25×/s while anything changes:
     { t:'p', rot, fan, rock,   — degrees, decomposed from the motion sensor (motion.js)
       du, dv,                  — mm of slide accumulated from the drag pad since last frame
       press }                  — 0–1 fraction of the window's press range, or null
   and { t:'z' } when the operator re-zeroes. The simulator sends back
     { t:'win', name, press } whenever the acoustic window changes, which also re-zeroes
   the phone so a tilted grip never jumps the image.

   iOS only grants motion sensors over HTTPS after a user-gesture permission call, so the
   link button doubles as that gesture. From a saved-to-disk copy (file://) the sensors are
   unavailable — the page says so instead of failing silently. */
(function (G) {
  'use strict';
  if (!G.document) return;                     // browser page only — skipped headless
  var TEE = G.TEE, Motion = TEE.Motion, Link = TEE.Link;
  function $(id) { return document.getElementById(id); }

  var tracker = new Motion.Tracker();
  var session = null, motionOn = false, du = 0, dv = 0, lastSent = null;
  var SLIDE_MM_PER_PX = 0.35;

  /* ---------- status ---------- */
  var KIND = { direct: 'direct link', relay: 'via relay' };
  function status(state, detail) {
    var dot = $('statusDot'), txt = $('statusTxt');
    dot.className = state === 'direct' ? 'direct' : state === 'relay' ? 'relay' : (state === 'failed' ? 'bad' : '');
    txt.textContent = state === 'direct' || state === 'relay' ? 'linked' :
      state === 'searching' ? 'searching…' : state === 'connecting' ? 'connecting…' :
      state === 'failed' ? 'failed' : 'not linked';
    $('linkKind').textContent = KIND[state] || '';
    var linked = state === 'direct' || state === 'relay';
    $('probeUI').className = linked ? 'on' : '';
    $('connectCard').style.display = linked ? 'none' : '';
    if (detail) $('connectMsg').textContent = detail;
  }

  /* ---------- sensors ---------- */
  function startSensors(then) {
    function listen() {
      G.addEventListener('deviceorientation', function (ev) {
        var ang = (G.screen && G.screen.orientation && G.screen.orientation.angle) || G.orientation || 0;
        tracker.feed(ev.alpha, ev.beta, ev.gamma, ang);
        motionOn = true;
      });
      then();
    }
    if (G.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (r) {
        if (r === 'granted') listen();
        else { $('connectMsg').textContent = 'Motion access was declined — allow it to steer the probe by tilting.'; then(); }
      }).catch(function () { $('connectMsg').textContent = 'Motion sensors need the online (https) version of this page.'; then(); });
    } else if (G.DeviceOrientationEvent) listen();
    else { $('connectMsg').textContent = 'No motion sensor on this device — the drag pad still slides the probe.'; then(); }
    if (navigator.wakeLock && navigator.wakeLock.request) {           // keep the screen on
      navigator.wakeLock.request('screen').catch(function () { });
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) navigator.wakeLock.request('screen').catch(function () { });
      });
    }
  }

  /* ---------- link ---------- */
  function connect() {
    var code = $('codeIn').value.toUpperCase().replace(/[^A-Z2-9]/g, '');
    if (code.length !== 5) { $('connectMsg').textContent = 'The code has 5 characters.'; return; }
    $('btnConnect').disabled = true;
    $('connectMsg').textContent = '';
    startSensors(function () {
      if (session) session.close();
      session = Link.join(code, { brokers: brokersOverride() });
      var wasLinked = false;
      session.onstatus = function (s, d) {
        status(s, d); $('btnConnect').disabled = false;
        // v0.18: zero at the moment the link first comes up — the phone is lying flat per
        // the instructions, so the flat phone and the (flat-started) probe match exactly
        if ((s === 'relay' || s === 'direct') && !wasLinked) { wasLinked = true; tracker.zero(); du = dv = 0; }
      };
      session.onmessage = function (m) {
        if (m.t === 'win') {
          $('winName').textContent = m.name || '—';
          $('pressWrap').classList.toggle('on', !!m.press);
          if (!m.press) $('press').value = 0;
          tracker.zero(); du = dv = 0;                                // new window, new grip
        }
      };
    });
  }
  function brokersOverride() {                                        // test hook: ?relay=ws://…
    try {
      var m = location.search.match(/[?&]relay=([^&]+)/);
      return m ? [decodeURIComponent(m[1])] : undefined;
    } catch (e) { return undefined; }
  }

  /* ---------- drag pad = slide ---------- */
  var pad = $('pad'), touch = null;
  pad.addEventListener('pointerdown', function (ev) { touch = { x: ev.clientX, y: ev.clientY }; pad.classList.add('touching'); pad.setPointerCapture(ev.pointerId); ev.preventDefault(); });
  pad.addEventListener('pointermove', function (ev) {
    if (!touch) return;
    du += (ev.clientX - touch.x) * SLIDE_MM_PER_PX;                   // screen right = patient's left = +u
    dv -= (ev.clientY - touch.y) * SLIDE_MM_PER_PX;                   // up = cranial = +v
    touch = { x: ev.clientX, y: ev.clientY };
  });
  function endTouch() { touch = null; pad.classList.remove('touching'); }
  pad.addEventListener('pointerup', endTouch); pad.addEventListener('pointercancel', endTouch);

  /* ---------- controls ---------- */
  $('btnConnect').onclick = connect;
  $('codeIn').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') connect(); });
  $('btnZero').onclick = function () { tracker.zero(); du = dv = 0; if (session) session.send({ t: 'z' }); };
  $('btnUnlink').onclick = function () { if (session) { session.close(); session = null; } status('idle'); };
  if (navigator.vibrate) $('btnZero').addEventListener('click', function () { navigator.vibrate(30); });
  // code prefilled from the QR: probe.html#K7Q4M
  var h = (location.hash || '').replace('#', '');
  if (h) { $('codeIn').value = h.toUpperCase(); }

  /* ---------- send loop ---------- */
  setInterval(function () {
    if (!session || (session.state !== 'direct' && session.state !== 'relay')) return;
    var a = motionOn ? tracker.read() : null;
    // v0.20 (Yuriy's field test on v0.19): rotation is right; fan ("tilting") and rock
    // ("rocking") each moved opposite to the intended direction — so exactly those two
    // signs are flipped here, and NOTHING else. Do not "clean this up" into motion.js:
    // the v0.11 motion math is the locked baseline and rotation must stay untouched.
    var msg = {
      t: 'p',
      rot: a ? Math.round(a.rot * 10) / 10 : 0,
      fan: a ? -Math.round(a.fan * 10) / 10 : 0,
      rock: a ? -Math.round(a.rock * 10) / 10 : 0,
      du: Math.round(du * 10) / 10, dv: Math.round(dv * 10) / 10,
      press: $('pressWrap').classList.contains('on') ? (+$('press').value) / 100 : null,
      m: !!a
    };
    du = dv = 0;
    var key = JSON.stringify([msg.rot, msg.fan, msg.rock, msg.press]);
    if (!msg.du && !msg.dv && key === lastSent) return;               // nothing changed
    lastSent = key;
    session.send(msg);
    $('aRot').textContent = Math.round(msg.rot) + '°';
    $('aFan').textContent = Math.round(msg.fan) + '°';
    $('aRock').textContent = Math.round(msg.rock) + '°';
  }, 40);
})(typeof window !== 'undefined' ? window : globalThis);
