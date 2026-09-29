/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// compare.js — prove dist/ behaves exactly like the master sources, in a real browser.
// Usage: node tools/compare.js [outDir]
//
// Ported from the FAST Exam Simulator v0.8 for the renal v0.3 interface (the v0.2 version drove
// the preview page, which is gone). Opens index.html and dist/index.html side by side from
// file://, drives both through the same states in all three windows and every case control, and compares the ultrasound canvas, the two body
// drawings and every readout byte for byte. Also records console errors from each.
//
// Unlike tools/build.js this one needs Playwright, so it is a developer convenience rather
// than part of the build. If it cannot find Playwright it says so and exits 0 — the check
// that must never be skipped is the pair of verify.js runs, which need nothing but node.
//
// The high-detail pass lands asynchronously, so the state-by-state rows run with Detail off
// and the pass is compared on its own: Detail forced to High then Max, hdLast CLEARED first
// and then waited on (it is sticky, and waiting without clearing is satisfied by a pass that
// landed minutes earlier), then the canvases are hashed.
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.log('Playwright not installed — skipping the browser comparison.'); process.exit(0); }
const path = require('path'), fs = require('fs'), crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2] || path.join(ROOT, '.compare');
const EXEC = process.env.CHROMIUM_PATH || null;

// every state is driven through the namespace, whose name build.js changes in the bundle
const NS = `(window.TEE||Object.keys(window).map(function(k){return window[k]}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo})[0])`;
const DRIVE = `(function(s){
  var N = ${NS}, a = window.RenalApp, R = N.Renal;
  if (s.theme) document.documentElement.setAttribute('data-theme', s.theme);
  if (s.normal) { var K = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' }; R.kidneyPreset('right', K); R.kidneyPreset('left', K);
    R.setCase({ bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'f' }); }
  if (s.win) a.setWindow(s.win);
  if (s.view) { var v = N.Views.BY[s.view]; a.setWindow(v.window); a.state = N.TTE.clampState(v.window, N.Views.canon(s.view).state); a.imgDepth = v.scoreDepth; }
  if (s.probe) { a.state = N.TTE.clampState(a.win, s.probe); }
  if (s.depth) a.imgDepth = s.depth;
  if (s.conv) a.setConvention(s.conv);
  if (s.detail) a.setDetail(s.detail);
  if (s.labels != null) { if (a.labels !== s.labels) a.toggleLabels(); }
  a.set({});
  return true;
})`;
/* the case controls are driven by CLICKING them, exactly as a learner does */
const CLICK = `(function(sel){ var b = document.querySelector(sel); if (!b) throw new Error('no ' + sel); b.click(); return true; })`;
const GRAB = `(function(){
  var out = {};
  var e = document.getElementById('echo'); out.echo = e ? e.toDataURL() : null;
  var t = document.querySelector('.torso-svg'); out.torso = t ? t.outerHTML : null;
  var r = document.querySelector('.ring-svg'); out.ring = r ? r.outerHTML : null;
  out.near = (document.getElementById('nearName') || {}).textContent || '';
  out.teach = (document.getElementById('nearTeach') || {}).textContent || '';
  out.img = (document.getElementById('imgLine') || {}).textContent || '';
  out.caseLine = (document.getElementById('caseLine') || {}).textContent || '';
  out.pressed = [].slice.call(document.querySelectorAll('.side button[aria-pressed="true"]')).map(function(b){return b.textContent;}).join('|');
  out.readouts = [].slice.call(document.querySelectorAll('#readouts dd')).map(function(d){return d.textContent;}).join('|');
  out.scr = (document.getElementById('scrCase') || {}).textContent || '';
  return out;
})`;
const h = s => (s == null ? 'null' : crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 16));

/* count how many pixels differ between two PNG buffers, and by how much. Decoded in the page
   we already have open — no image library to install. */
