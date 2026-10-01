/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// check.js — run the whole verification checklist in order and report one verdict.
// Usage: node tools/check.js [--fast] [--fast-app ../fast-simulator-v0.8]
//
// New in v0.3 (ported from the FAST app's runner), so nothing gets skipped by accident before a
// delivery. It rebuilds dist/ FIRST — the build is the last step before zipping, and a stale
// dist/ is the one way this setup fails silently — then runs, in order:
//
//   1  node tools/verify.js                        the app's own health check, source
//   2  RENAL_BUNDLE=dist/js/sim.js verify.js       the same check against the PUBLISHED copy;
//                                                  its output must equal step 1's line for line
//                                                  (bar the timings and the freshness line)
//   3  node tools/regress.js <FAST folder>         the shared engine must leave FAST's images as
//                                                  they were (skipped if no FAST folder is found)
//   4  node tools/test-motion.js                   phone motion maths + the flat-phone start (v0.4)
//   5  node tools/test-link.js                     pairing end to end, offline, via mini-broker
//   6  node tools/test-qr.js                       the QR code round-trips through a real decoder
//   7  node tools/compare.js                       source vs dist in a real browser
//   8  node tools/test-phone.js                    pairing, flat start, HD, freeze/save/depth on dist/
//   9  node tools/shot-body.js                     the indicator words agree across both body
//                                                  drawings and the readout, and every label fits
//   6b/6c node tools/test-coach.js                 Acquire's sentences and Measure's arithmetic, on the source
//                                                  and on the published bundle (v0.7)
//   10 node tools/test-modes.js                    Acquire and Measure on the built page, in a browser (v0.7)
//
// Screenshots land in .checks/ — look at them. That folder is gitignored and never published.
// --fast skips the browser runs.
const { spawnSync } = require('child_process');
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const fast = process.argv.includes('--fast');
const fi = process.argv.indexOf('--fast-app');
const FAST_APP = fi > 0 ? path.resolve(process.argv[fi + 1]) :
  ['fast-simulator-v0.8', 'fast-simulator-v0.1'].map(d => path.join(ROOT, '..', d)).find(d => fs.existsSync(d));

function run(label, args, env) {
  const t0 = Date.now();
  process.stdout.write('\n' + '='.repeat(78) + '\n' + label + '\n' + '='.repeat(78) + '\n');
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: ['inherit', 'pipe', 'inherit'], env: { ...process.env, ...(env || {}) } });
  const out = (r.stdout || '').toString();
  process.stdout.write(out);
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const skipped = /^SKIPPED|^Playwright not installed/m.test(out);
  return { label, code: r.status == null ? 1 : r.status, secs, skipped, out };
}
const results = [];
results.push(run('0. build dist/ (always first: dist/ is what the public gets)', ['tools/build.js']));
const v1 = run('1. verify.js — the source', ['tools/verify.js']); results.push(v1);
const v2 = run('2. verify.js — the PUBLISHED bundle', ['tools/verify.js'], { RENAL_BUNDLE: 'dist/js/sim.js' });
{
  const norm = t => t.split('\n').filter(l => !/ms\/frame|^dist\/ is current|^STALE/.test(l)).join('\n');
  if (norm(v1.out) !== norm(v2.out)) { process.stdout.write('\nFAIL: the bundle\'s verify output differs from the source\'s\n'); v2.code = v2.code || 1; }
  else process.stdout.write('\nthe bundle\'s verify output equals the source\'s, line for line\n');
}
results.push(v2);
if (FAST_APP) results.push(run('3. regress.js — the shared engine against ' + path.basename(FAST_APP), ['tools/regress.js', FAST_APP]));
else { process.stdout.write('\nSKIPPED 3: no FAST folder beside this one\n'); results.push({ label: '3. regress.js (no FAST folder found)', code: 0, secs: '0', skipped: true }); }
results.push(run('4. test-motion.js — phone motion maths and the flat-phone start', ['tools/test-motion.js']));
results.push(run('5. test-link.js — pairing end to end, offline', ['tools/test-link.js']));
results.push(run('6. test-qr.js — QR round-trip through a real decoder', ['tools/test-qr.js', '.checks/qr']));
/* v0.7: Acquire's sentences and Measure's arithmetic, headless, on the source AND on the published bundle */
results.push(run('6b. test-coach.js — Acquire feedback and Measure scoring, source', ['tools/test-coach.js']));
results.push(run('6c. test-coach.js — the same against the PUBLISHED bundle', ['tools/test-coach.js'], { RENAL_BUNDLE: 'dist/js/sim.js' }));
if (!fast) {
  results.push(run('7. compare.js — source vs dist in a browser', ['tools/compare.js', '.checks/compare']));
  /* the v0.7 fault in FAST was a picture that passed every assertion and still told Yuriy the
     opposite of the truth: this step fails on a disagreement, and the images it writes are
     there to be LOOKED AT. */
  results.push(run('8. test-phone.js — pairing, flat start, HD, freeze, save and depth on the BUILT pages', ['tools/test-phone.js', '.checks/phone']));
  results.push(run('9. shot-body.js — the indicator words agree across both body drawings', ['tools/shot-body.js', '.checks/body']));
  results.push(run('10. test-modes.js — Acquire and Measure in a browser, on the BUILT page', ['tools/test-modes.js', '.checks/modes']));
} else process.stdout.write('\n(--fast: skipped compare.js, test-phone.js and shot-body.js, the browser runs)\n');

process.stdout.write('\n' + '='.repeat(78) + '\nSUMMARY\n' + '='.repeat(78) + '\n');
let bad = 0, skipped = 0;
for (const r of results) {
  if (r.code) bad++; else if (r.skipped) skipped++;
  process.stdout.write((r.code ? 'FAILED  ' : r.skipped ? 'SKIPPED ' : 'passed  ') + String(r.secs).padStart(4) + ' s   ' + r.label + '\n');
}
if (skipped) process.stdout.write('\n' + skipped + ' step(s) could not run — read their output above. A skip is not a pass.\n');
process.stdout.write(bad ? '\n' + bad + ' STEP(S) FAILED — do not ship this\n' : skipped ? '\nno failures, but ' + skipped + ' step(s) were skipped\n' : '\nall checks pass\n');
process.exit(bad ? 1 : 0);
