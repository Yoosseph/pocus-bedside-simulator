/* © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later */
// Loads the browser scripts into Node for headless checks.
// load(files?, dir?) — files are script names resolved in dir (default ../js) or absolute paths.
//
// RENAL_BUNDLE=dist/js/sim.js node tools/verify.js
//   runs the checks against the SINGLE PUBLISHED BUNDLE instead of the master js/ files, so every
//   test in verify.js is applied to the code the public actually gets. The namespace is renamed by
//   the build, so it is discovered rather than assumed.
//
// THERE IS NO `document` HERE, ON PURPOSE (v0.3, as in FAST). The bundle carries the interface
// files too (torsoui.js, profile.js, feedback.js, app.js); the two that touch the page begin with
// `if (!G.document) return;` and so do nothing in Node. The engine state these tools measure is
// therefore the engine's own, with no DOM stub to go wrong. (v0.2 needed a no-op DOM proxy because
// preview.js wired itself up unconditionally; preview.js is gone.)
const fs = require('fs'), path = require('path'), vm = require('vm');
const DEFAULT = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid', 'coach'];

module.exports = function load(files, dir) {
  /* v0.4: the pairing layer (link.js) and its offline test need real timers, a WebSocket client
     and crypto (as in FAST). The engine files never touch them. */
  const ctx = { console, Math, Float64Array, Float32Array, Uint16Array, Uint8Array, Uint8ClampedArray, Date, JSON, Object, Array, String, Number, Boolean, atob, btoa, isNaN, isFinite, parseInt, parseFloat,
    setTimeout, clearTimeout, setInterval, clearInterval, performance, crypto, URLSearchParams, TextEncoder, TextDecoder, Buffer,
    WebSocket: typeof WebSocket !== 'undefined' ? WebSocket : undefined };
  const bundle = process.env.RENAL_BUNDLE;
  if (bundle) {
    ctx.globalThis = ctx; vm.createContext(ctx);
    const p = path.isAbsolute(bundle) ? bundle : path.join(process.cwd(), bundle);
    if (!fs.existsSync(p)) throw new Error('RENAL_BUNDLE ' + p + ' does not exist — run node tools/build.js first');
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
    for (const k of Object.keys(ctx)) { const v = ctx[k]; if (v && typeof v === 'object' && v.Views && v.Renal && v.Echo) return v; }
    throw new Error('the bundle defined no namespace');
  }
  ctx.globalThis = ctx; vm.createContext(ctx);
  (files || DEFAULT).forEach(f => {
    const p = path.isAbsolute(f) ? f : path.join(dir || path.join(__dirname, '..', 'js'), f + '.js');
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
  });
  return ctx.TEE;
};
module.exports.DEFAULT = DEFAULT;
module.exports.ctxFor = function () { return null; };
