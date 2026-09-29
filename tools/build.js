/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// build.js — generate the published dist/ folder.
// Usage: node tools/build.js            (no dependencies; plain node, nothing to install)
//
// WHY. netlify.toml publishes dist/, never the repo root, so the live site serves only what a
// learner needs: one HTML file, one stylesheet, one script, the licence. Everything that
// explains HOW the app was built — SPEC.md, STATUS.md, DECISIONS.md, HANDOFF.md, CLAUDE.md,
// tools/, the contact sheets, every comment, and the five interface files of another simulator
// that this page never loads — simply is not there.
//
// WHAT THIS DOES, in order:
//   1. reads the script list out of index.html, in real load order (never a hand-kept list);
//   2. repacks the three GENERATED data files (canonical, bladder, fluid) as base64 JSON, so the
//      calibrated states and the counted tables are not readable as plain numbers;
//   3. tokenises every file (ES5: no template literals, no regex literals, no eval, no with —
//      all asserted below) and drops the comments;
//   4. renames local variables and functions to short meaningless names;
//   5. renames the shared namespace, whose name advertised the engine this grew out of;
//   6. concatenates the files — semicolon-separated — into one js/sim.js under a short banner;
//   7. writes dist/index.html with that one script tag and every other byte of markup verbatim.
//
// WHAT IT MUST NEVER DO (each is asserted, and the build throws rather than ship a doubt):
//   - change behaviour. Proved outside this script by tools/verify.js against the bundle and by
//     tools/compare.js in a browser; inside it by the guards below.
//   - rename an object property or an object key. Cross-file sharing happens only through
//     namespace properties, tools/verify.js reads the bundle by those same names, and bracket
//     access (state[k], CANON[id]) reaches properties through strings.
//   - change a localStorage key, or any other string literal. The build compares every string
//     literal before and after and throws if the multiset differs — with one documented
//     exception, the engine-lineage string (see LINEAGE below), which no code ever reads.
//   - drop or alter the hidden view-feedback Netlify form; it is extracted from the source markup
//     and from the build's own output and compared byte for byte. If it were dropped, feedback
//     would silently stop arriving.
//
// WHY THE RENAMING IS SAFE WITHOUT A FULL SCOPE ANALYSIS. A name is renamed only if it is
// DECLARED somewhere (var, a function name, a parameter, a catch binding) AND is never used as a
// property or an object key anywhere in the bundle AND never appears inside any string, the
// markup or the stylesheet. Such a name is necessarily a local, and a local cannot be reached by
// name from outside: there is no eval, no with, no new Function, and every file is an IIFE in
// strict mode. The new names are drawn from a shape (_0, _a, _1f, ...) that is checked to occur
// nowhere in the source, so a renamed name can never collide with a kept one — the one way a
// scope-free rename could break. The namespace is the single deliberate exception, and it is
// allowed only after the build proves that name appears in no string, no markup and no CSS.
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist');
const NS_OLD = 'TEE';                 // the shared namespace: names the TEE simulator this grew from
const NS_NEW = 'Z$';                  // meaningless, and asserted to be unused in the source
const BUNDLE = 'js/sim.js';
const BANNER = '/* Renal-GU POCUS Simulator — © 2026 POCUS Bedside Simulator contributors. All rights reserved. */\n';
// The one string the build rewrites: the engine stamp's provenance note, which names the sibling
// simulators. Nothing reads it (tools/verify.js and tools/regress.js read ENGINE.version only),
// so blanking it is invisible to every check; it is reported on every run so it never goes quiet.
const LINEAGE = { key: 'since', file: 'vec.js' };

/* ======================= tokenizer ======================= */
/* Plain ES5 is all this codebase uses, but strings, comments and numbers still have to be exact:
   a stripper that eats a "//" inside a string, or a renamer that treats a property as a local,
   is precisely the failure that would reach the live site unnoticed. */
const WS = /\s/, ID_START = /[A-Za-z_$]/, ID_PART = /[A-Za-z0-9_$]/, DIGIT = /[0-9]/;
const REGEX_PREV = { return: 1, typeof: 1, instanceof: 1, in: 1, of: 1, new: 1, delete: 1, void: 1, case: 1, do: 1, else: 1, throw: 1 };

