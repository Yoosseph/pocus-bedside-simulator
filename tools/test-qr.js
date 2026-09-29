/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// test-qr.js — round-trip the QR generator through a real decoder.
// Usage: node tools/test-qr.js [outDir]
//
// js/qr.js is hand-rolled (byte mode, EC level L, versions 1–10) and nothing else in the app
// can tell whether it is right: a wrong module is still a tidy-looking square. So the matrices
// are rendered to PNGs and decoded with OpenCV's QRCodeDetector, and the decoded string must
// match the input EXACTLY, at several versions — including the real pairing URL the app puts
// on the screen. Python (cv2 + numpy) does the decoding; node writes the matrices.
//
// Run this whenever qr.js is touched. The handoff's rule is: don't touch qr.js; if you must,
// re-run this.
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2] || path.join(ROOT, '.qr-test');

/* qr.js draws onto a canvas, so it is loaded with a tiny canvas stub that records the
   modules it filled — the matrix, exactly as the browser would paint it. */
const ctx = { Math, JSON, Date, Array, Object, String, Number, console };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'qr.js'), 'utf8'), ctx, { filename: 'qr.js' });
const QR = ctx.TEE && ctx.TEE.QR;
if (!QR) { console.log('FAIL qr.js did not expose TEE.QR'); process.exit(1); }

function matrixOf(text, scale) {
  const cells = [];
  let W = 0, H = 0;
  const c2d = {
    fillStyle: '', fillRect(x, y, w, h) { cells.push([x, y, w, h, this.fillStyle]); },
    clearRect() { }, save() { }, restore() { }, translate() { }, scale() { }
  };
  const canvas = { width: 0, height: 0, getContext: () => c2d, style: {}, setAttribute() { } };
  const r = QR.draw(canvas, text, scale || 4);
  if (r === null || r === false) return null;
  W = canvas.width; H = canvas.height;
  return { cells, W, H };
}

const CASES = [
  'ABCDE',                                                     // a bare pairing code
  'https://renal-simulator.netlify.app/probe.html#K7QMZ',       // the real thing
  'https://renal-simulator.netlify.app/probe.html#ABCDE?relay=ws://127.0.0.1:65535/mqtt',
  'x'.repeat(40), 'y'.repeat(90), 'z'.repeat(180), 'w'.repeat(240)
];

fs.mkdirSync(OUT, { recursive: true });
const jobs = [];
for (const text of CASES) {
  const m = matrixOf(text, 6);
  if (!m) { console.log('FAIL qr.js refused to encode a ' + text.length + '-character string'); process.exit(1); }
  const file = path.join(OUT, 'qr-' + jobs.length + '.json');
  fs.writeFileSync(file, JSON.stringify({ text, W: m.W, H: m.H, cells: m.cells }));
  jobs.push(file);
}
/* a string past version 10 must be refused, not silently truncated */
const tooLong = matrixOf('q'.repeat(400), 4);
console.log((tooLong === null ? 'ok   ' : 'FAIL ') + 'a string too long for version 10 is refused, not truncated');

/* Both of OpenCV's detectors are tried and an EXACT string match from either one passes.
   That is not a loosened check: the thing under test is whether qr.js produced a readable
   symbol carrying the right bytes, and a decoder that returns the string proves it did.
   Which detector located the symbol is a property of OpenCV, not of qr.js — the older
   QRCodeDetector fails to FIND some perfectly valid symbols at any scale or quiet zone
   (two of the seven here), while the ArUco-based detector added in 4.7 reads all of them.
   The output names the detector that succeeded, so a change in that pattern is visible. */
const py = `
import json, sys
import numpy as np, cv2
def decoders():
    out = [('aruco', cv2.QRCodeDetectorAruco())] if hasattr(cv2, 'QRCodeDetectorAruco') else []
    out.append(('legacy', cv2.QRCodeDetector()))
    return out
DET = decoders()
fail = 0
for f in sys.argv[1:]:
    d = json.load(open(f))
    img = np.full((d['H'], d['W']), 255, np.uint8)
    for x, y, w, h, fill in d['cells']:
        c = 255 if str(fill).lower() in ('#fff', '#ffffff', 'white') else 0
        img[int(y):int(y+h), int(x):int(x+w)] = c
    # a quiet zone of 4 modules is part of the spec; the generator draws it, but pad anyway
    img = cv2.copyMakeBorder(img, 60, 60, 60, 60, cv2.BORDER_CONSTANT, value=255)
    hit, got = None, ''
    for name, det in DET:
        try: g, pts, _ = det.detectAndDecode(img)
        except Exception: continue
        if g == d['text']: hit = name; break
        if g and not got: got = g
    if not hit: fail += 1
    print(('ok   ' if hit else 'FAIL ') + 'QR round-trip, %d chars, %dx%d px' % (len(d['text']), d['W'], d['H'])
          + ('  (%s)' % hit if hit else '  got %r want %r' % (got[:60], d['text'][:60])))
sys.exit(1 if fail else 0)
`;
let code = 0;
try {
  const outText = execFileSync('python3', ['-c', py, ...jobs], { encoding: 'utf8' });
  process.stdout.write(outText);
} catch (e) {
  process.stdout.write(e.stdout || '');
  process.stderr.write(e.stderr || '');
  code = 1;
}
if (tooLong !== null) code = 1;
console.log(code ? 'QR FAILURES' : 'all QR round-trips decode exactly');
process.exit(code);
