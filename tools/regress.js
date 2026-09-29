/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// regress.js — does the shared engine still draw the OTHER apps' reference images?
// Usage: node tools/regress.js [path-to-other-app-folder]     (default ../fast-simulator-v0.1; also run it against ../gastric-simulator-v0.1)
//
// Loads the other app twice: once entirely from its own folder (OLD), once with THIS package's
// engine files (vec, anatomy, body, echo, tte) in place of its own (NEW), keeping its app files
// (gastric, views, canonical, cases). For every stored canonical state it compares the pose
// and the raster CODES (material and structure per pixel — what scoring reads) pixel by pixel,
// then re-runs the other app's health check under the new engine. Differences are listed as
// old→new material pairs so a change can be judged, not just counted.
const path = require('path'), fs = require('fs');
const other = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'fast-simulator-v0.1'));
const here = path.join(__dirname, '..', 'js'), there = path.join(other, 'js');
const load = require('./load');
const ENGINE = ['vec', 'anatomy', 'body', 'echo', 'tte'];
// the other app's own files, whichever of these it has, in load order (gastric app: gastric, views, canonical, cases; FAST: + abdomen, windows, fluid)
const APP = ['gastric', 'abdomen', 'windows', 'renal', 'bladder', 'views', 'canonical', 'cases', 'fluid'].filter(f => fs.existsSync(path.join(other, 'js', f + '.js')));

const OLD = load(ENGINE.concat(APP).map(f => path.join(there, f + '.js')));
const NEW = load(ENGINE.map(f => path.join(here, f + '.js')).concat(APP.map(f => path.join(there, f + '.js'))));
// the other app's window table (its tte.js carried it; the new tte.js reads it from windows.js)
if (NEW.TTE.setWindows && OLD.TTE.WINDOWS && !Object.keys(NEW.TTE.WINDOWS || {}).length) NEW.TTE.setWindows(JSON.parse(JSON.stringify(OLD.TTE.WINDOWS)), OLD.TTE.ORDER.slice());
if (fs.existsSync(path.join(there, 'windows.js'))) console.log('note: the other app has its own windows.js');

console.log('engine', NEW.ENGINE ? NEW.ENGINE.version : '(unstamped)', '· other app:', other);
let worst = 0, fails = 0;
const name = (T, c) => (T.Anatomy.SIDS[c & 255] || '?') + '/' + (c >> 8);
OLD.Views.LIST.forEach(v => {
  const c = OLD.CANON[v.id]; if (!c) return;
  const run = T => T.Views.withRef(T.Views.BY[v.id], () => {
    const p = T.TTE.pose(v.window, c.state);
    const r = T.Echo.raster(p, v.scoreDepth, 1.2, { bins: 121, step: 1.4 });
    return { p, r, ar: T.Echo.areas(r) };
  });
  const a = run(OLD), b = run(NEW);
  const dp = Math.max(...[0, 1, 2].map(i => Math.abs(a.p.tip[i] - b.p.tip[i]))) + Math.max(...[0, 1, 2].map(i => Math.abs(a.p.n[i] - b.p.n[i])));
  let diff = 0, tot = 0; const pairs = {};
  for (let k = 0; k < a.r.codes.length; k++) {
    if (!a.r.inS[k]) continue; tot++;
    // compare by NAME and material: structure indices are assigned in load order and may shift when an engine file registers new names
    const na = name(OLD, a.r.codes[k]), nb = name(NEW, b.r.codes[k]);
    if (na !== nb) { diff++; const key = na + ' → ' + nb; pairs[key] = (pairs[key] || 0) + 1; }
  }
  const pct = 100 * diff / tot; worst = Math.max(worst, pct);
  const h = NEW.Views.health(v.id);
  if (!h.ok && v.tier !== 'advanced') fails++;
  console.log(`${v.id.padEnd(12)} pose ${dp < 1e-9 ? 'identical' : 'MOVED ' + dp.toFixed(4)}  codes differ ${String(diff).padStart(6)} of ${tot} px (${pct.toFixed(2)} %)  health ${h.ok ? 'ok' : 'FAIL ' + JSON.stringify(h.missing.map(m => m.sid || m)) + JSON.stringify(h.unwanted)}`);
  Object.keys(pairs).sort((x, y) => pairs[y] - pairs[x]).slice(0, 6).forEach(k => console.log('     ', String(pairs[k]).padStart(6), k));
  const ad = Object.keys(Object.assign({}, a.ar, b.ar)).filter(k => Math.abs((a.ar[k] || 0) - (b.ar[k] || 0)) > 0.05).map(k => `${k} ${(a.ar[k] || 0).toFixed(2)}→${(b.ar[k] || 0).toFixed(2)}`);
  if (ad.length) console.log('      areas:', ad.join('  '));
});
console.log(fails ? `${fails} basic view(s) of the other app no longer healthy` : `other app healthy under the new engine; worst image difference ${worst.toFixed(2)} % of pixels`);
process.exit(fails ? 1 : 0);
