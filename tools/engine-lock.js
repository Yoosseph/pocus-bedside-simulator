// Guards the rule "the ultrasound engine is loaded unchanged".
// node tools/engine-lock.js          check js/*.js and scans/*/js/*.js against tools/engine.lock.json (exit 1 on any change)
// node tools/engine-lock.js --write  record the current hashes (only after a deliberate, agreed engine change + verify.js)
// Hashes are taken on LF-normalised text, so a Windows CRLF checkout does not count as a change.
// Keys: the shared engine's files by name ("echo.js"); a scan's own files as "scans/<id>/<file>".
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), LOCK = path.join(__dirname, 'engine.lock.json');
const hash = (p) => crypto.createHash('sha256').update(fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const now = {};
let shared = 0, own = 0;
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).sort()) { now[f] = hash(path.join(ROOT, 'js', f)); shared++; }
const scans = fs.existsSync(path.join(ROOT, 'scans')) ? fs.readdirSync(path.join(ROOT, 'scans')).filter(d => fs.existsSync(path.join(ROOT, 'scans', d, 'js'))).sort() : [];
for (const id of scans) for (const f of fs.readdirSync(path.join(ROOT, 'scans', id, 'js')).filter(f => f.endsWith('.js')).sort()) { now[`scans/${id}/${f}`] = hash(path.join(ROOT, 'scans', id, 'js', f)); own++; }
if (process.argv.includes('--write')) { fs.writeFileSync(LOCK, JSON.stringify(now, null, 2) + '\n'); console.log(`wrote ${shared + own} engine hashes`); process.exit(0); }
const was = JSON.parse(fs.readFileSync(LOCK, 'utf8'));
let bad = 0;
for (const f of new Set([...Object.keys(was), ...Object.keys(now)])) {
  if (was[f] !== now[f]) { bad++; console.log(`CHANGED ${f}: ${!was[f] ? 'new file' : !now[f] ? 'missing' : 'content differs'}`); }
}
console.log(bad ? `${bad} engine file(s) differ from the lock` : `engine unchanged (${shared} files) · scans unchanged (${own} files in ${scans.length} scans)`);
process.exit(bad ? 1 : 0);
