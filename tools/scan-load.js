/* Loads a scan's engine into Node for headless checks (scans/<id>/tools/*.js call it through
   their load.js). A scan's engine = the shared engine files in js/ (the renal engine, never
   edited) + the scan's own files in scans/<id>/js/ — the ones the shared engine lacks or that
   the scan needs in its own version (scans/README.md has the measurement). scans/<id>/scan.json
   lists the load order and which files are shared.

   load(scanDir, files?) — files are short names (resolved own-first, then shared) or absolute
   paths. When `tte` is loaded and the scan has its own windows.js that the list leaves out, the
   window table is loaded right after it (the shared tte.js has no windows of its own). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const SHARED = path.join(__dirname, '..', 'js');

function manifest(scanDir) { return JSON.parse(fs.readFileSync(path.join(scanDir, 'scan.json'), 'utf8')); }

function resolve(scanDir, f) {
  if (path.isAbsolute(f)) return f;
  const own = path.join(scanDir, 'js', f + '.js');
  if (fs.existsSync(own)) return own;
  return path.join(SHARED, f + '.js');
}

module.exports = function load(scanDir, files) {
  const m = manifest(scanDir);
  let list = (files || m.files).slice();
  const ownWindows = fs.existsSync(path.join(scanDir, 'js', 'windows.js'));
  const ti = list.indexOf('tte');
  if (ti >= 0 && ownWindows && !list.includes('windows') && m.shared.includes('tte')) list.splice(ti + 1, 0, 'windows');
  const ctx = { console, Math, JSON, Date, Object, Array, String, Number, Boolean, Error, RegExp, Function, Promise, Map, Set,
    parseInt, parseFloat, isNaN, isFinite, atob, btoa, encodeURIComponent, decodeURIComponent,
    Float64Array, Float32Array, Int32Array, Uint16Array, Uint8Array, Uint8ClampedArray, URLSearchParams, Buffer, TextEncoder, TextDecoder,
    setTimeout, clearTimeout, setInterval, clearInterval, performance };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of list) {
    const p = resolve(scanDir, f);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
  }
  return ctx[m.namespace || 'TEE'];
};
module.exports.manifest = manifest;
module.exports.resolve = resolve;
