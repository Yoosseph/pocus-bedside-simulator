/* This scan's engine for the headless tools: the shared engine (js/) + this scan's own files
   (../js/), in the order of ../scan.json. See tools/scan-load.js. */
const path = require('path');
const scanLoad = require('../../../tools/scan-load.js');
const DIR = path.join(__dirname, '..');
module.exports = function load(files, dir) {
  if (dir) files = (files || scanLoad.manifest(DIR).files).map((f) => (path.isAbsolute(f) ? f : path.join(dir, f + '.js')));
  return scanLoad(DIR, files);
};
module.exports.DEFAULT = scanLoad.manifest(DIR).files;