function tokenize(src, file) {
  const toks = []; let i = 0, sig = null; const n = src.length;
  const push = t => { toks.push(t); if (t.t !== 'ws' && t.t !== 'comment') sig = t; return t; };
  while (i < n) {
    const c = src[i];
    if (WS.test(c)) { let j = i; while (j < n && WS.test(src[j])) j++; push({ t: 'ws', v: src.slice(i, j) }); i = j; continue; }
    if (c === '/' && src[i + 1] === '/') { let j = src.indexOf('\n', i); if (j < 0) j = n; push({ t: 'comment', v: src.slice(i, j) }); i = j; continue; }
    if (c === '/' && src[i + 1] === '*') {
      let j = src.indexOf('*/', i + 2); if (j < 0) throw new Error(file + ': unterminated /* comment');
      push({ t: 'comment', v: src.slice(i, j + 2) }); i = j + 2; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      for (;;) {
        if (j >= n || src[j] === '\n') throw new Error(file + ': unterminated string at ' + i);
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === c) { j++; break; }
        j++;
      }
      push({ t: 'string', v: src.slice(i, j) }); i = j; continue;
    }
    if (c === '`') {                                  // not used by this codebase; handled so the build refuses rather than guesses
      throw new Error(file + ': template literal at ' + i + ' — the tokenizer does not handle these; extend it before shipping');
    }
    if (ID_START.test(c)) { let j = i; while (j < n && ID_PART.test(src[j])) j++; push({ t: 'ident', v: src.slice(i, j) }); i = j; continue; }
    const numHere = DIGIT.test(c) || (c === '.' && DIGIT.test(src[i + 1] || '') &&
      !(sig && (sig.t === 'ident' || sig.t === 'num' || sig.v === ')' || sig.v === ']')));
    if (numHere) {
      let j = i;
      if (c === '0' && /[xXbBoO]/.test(src[i + 1] || '')) { j = i + 2; while (j < n && /[0-9a-fA-F]/.test(src[j])) j++; }
      else {
        while (j < n && DIGIT.test(src[j])) j++;
        if (src[j] === '.' && DIGIT.test(src[j + 1] || '')) { j++; while (j < n && DIGIT.test(src[j])) j++; }
        else if (src[j] === '.' && !ID_START.test(src[j + 1] || '')) j++;          // trailing "1."
        if (/[eE]/.test(src[j] || '') && /[0-9+-]/.test(src[j + 1] || '')) { j += 2; while (j < n && DIGIT.test(src[j])) j++; }
      }
      push({ t: 'num', v: src.slice(i, j) }); i = j; continue;
    }
    if (c === '/') {
      const isRe = !sig || (sig.t === 'punct' && sig.v !== ')' && sig.v !== ']' && sig.v !== '}') || (sig.t === 'ident' && REGEX_PREV[sig.v]);
      if (isRe) {
        let j = i + 1, cls = false;
        for (;;) {
          if (j >= n || src[j] === '\n') throw new Error(file + ': unterminated regex at ' + i);
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false;
          else if (src[j] === '/' && !cls) { j++; break; }
          j++;
        }
        while (j < n && ID_PART.test(src[j])) j++;
        push({ t: 'regex', v: src.slice(i, j) }); i = j; continue;
      }
    }
    push({ t: 'punct', v: c }); i++;
  }
  return toks;
}
const sigOf = toks => toks.filter(t => t.t !== 'ws' && t.t !== 'comment');
const wordsIn = s => s.match(/[A-Za-z_$][A-Za-z0-9_$]*/g) || [];

/* ======================= 1. the file list, from index.html ======================= */
const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cssSrc = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const scriptRe = /[ \t]*<script src="(js\/[^"]+)"><\/script>\n?/g;
const files = []; let m;
while ((m = scriptRe.exec(htmlSrc))) files.push(m[1]);
if (!files.length) throw new Error('index.html loads no js/ scripts — the script-tag pattern must have changed');
/* v0.4: a SECOND page, probe.html (the phone-as-probe page, as in FAST). Its scripts are bundled
   into js/probelink.js by the SAME rename pass, so a name the two share is renamed identically. */
const probeSrc = fs.readFileSync(path.join(ROOT, 'probe.html'), 'utf8');
const probeFiles = []; scriptRe.lastIndex = 0;
while ((m = scriptRe.exec(probeSrc))) probeFiles.push(m[1]);
if (!probeFiles.length) throw new Error('probe.html loads no js/ scripts');
const allFiles = files.concat(probeFiles.filter(f => files.indexOf(f) < 0));
const onDisk = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f);
const unloaded = onDisk.filter(f => allFiles.indexOf(f) < 0);

