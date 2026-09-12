// Loads the browser scripts into Node for headless checks. © 2026 POCUS Bedside Simulator contributors
// load(files?, dir?) — files are script names resolved in dir (default ../js) or absolute paths.
const fs = require('fs'), path = require('path'), vm = require('vm');
const DEFAULT = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid'];
module.exports = function load(files, dir) {
  const ctx = { console, Math, Float64Array, Float32Array, Uint16Array, Uint8Array, Uint8ClampedArray, Date };
  ctx.globalThis = ctx; vm.createContext(ctx);
  (files || DEFAULT).forEach(f => {
    const p = path.isAbsolute(f) ? f : path.join(dir || path.join(__dirname, '..', 'js'), f + '.js');
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
  });
  return ctx.TEE;
};
module.exports.DEFAULT = DEFAULT;
module.exports.ctxFor = function () { return null; };
