/* Proof that each scan pack is its original app's engine: runs scans/<id>/tools/verify.js and
   compares the output with scans/<id>/verify.reference.txt — the original repository's own
   verify.js output, recorded before stripping (see scans/README.md). Timing lines (ms/frame)
   and the original's published-copy check (dist/, STALE PUBLISH) are not compared; everything
   else must match line for line.
   node tools/scans-verify.js [id ...]      exit 1 on any difference */
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'scans');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(ROOT).filter((d) => fs.existsSync(path.join(ROOT, d, 'scan.json')));
const norm = (t) => t.split('\n').filter((l) => !/ms\/frame|dist\/|STALE PUBLISH|^\s*$/.test(l)).map((l) => l.replace(/\s+$/, ''));
let bad = 0;
for (const id of ids) {
  const dir = path.join(ROOT, id);
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(dir, 'tools', 'verify.js')], { cwd: dir, encoding: 'utf8', maxBuffer: 64 << 20 });
  const got = norm((r.stdout || '') + (r.stderr || '')), want = norm(fs.readFileSync(path.join(dir, 'verify.reference.txt'), 'utf8'));
  const diff = [];
  for (let i = 0; i < Math.max(got.length, want.length); i++) if (got[i] !== want[i]) diff.push(`  line ${i + 1}\n    reference: ${want[i] ?? '(none)'}\n    now:       ${got[i] ?? '(none)'}`);
  const last = got[got.length - 1] || '';
  console.log(`${diff.length ? 'DIFF' : 'same'} ${id.padEnd(8)} ${String(got.length).padStart(4)} lines, exit ${r.status}, ${((Date.now() - t0) / 1000).toFixed(0)} s — ${last}`);
  if (diff.length) { bad++; console.log(diff.slice(0, 12).join('\n')); }
}
console.log(bad ? `${bad} scan(s) differ from their original app` : 'every scan matches its original app');
process.exit(bad ? 1 : 0);
