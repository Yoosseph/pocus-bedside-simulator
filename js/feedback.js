/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
/* feedback.js — per-view comments to the author via Netlify Forms.

   Posts to the hidden static form "view-feedback" declared in index.html. Netlify detects
   that form at deploy time; turn on email notifications for it in the Netlify dashboard
   (Site configuration → Notifications → Emails) and every comment is emailed.
   Opened from a local file there is nothing to post to, so the comment is offered on the
   clipboard with the view reference attached — never silently lost.
   Exposes TEE.Feedback. */
(function (G) {
  'use strict';
  var TEE = G.TEE, FORM = 'view-feedback';

  function isLocal() { return G.location && G.location.protocol === 'file:'; }

  function encode(p) {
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
    return new Promise(function (res, rej) {
      try { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); res(); } catch (e) { rej(e); }
    });
  }

  function submit(p) {
    if (isLocal()) return Promise.reject({ reason: 'local', message: 'Sending needs the published site — this copy is running from a file on your computer.' });
    return fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: encode(p) })
      .then(function (r) { if (!r.ok) throw 0; return true; })
      .catch(function () { throw { reason: 'unavailable', message: 'Could not send right now.' }; });
  }

  TEE.Feedback = { submit: submit, asText: asText, copy: copy, isLocal: isLocal, FORM: FORM };
})(typeof window !== 'undefined' ? window : globalThis);
