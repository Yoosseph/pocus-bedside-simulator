// Loads the browser scripts into Node for headless checks. © 2026 POCUS Bedside Simulator contributors
// load(files?, dir?) — files are script names resolved in dir (default ../js) or absolute paths.
//
// RENAL_BUNDLE=dist/js/sim.js node tools/verify.js
//   runs the checks against the SINGLE PUBLISHED BUNDLE instead of the master js/ files, so every
//   test in verify.js is applied to the code the public actually gets. The bundle ends with
//   preview.js, which wires up the page as soon as it loads, so it is run inside a no-op DOM: a
//   proxy that answers every property with itself, a setTimeout that never fires (so the deferred
//   first render is not attempted), and a real window object the bundle can hang its namespace on.
//   The namespace is renamed by the build, so it is discovered rather than assumed.
const fs = require('fs'), path = require('path'), vm = require('vm');
const DEFAULT = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid'];

function noop() {                                  // answers any property, call or construction with itself
  const f = function () { return P; };
  const P = new Proxy(f, {
    get(t, k) {
      if (k === 'toString' || k === 'valueOf' || k === Symbol.toPrimitive) return () => '';
      if (k === Symbol.iterator) return function* () { };
      if (k === 'length') return 0;
      return P;
    },
    set() { return true; },
    apply() { return P; },
    construct() { return P; }
  });
  return P;
}

module.exports = function load(files, dir) {
  const ctx = { console, Math, Float64Array, Float32Array, Uint16Array, Uint8Array, Uint8ClampedArray, Date, JSON, Object, Array, String, Number, Boolean, atob, btoa, isNaN, isFinite, parseInt, parseFloat };
  const bundle = process.env.RENAL_BUNDLE;
  if (bundle) {
    const win = {
      document: noop(), navigator: noop(), location: noop(),
      localStorage: { getItem: () => null, setItem: () => { }, removeItem: () => { } },
      matchMedia: () => ({ matches: false, addListener: () => { } }),
      addEventListener: () => { }, removeEventListener: () => { },
      setTimeout: () => 0, clearTimeout: () => { }, requestAnimationFrame: () => 0,
      devicePixelRatio: 1, ImageData: function () { }, innerWidth: 1400, innerHeight: 900
    };
    win.window = win; win.self = win;
    ctx.window = win; ctx.globalThis = ctx;
    /* preview.js reaches document, setTimeout and the rest as bare globals, not through window */
    ['document', 'navigator', 'location', 'localStorage', 'matchMedia', 'addEventListener', 'removeEventListener',
      'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'ImageData'].forEach(k => { ctx[k] = win[k]; });
    vm.createContext(ctx);
    const before = new Set(Object.keys(win));
    const p = path.isAbsolute(bundle) ? bundle : path.join(process.cwd(), bundle);
    if (!fs.existsSync(p)) throw new Error('RENAL_BUNDLE ' + p + ' does not exist — run node tools/build.js first');
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
    const added = Object.keys(win).filter(k => !before.has(k));
    const ns = added.find(k => win[k] && typeof win[k] === 'object' && win[k].Views) || added[0];
    if (!ns) throw new Error('the bundle defined no namespace on window');
    return win[ns];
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
