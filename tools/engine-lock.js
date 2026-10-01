// Guards the rule "the ultrasound engine is loaded unchanged".
// node tools/engine-lock.js          check js/*.js against tools/engine.lock.json (exit 1 on any change)
// node tools/engine-lock.js --write  record the current hashes (only after a deliberate, agreed engine change + verify.js)
// Hashes are taken on LF-normalised text, so a Windows CRLF checkout does not count as a change.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, '..', 'js'), LOCK = path.join(__dirname, 'engine.lock.json');
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js')).sort();
const now = {};
for (const f of files) now[f] = crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
if (process.argv.includes('--write')) { fs.writeFileSync(LOCK, JSON.stringify(now, null, 2) + '\n'); console.log(`wrote ${files.length} engine hashes`); process.exit(0); }
const was = JSON.parse(fs.readFileSync(LOCK, 'utf8'));
let bad = 0;
for (const f of new Set([...Object.keys(was), ...Object.keys(now)])) {
  if (was[f] !== now[f]) { bad++; console.log(`CHANGED ${f}: ${!was[f] ? 'new file' : !now[f] ? 'missing' : 'content differs'}`); }
}
console.log(bad ? `${bad} engine file(s) differ from the lock` : `engine unchanged (${files.length} files)`);
process.exit(bad ? 1 : 0);