/* ======================= 2. repack the generated data files ======================= */
/* Each generated file has the shape
     (function (G) { (G.TEE || (G.TEE = {})).NAME = <JSON literal>; <tail> })(typeof window ...);
   The JSON is replaced by JSON.parse(atob("...")) and everything else — above all the tail, which
   re-applies the case once the table is in — is kept verbatim. The compacted JSON is checked to
   parse back to exactly the same value, key order included, before it is used. */
function jsonSpan(src, file) {
  /* anchor on the DATA assignment ")).NAME = {", never on the namespace initialiser "(G.TEE = {})"
     that precedes it on the same line — that mistake packs an empty object and ships no data. */
  const m = /\)\)\s*\.\s*[A-Za-z_$][\w$]*\s*=\s*(?=[[{])/.exec(src);
  if (!m) throw new Error(file + ': not the expected generated shape');
  let i = m.index + m[0].length, depth = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '"') { j++; while (src[j] !== '"') { if (src[j] === '\\') j++; j++; } continue; }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { depth--; if (!depth) return { start: i, end: j + 1 }; }
  }
  throw new Error(file + ': unbalanced JSON literal');
}
const GENERATED = f => /GENERATED by tools\//.test(fs.readFileSync(path.join(ROOT, f), 'utf8').slice(0, 400));
function sameShape(a, b) {                                  // deep equality INCLUDING object key order
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (typeof a !== 'object') return a === b;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) { if (ka[i] !== kb[i]) return false; if (!sameShape(a[ka[i]], b[ka[i]])) return false; }
  return true;
}
const packed = {};
function repack(file, src) {
  const sp = jsonSpan(src, file), text = src.slice(sp.start, sp.end), value = JSON.parse(text);
  let compact = JSON.stringify(value);
  if (!sameShape(JSON.parse(compact), value)) compact = text;       // integer-like keys would reorder; keep the original then
  if (!/^[\x20-\x7e\s]*$/.test(compact)) { packed[file] = 0; return src; }   // btoa/atob are byte-wise: only pack pure ASCII
  const b64 = Buffer.from(compact, 'binary').toString('base64');
  if (Buffer.from(b64, 'base64').toString('binary') !== compact) throw new Error(file + ': base64 round-trip failed');
  packed[file] = { from: text.length, to: b64.length };
  return src.slice(0, sp.start) + 'JSON.parse(atob("' + b64 + '"))' + src.slice(sp.end);
}

/* ======================= 3–5. strip, rename, renumber the namespace ======================= */
const raw = {}, toks = {};
allFiles.forEach(f => {
  let src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  if (GENERATED(f)) src = repack(f, src);
  if (f === 'js/' + LINEAGE.file) {
    const before = src;
    src = src.replace(new RegExp('(\\b' + LINEAGE.key + ':\\s*)\'[^\']*\''), '$1\'\'');
    if (src === before) throw new Error(LINEAGE.file + ': the ' + LINEAGE.key + ' string is no longer where the build expects it');
  }
  raw[f] = src; toks[f] = tokenize(src, f);
});

const all = [].concat.apply([], allFiles.map(f => toks[f]));
/* Regex literals are the one place a "/" is ambiguous — read as division, a regex would swallow
   the code after it; read as a regex, a division would corrupt the expression. Every token the
   tokenizer called a regex must therefore compile as one, and the count is reported on every run
   so that a new one cannot appear unnoticed. A division misread as a regex is caught downstream:
   the bundle would not parse, and tools/compare.js would not match. */
const regexes = all.filter(t => t.t === 'regex');
regexes.forEach(t => {
  const at = t.v.lastIndexOf('/');
  try { new RegExp(t.v.slice(1, at), t.v.slice(at + 1)); }
  catch (e) { throw new Error('read as a regex literal but does not compile: ' + t.v + ' — re-check the tokenizer’s regex/division rule'); }
});

/* names that may never be renamed */
const RESERVED = new Set(('break case catch continue debugger default delete do else finally for function if in instanceof new return switch this throw try typeof var void while with ' +
  'null true false undefined NaN Infinity let const class extends super yield await static get set of ' +
  'window document globalThis console Math JSON Object Array String Number Boolean Date RegExp Error TypeError Function Symbol Promise Set Map ' +
  'localStorage sessionStorage location navigator setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame ' +
  'Uint8Array Uint8ClampedArray Uint16Array Int32Array Float32Array Float64Array ArrayBuffer ImageData atob btoa parseInt parseFloat isNaN isFinite ' +
  'arguments prototype length name constructor module exports require process Buffer').split(/\s+/));

