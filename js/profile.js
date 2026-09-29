/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* profile.js — light email sign-in; progress kept in this browser's localStorage.

   Not authentication. No password, no server: the email is simply the name of a local
   profile so several learners can share one device (switch user, export, erase).
   Exposes TEE.Profile. */
(function (G) {
  'use strict';
  var TEE = G.TEE;
  var KEY = 'renalsim.profiles.v1', CUR = 'renalsim.current.v1', GUEST = 'guest';
  var EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
  var mem = null;   // fallback when storage is unavailable

  function blank() { return { created: new Date().toISOString(), acquire: {}, measure: { n: 0, passed: 0, best: null, last: null }, identify: {}, explored: {}, rounds: [] }; }
  function readAll() {
    try { var s = localStorage.getItem(KEY); return s ? JSON.parse(s) : {}; } catch (e) { return mem || (mem = {}); }
  }
  function writeAll(all) {
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { mem = all; }
  }
  function current() { try { return localStorage.getItem(CUR) || GUEST; } catch (e) { return GUEST; } }
  function setCurrent(id) { try { localStorage.setItem(CUR, id); } catch (e) { /* session only */ } }

  var P = {
    GUEST: GUEST,
    valid: function (email) { return EMAIL_RE.test(String(email || '').trim()); },
    id: function () { return current(); },
    isGuest: function () { return current() === GUEST; },
    list: function () { return Object.keys(readAll()).filter(function (k) { return k !== GUEST; }).sort(); },
    data: function () {
      var all = readAll(), id = current();
      if (!all[id]) { all[id] = blank(); writeAll(all); }
      if (!all[id].measure) all[id].measure = { n: 0, passed: 0, best: null, last: null };
      return all[id];
    },
    update: function (fn) {
      var all = readAll(), id = current();
      if (!all[id]) all[id] = blank();
      fn(all[id]);
      writeAll(all);
      return all[id];
    },
    signIn: function (email) {
      var id = String(email).trim().toLowerCase(), all = readAll();
      if (!all[id]) {
        all[id] = blank();
        // first sign-in on this device inherits anything done as guest
        if (all[GUEST] && current() === GUEST) { var g = all[GUEST]; all[id] = g; all[id].created = new Date().toISOString(); delete all[GUEST]; }
      }
      writeAll(all); setCurrent(id);
    },
    signOut: function () { setCurrent(GUEST); },
    exportJSON: function () {
      return JSON.stringify({ app: 'Renal-GU POCUS Simulator', exported: new Date().toISOString(), profile: current(), data: P.data() }, null, 2);
    },
    erase: function () {
      var all = readAll(), id = current();
      delete all[id]; writeAll(all); setCurrent(GUEST);
    },
    /* summary numbers for the header */
    summary: function (views) {
      var d = P.data(), stars = 0, passed = 0, idN = 0, idOK = 0;
      views.forEach(function (v) {
        var a = d.acquire[v.id]; if (a && a.best) { stars += a.best; passed++; }
        var i = d.identify[v.id]; if (i) { idN += i.seen; idOK += i.correct; }
      });
      return { stars: stars, passed: passed, idN: idN, idOK: idOK };
    }
  };
  TEE.Profile = P;
})(typeof window !== 'undefined' ? window : globalThis);