let measurePage = null;
async function measureDiff(a, b) {
  const png = buf => 'data:image/png;base64,' + buf.toString('base64');
  return measurePage.evaluate(async ([A, B]) => {
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
    const [ia, ib] = await Promise.all([load(A), load(B)]);
    const w = Math.max(ia.width, ib.width), hh = Math.max(ia.height, ib.height);
    const grab = im => { const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, hh).data; };
    const da = grab(ia), db = grab(ib);
    let n = 0, worst = 0;
    for (let i = 0; i < da.length; i += 4) {
      let d = 0;
      for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(da[i + k] - db[i + k]));
      if (d) { n++; if (d > worst) worst = d; }
    }
    return { n, worst, frac: n / (w * hh) };
  }, [png(a), png(b)]);
}

/* the grid: every view, every case control (clicked), both sexes, the depth control, the
   screen convention, labels, a rib shadow and a hand-moved probe */
const STATES = [
  { name: 'R kidney long · normal case', s: { normal: true, view: 'rk-long', detail: 'off', labels: true } },
  { name: 'R kidney long · mild', click: '#hydroSeg [data-hydro="mild"]', s: {} },
  { name: 'R kidney long · moderate', click: '#hydroSeg [data-hydro="moderate"]', s: {} },
  { name: 'R kidney long · severe', click: '#hydroSeg [data-hydro="severe"]', s: {} },
  { name: 'R kidney long · severe, small', click: '#sizeSeg [data-size="small"]', s: {} },
  { name: 'R kidney long · thin cortex', click: '#cortexSeg [data-cortex="thin"]', s: {} },
  { name: 'R kidney long · bright', click: '#echoSeg [data-echo="increased"]', s: {} },
  { name: 'R kidney short', s: { view: 'rk-short' } },
  { name: 'R kidney long · cyst', clicks: ['#sizeSeg [data-size="normal"]', '#cortexSeg [data-cortex="normal"]', '#echoSeg [data-echo="normal"]', '#hydroSeg [data-hydro="none"]', '#extraSeg [data-extra="cyst"]'], s: { view: 'rk-long' } },
  { name: 'R kidney long · complex cyst', click: '#extraSeg [data-extra="complex"]', s: {} },
  { name: 'R kidney long · parapelvic', click: '#extraSeg [data-extra="parapelvic"]', s: {} },
  { name: 'R kidney long · mass', click: '#extraSeg [data-extra="mass"]', s: {} },
  { name: 'R kidney long · extra-renal pelvis', click: '#extraSeg [data-extra="erp"]', s: {} },
  { name: 'R kidney long · stone', click: '#extraSeg [data-extra="stone"]', s: {} },
  { name: 'R kidney long · dilated vessels', click: '#extraSeg [data-extra="vessels"]', s: {} },
  { name: 'R kidney long · prominent pyramids', click: '#extraSeg [data-extra="prominent"]', s: {} },
  { name: 'right flank · the home position', click: '#extraSeg [data-extra="none"]', s: { probe: { u: 0, v: -200, rot: 0, fan: 0, rock: 0 } } },
  { name: 'R kidney long · depth 24 cm', s: { view: 'rk-long', depth: 240 } },
  { name: 'L kidney long · the left side follows the window', s: { view: 'lk-long' } },
  { name: 'L kidney long · severe (left buttons)', click: '#hydroSeg [data-hydro="severe"]', s: {} },
  { name: 'L kidney short', s: { view: 'lk-short' } },
  { name: 'switch the kidney buttons to the right by hand', click: '#kSideSeg [data-kside="right"]', s: {} },
  { name: 'bladder transverse · full', s: { view: 'bl-trans' } },
  { name: 'bladder · empty', click: '#volSeg [data-vol="empty"]', s: {} },
  { name: 'bladder · small', click: '#volSeg [data-vol="small"]', s: {} },
  { name: 'bladder · half', click: '#volSeg [data-vol="half"]', s: {} },
  { name: 'bladder · distended', click: '#volSeg [data-vol="distended"]', s: {} },
  { name: 'bladder · cuboid', click: '#shapeSeg [data-shape="cuboid"]', s: {} },
  { name: 'bladder · prism', click: '#shapeSeg [data-shape="prism"]', s: {} },
  { name: 'bladder · undefined', click: '#shapeSeg [data-shape="undefined"]', s: {} },
  { name: 'bladder · balloon, small', clicks: ['#shapeSeg [data-shape="ellipsoid"]', '#foleySeg [data-foley="balloon"]', '#volSeg [data-vol="small"]'], s: {} },
  { name: 'bladder sagittal · balloon', s: { view: 'bl-sag' } },
  { name: 'bladder sagittal · clot', click: '#contentsSeg [data-contents="clot"]', s: {} },
  { name: 'bladder sagittal · thick wall', click: '#wallSeg [data-wall="thick"]', s: {} },
  { name: 'bladder sagittal · male', click: '#sexSeg [data-sex="m"]', s: {} },
  { name: 'bladder transverse · male, pressed, cardiac', s: { view: 'bl-trans', conv: 'cardiac', probe: { u: -12, v: -370, rot: 90, fan: -20, rock: 0, press: 28 } } },
  { name: 'abdominal again, labels off', s: { conv: 'abdominal', view: 'bl-trans', labels: false } },
  { name: 'normal case button', click: '#btnCaseReset', s: { labels: true, view: 'rk-long' } }
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(EXEC ? { executablePath: EXEC } : {});
  const copies = [
    { id: 'master', url: 'file://' + path.join(ROOT, 'index.html') },
    { id: 'built', url: 'file://' + path.join(ROOT, 'dist', 'index.html') }
  ];
  for (const c of copies) {
    c.ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
    c.page = await c.ctx.newPage();
    c.errors = [];
    c.page.on('console', m => { if (m.type() === 'error') c.errors.push(m.text()); });
    c.page.on('pageerror', e => c.errors.push('pageerror: ' + e.message));
    await c.page.goto(c.url);
    await c.page.waitForTimeout(1800);
  }

  let diffs = 0, checks = 0;
  const row = (label, a, b) => {
    checks++;
    const same = a === b;
    if (!same) diffs++;
    return (same ? '  ok   ' : '  DIFF ') + label;
  };

  measurePage = copies[0].page;
  console.log('state-by-state comparison (echo canvas / body drawings / readouts)\n');
  for (const st of STATES) {
    const grabs = [];
    for (const c of copies) {
      for (const sel of (st.clicks || (st.click ? [st.click] : []))) await c.page.evaluate(CLICK + '(' + JSON.stringify(sel) + ')');
      await c.page.evaluate(DRIVE + '(' + JSON.stringify(st.s) + ')');
      await c.page.waitForTimeout(950);                     // let the fine render settle
      grabs.push(await c.page.evaluate(GRAB + '()'));
    }
    const [a, b] = grabs;
    const lines = [
      row('echo canvas   ' + h(a.echo), a.echo, b.echo),
      row('body drawing  ' + h(a.torso), a.torso, b.torso),
      row('cross-section ' + h(a.ring), a.ring, b.ring),
      row('readouts      ' + a.readouts, a.readouts, b.readouts),
      row('nearest view  ' + (a.near || '—'), a.near + '|' + a.teach, b.near + '|' + b.teach),
      row('in this image ' + (a.img || '—'), a.img, b.img),
      row('case buttons  ' + (a.pressed || '—'), a.pressed, b.pressed),
      row('case line     ' + (a.scr || '—'), a.caseLine + '|' + a.scr, b.caseLine + '|' + b.scr)
    ];
    const bad = lines.filter(l => l.startsWith('  DIFF'));
    console.log(st.name);
    (bad.length ? lines : [lines[0], lines[1], lines[2]]).forEach(l => console.log(l));
    if (!bad.length) console.log('  ok   readouts, nearest view, image line, case buttons and case line all match');
  }

  // interactions: the same sequence on both, then compare what came back
  console.log('\ninteractions');
  const setUp = `(function(){var N=${NS},a=window.RenalApp,R=N.Renal,K={hydro:'none',length:'normal',cortex:'normal',echo:'normal',extra:'none'};R.kidneyPreset('right',K);R.kidneyPreset('left',K);R.setCase({bladder:{volume:'full',shape:'ellipsoid',foley:'none',contents:'clear',wall:'normal'},sex:'f'});a.setWindow('ruq');a.state=N.TTE.clampState('ruq',N.Views.canon('rk-long').state);a.imgDepth=160;a.setDetail('off');a.set({});})()`;
  const CLICKS = [
    ['high-detail pass · High (2×) then Max (4×): canvas + level + size', async p => {
      await p.evaluate(setUp); await p.waitForTimeout(900);
      const out = [];
      for (const d of ['2', '4']) {
        await p.evaluate('window.RenalApp.hdLast=null;window.RenalApp.setDetail("' + d + '")');
        await p.waitForFunction('window.RenalApp.hdLast && window.RenalApp.hdLast.F===' + d, null, { timeout: 60000 });
        await p.waitForTimeout(400);
        const hl = await p.evaluate('JSON.stringify([window.RenalApp.hdLast.W,window.RenalApp.hdLast.H,window.RenalApp.hdLast.F])');
        out.push(d + 'x ' + hl + ' ' + (await p.evaluate('document.getElementById("echo").toDataURL()')));
      }
      await p.evaluate('window.RenalApp.setDetail("off")'); await p.waitForTimeout(700);
      return out.join('\n');
    }],
    ['freeze · the frozen canvas and the lock', async p => {
      await p.evaluate(setUp); await p.waitForTimeout(900);
      await p.evaluate('window.RenalApp.freeze()'); await p.waitForTimeout(600);
      const frozen = await p.evaluate('document.getElementById("echo").toDataURL()');
      const locked = await p.evaluate('JSON.stringify([window.RenalApp.locked, document.getElementById("freezeTag").hidden])');
      await p.evaluate('window.RenalApp.unfreeze()'); await p.waitForTimeout(500);
      return frozen + '|' + locked;
    }],
    // The sweep is an animation over wall-clock time, so a fixed wait lands wherever the
    // frame timing happened to put it and the two copies legitimately differ. Wait for the
    // closing caption instead: after that the probe is parked on the last canonical state
    // and the comparison is of a settled picture.
    ['guided move · the whole exam, ending state', async p => {
      await p.evaluate(setUp); await p.waitForTimeout(600);
      await p.click('[data-sweep="exam"]');
      await p.waitForFunction('/That is the exam/.test(document.getElementById("sweepCaption").textContent)', null, { timeout: 60000 });
      await p.waitForFunction('!window.RenalApp.anim', null, { timeout: 20000 });
      await p.waitForTimeout(1200);
      return (await p.evaluate('document.getElementById("echo").toDataURL()')) + '|' +
        (await p.$eval('#readouts', e => e.textContent.replace(/\s+/g, ' ').trim())) + '|' +
        (await p.$eval('#nearName', e => e.textContent));
    }],
    ['help modal', async p => { await p.click('#btnHelp'); await p.waitForTimeout(300); const t = await p.$eval('#helpModal', e => e.textContent.replace(/\s+/g, ' ').trim()); await p.keyboard.press('Escape'); return t; }],
    ['guided move · sweep to the balloon, ending state', async p => {
      await p.evaluate(setUp); await p.waitForTimeout(600);
      await p.click('#foleySeg [data-foley="balloon"]'); await p.click('#volSeg [data-vol="small"]');
      await p.click('[data-sweep="balloon"]');
      await p.waitForFunction('/The balloon:/.test(document.getElementById("sweepCaption").textContent)', null, { timeout: 60000 });
      await p.waitForTimeout(1200);
      const out = (await p.evaluate('document.getElementById("echo").toDataURL()')) + '|' + (await p.$eval('#imgLine', e => e.textContent));
      await p.click('#btnCaseReset'); return out;
    }],
    ['keyboard: 2 LUQ, arrows slide, W fans, D rocks, L labels, 3 pelvis, X presses', async p => {
      await p.evaluate(setUp); await p.waitForTimeout(600);
      for (const k of ['2', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'w', 'w', 'd', 'l', '3', 'x', 'x']) { await p.keyboard.press(k); await p.waitForTimeout(140); }
      await p.waitForTimeout(1100);
      return (await p.evaluate('document.getElementById("echo").toDataURL()')) + '|' +
        (await p.$eval('#readouts', e => e.textContent.replace(/\s+/g, ' ').trim()));
    }]
  ];
  for (const [label, fn] of CLICKS) {
    const a = await fn(copies[0].page), b = await fn(copies[1].page);
    console.log(row(label, a, b));
  }

  // full screenshots, desktop light and phone dark
  console.log('\nfull-page screenshots');
  for (const [w, theme] of [[1400, 'light'], [390, 'dark']]) {
    const shots = [], canvases = [];
    for (const c of copies) {
      const pg = await (await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, deviceScaleFactor: 1, colorScheme: theme })).newPage();
      await pg.goto(c.url); await pg.waitForTimeout(1800);
      await pg.evaluate(setUp);
      await pg.waitForTimeout(1300);
      /* Wait for a SETTLED frame before the shutter. The two copies load a different number
         of script tags, so their render loops are a few milliseconds out of step, and a
         screenshot taken mid-repaint once differed by a single antialiased pixel — a race in
         the check, not a difference in the build. Two identical canvas reads in a row mean
         the picture has stopped moving. */
      await pg.waitForFunction(`(function(){
        var c = document.getElementById('echo'); if (!c) return false;
        var now = c.toDataURL();
        var ok = window.__prev === now; window.__prev = now; return ok;
      })()`, null, { timeout: 20000, polling: 300 });
      const sw = await pg.evaluate('document.documentElement.scrollWidth');
      if (w === 390 && sw > 390) { console.log('  DIFF horizontal overflow at 390 px: scrollWidth ' + sw); diffs++; }
      canvases.push(await pg.evaluate('document.getElementById("echo").toDataURL()'));
      // the canvas is compared as a canvas, above; hide it so the screenshot is about layout
      // (visibility, not display: the box keeps its size and nothing reflows)
      await pg.evaluate('document.getElementById("echo").style.visibility="hidden"');
      await pg.waitForTimeout(250);
      const buf = await pg.screenshot({ fullPage: w < 600 });
      fs.writeFileSync(path.join(OUT, c.id + '-' + theme + '-' + w + '.png'), buf);
      shots.push(buf); await pg.close();
    }
    /* Two questions, two instruments. The ultrasound canvas is compared as a canvas — its
       own pixels, read with toDataURL, exactly — because a screenshot is the wrong tool for
       it: Chromium composites the SAME canvas bitmap into two screenshots with slightly
       different subpixel text handling, and the 10 px depth-scale digits then flip whole
       pixels (measured: identical canvas hashes, 159 screenshot pixels differing by up to
       149/255). The screenshot answers the OTHER question — is the page laid out and styled
       identically — and is therefore taken with the canvas hidden, where a few pixels of
       antialiasing on a rounded corner are the only noise left. Nothing is weakened: both
       properties are still checked, each by the instrument that can answer it. */
    checks++;
    console.log(row(theme + ' ' + w + 'px · echo canvas ' + h(canvases[0]), canvases[0], canvases[1]).replace('  ok   ', '  ok   ').trimEnd());
    checks++;
    const same = shots[0].equals(shots[1]);
    let verdict = '(byte-identical)', bad = false;
    if (!same) {
      const m = await measureDiff(shots[0], shots[1]);
      bad = m.frac > 0.0001 || m.worst > 24;
      verdict = m.n + ' px differ (' + (100 * m.frac).toFixed(4) + ' %), worst ' + m.worst + '/255' + (bad ? '' : ' — within the antialiasing bound');
    }
    if (bad) diffs++;
    console.log((bad ? '  DIFF ' : '  ok   ') + theme + ' ' + w + 'px · page without the canvas — ' + shots[0].length + ' B vs ' + shots[1].length + ' B, sha ' + h(shots[0].toString('base64')) + ' ' + verdict);
  }

  console.log('\nconsole output');
  for (const c of copies) console.log('  ' + c.id.padEnd(7) + (c.errors.length ? c.errors.length + ' ERRORS: ' + c.errors.join(' | ') : 'no errors'));
  for (const c of copies) { checks++; if (c.errors.length) diffs++; }
  console.log('\n' + (diffs ? diffs + ' of ' + checks + ' comparisons DIFFER' : 'all ' + checks + ' comparisons identical'));
  await browser.close();
  process.exit(diffs ? 1 : 0);
})();