const props = new Set(), keys = new Set(), strWords = new Set(), declared = new Set(), used = new Map();
wordsIn(htmlSrc).forEach(w => strWords.add(w));
wordsIn(probeSrc).forEach(w => strWords.add(w));
wordsIn(cssSrc).forEach(w => strWords.add(w));
{
  const sig = sigOf(all);
  for (let i = 0; i < sig.length; i++) {
    const t = sig[i], prev = sig[i - 1], next = sig[i + 1];
    if (t.t === 'string' || t.t === 'regex') { wordsIn(t.v).forEach(w => strWords.add(w)); continue; }
    if (t.t !== 'ident') continue;
    used.set(t.v, (used.get(t.v) || 0) + 1);
    if (prev && prev.t === 'punct' && prev.v === '.') props.add(t.v);       // a.b  → b is a property
    if (next && next.t === 'punct' && next.v === ':') keys.add(t.v);        // {b: …} and, conservatively, "c ? b : d" and labels
  }
  /* declarations: var lists (at their own bracket depth), function names, parameters, catch bindings */
  let depth = 0, varDepth = -1, expect = false;
  for (let i = 0; i < sig.length; i++) {
    const t = sig[i];
    if (t.t === 'punct') {
      if ('([{'.indexOf(t.v) >= 0) depth++;
      else if (')]}'.indexOf(t.v) >= 0) { depth--; if (varDepth >= 0 && depth < varDepth) varDepth = -1; }
      else if (t.v === ',' && depth === varDepth) expect = true;
      else if (t.v === ';' && depth === varDepth) varDepth = -1;
      continue;
    }
    if (t.t === 'ident' && (t.v === 'var' || t.v === 'let' || t.v === 'const')) { varDepth = depth; expect = true; continue; }
    if (t.t === 'ident' && t.v === 'function') {
      let k = i + 1;
      if (sig[k] && sig[k].t === 'ident') { declared.add(sig[k].v); k++; }              // function name
      if (sig[k] && sig[k].v === '(') { for (k++; sig[k] && sig[k].v !== ')'; k++) if (sig[k].t === 'ident') declared.add(sig[k].v); }  // parameters
      continue;
    }
    if (t.t === 'ident' && t.v === 'catch' && sig[i + 1] && sig[i + 1].v === '(' && sig[i + 2] && sig[i + 2].t === 'ident') { declared.add(sig[i + 2].v); continue; }
    if (t.t === 'ident' && expect) { declared.add(t.v); expect = false; continue; }
    if (t.t === 'ident') expect = false;
  }
}
const renameable = [...declared].filter(v => !props.has(v) && !keys.has(v) && !strWords.has(v) && !RESERVED.has(v) && v !== NS_OLD)
  .sort((a, b) => (used.get(b) || 0) - (used.get(a) || 0) || a.localeCompare(b));

/* new names: a shape that occurs nowhere in the source, so a renamed name can never collide with a kept one */
const ALPHA = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const taken = new Set([...used.keys(), ...strWords, NS_NEW]);
function mint(k) { let s = ''; do { s = ALPHA[k % ALPHA.length] + s; k = Math.floor(k / ALPHA.length) - 1; } while (k >= 0); return '_' + s; }
const map = new Map();
{
  let k = 0;
  for (const v of renameable) { let nn; do { nn = mint(k++); } while (taken.has(nn)); taken.add(nn); map.set(v, nn); }
}
if (used.has(NS_NEW) || strWords.has(NS_NEW)) throw new Error('the new namespace name ' + NS_NEW + ' already occurs in the source — choose another');
if (strWords.has(NS_OLD)) throw new Error('the namespace ' + NS_OLD + ' appears in a string, the markup or the stylesheet — renaming it would break a lookup');

/* ======================= 6. emit one bundle ======================= */
function emit(f) {
  let out = '';
  for (const t of toks[f]) {
    if (t.t === 'comment') { out += /\n/.test(t.v) ? '\n' : ' '; continue; }   // a comment holding a newline IS a line terminator for ASI
    if (t.t === 'ws') { out += /\n/.test(t.v) ? '\n' : ' '; continue; }
    if (t.t === 'ident') { out += t.v === NS_OLD ? NS_NEW : (map.get(t.v) || t.v); continue; }
    out += t.v;
  }
  return out.replace(/\n{2,}/g, '\n').replace(/^[ \n]+/, '');
}
const bundle = BANNER + files.map(emit).join('\n;\n') + '\n';
const PROBE_BUNDLE = 'js/probelink.js';
const probeBundle = BANNER + probeFiles.map(emit).join('\n;\n') + '\n';

/* ======================= guards ======================= */
/* Every string literal of every HAND-WRITTEN file must survive untouched — that is what keeps the
   localStorage keys, the structure ids, the screen-convention values and all user-facing text
   exactly as they were. The three GENERATED files are exempt because packing folds their JSON
   (strings and all) into one base64 literal; their content is guaranteed instead by the
   key-order-aware deep-equality check and the base64 round-trip in repack(). The single allowed
   difference anywhere is the engine-lineage string. */
const handWritten = allFiles.filter(f => !GENERATED(f));
const before = [], after = [];
handWritten.forEach(f => {
  tokenize(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).forEach(t => { if (t.t === 'string') before.push(t.v); });
  toks[f].forEach(t => { if (t.t === 'string') after.push(t.v); });
});
{
  const b = before.slice().sort(), a = after.slice().sort(), diff = [];
  for (let i = 0, j = 0; i < b.length || j < a.length;) {
    if (i < b.length && j < a.length && b[i] === a[j]) { i++; j++; continue; }
    if (j >= a.length || (i < b.length && b[i] < a[j])) diff.push('- ' + b[i++]); else diff.push('+ ' + a[j++]);
  }
  const allowed = diff.length === 2 &&
    diff.some(d => d[0] === '-' && /fast-simulator|gastric-simulator/.test(d)) &&
    diff.some(d => d === "+ ''");
  if (diff.length && !allowed) throw new Error('string literals changed in a hand-written file:\n  ' + diff.slice(0, 12).join('\n  '));
}
const storageKeys = s => [...new Set((s.match(/'[A-Za-z0-9_.]*sim\.[A-Za-z0-9_.]*'/g) || []))].sort();
const keysBefore = storageKeys(allFiles.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('') + htmlSrc + probeSrc);
const keysAfter = storageKeys(bundle + probeBundle + htmlSrc + probeSrc);
if (keysBefore.join('|') !== keysAfter.join('|')) throw new Error('a localStorage key changed: ' + keysBefore + ' → ' + keysAfter);

const formRe = /<form name="view-feedback"[\s\S]*?<\/form>/;
const formIn = htmlSrc.match(formRe);
if (!formIn) throw new Error('the hidden view-feedback form is missing from index.html');

const first = htmlSrc.indexOf('<script src="' + files[0] + '">');
const lastTag = '<script src="' + files[files.length - 1] + '"></script>';
const last = htmlSrc.indexOf(lastTag);
if (first < 0 || last < 0) throw new Error('could not locate the script block in index.html');
const html = htmlSrc.slice(0, first) + '<script src="' + BUNDLE + '"></script>' + htmlSrc.slice(last + lastTag.length);
const formOut = html.match(formRe);
if (!formOut || formOut[0] !== formIn[0]) throw new Error('the hidden view-feedback form did not survive verbatim');
if (/<script src="js\/(?!sim\.js)/.test(html)) throw new Error('dist/index.html still loads a master script');
const pFirst = probeSrc.indexOf('<script src="' + probeFiles[0] + '">');
const pLastTag = '<script src="' + probeFiles[probeFiles.length - 1] + '"></script>';
const pLast = probeSrc.indexOf(pLastTag);
if (pFirst < 0 || pLast < 0) throw new Error('could not locate the script block in probe.html');
const probeHtml = probeSrc.slice(0, pFirst) + '<script src="' + PROBE_BUNDLE + '"></script>' + probeSrc.slice(pLast + pLastTag.length);
if (/<script src="js\/(?!probelink\.js)/.test(probeHtml)) throw new Error('dist/probe.html still loads a master script');

/* the bundle must parse, hold no comment, and still contain no construct the rename argument excludes */
try { new Function(bundle); } catch (e) { fs.writeFileSync(path.join(ROOT, 'dist-broken.js'), bundle); throw new Error('the bundle does not parse: ' + e.message + ' (written to dist-broken.js)'); }
try { new Function(probeBundle); } catch (e) { throw new Error('the probe bundle does not parse: ' + e.message); }
const outToks = tokenize(bundle.slice(BANNER.length), BUNDLE);
if (outToks.some(t => t.t === 'comment')) throw new Error('a comment survived into the bundle');
if (tokenize(probeBundle.slice(BANNER.length), PROBE_BUNDLE).some(t => t.t === 'comment')) throw new Error('a comment survived into the probe bundle');
if (/\beval\s*\(|\bwith\s*\(|new Function/.test(bundle)) throw new Error('the bundle contains eval/with/new Function — the rename argument no longer holds');

/* ======================= write dist/ ======================= */
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'js'), { recursive: true });
fs.writeFileSync(path.join(DIST, BUNDLE), bundle);
fs.writeFileSync(path.join(DIST, 'index.html'), html);
fs.writeFileSync(path.join(DIST, PROBE_BUNDLE), probeBundle);
fs.writeFileSync(path.join(DIST, 'probe.html'), probeHtml);
/* the stylesheet's comments are section labels that sketch the interface still to be built
   ("3D", "case controls (Explore)", "measure", "task panel"), so they go the same way as the
   script comments. CSS comments are inert, but a string-aware scan is still used so that a
   "/*" inside a quoted value could never be mistaken for one. */
function stripCss(src) {
  let out = '', i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") { let j = i + 1; while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
    if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); if (j < 0) throw new Error('styles.css: unterminated comment'); i = j + 2; continue; }
    out += c; i++;
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '');
}
const cssOut = BANNER + stripCss(cssSrc);
if (/\/\*(?!\s*Renal-GU)/.test(cssOut.slice(BANNER.length))) throw new Error('a comment survived into the published stylesheet');
fs.writeFileSync(path.join(DIST, 'styles.css'), cssOut);
fs.copyFileSync(path.join(ROOT, 'LICENSE.txt'), path.join(DIST, 'LICENSE.txt'));

/* ======================= report ======================= */
const srcBytes = files.reduce((s, f) => s + fs.statSync(path.join(ROOT, f)).size, 0);
const kept = [...used.keys()].filter(v => !map.has(v)).length;
console.log('renal build');
console.log('  bundled   ' + files.length + ' scripts in load order from index.html: ' + files.map(f => f.slice(3, -3)).join(' '));
if (unloaded.length) console.log('  NOT bundled (never loaded by the page, so never published): ' + unloaded.map(f => f.slice(3)).join(' '));
Object.keys(packed).forEach(f => { const p = packed[f]; console.log('  packed    ' + f.slice(3) + (p ? ': ' + p.from + ' B of JSON → ' + p.to + ' B of base64' : ': left as text (non-ASCII)')); });
console.log('  lineage   vec.js ENGINE.' + LINEAGE.key + " blanked (named the sibling simulators; no code reads it)");
console.log('  renamed   ' + map.size + ' of ' + used.size + ' identifiers, ' + kept + ' kept (properties, keys, globals, reserved words, anything named in a string, the markup or the CSS)');
console.log('  namespace ' + NS_OLD + ' → ' + NS_NEW + ' (absent from every string, the markup and the stylesheet)');
console.log('  strings   ' + after.length + ' literals unchanged; localStorage keys unchanged: ' + keysBefore.join(' '));
console.log('  regexes   ' + regexes.length + ' regex literal' + (regexes.length === 1 ? '' : 's') + ', each compiles: ' + regexes.map(t => t.v).join(' '));
console.log('  form      hidden view-feedback form survives byte for byte');
console.log('  css       ' + (cssSrc.match(/\/\*/g) || []).length + ' stylesheet comments stripped (section labels naming an interface not yet built)');
console.log('  probe     ' + probeFiles.length + ' scripts from probe.html (' + probeFiles.map(f => f.slice(3, -3)).join(' ') + ') → dist/' + PROBE_BUNDLE + ', same rename pass');
console.log('  wrote     dist/index.html, dist/' + BUNDLE + ', dist/probe.html, dist/' + PROBE_BUNDLE + ', dist/styles.css, dist/LICENSE.txt');
console.log('  size      ' + Math.round(srcBytes / 1024) + ' KB of source → ' + Math.round(bundle.length / 1024) + ' KB bundle');
