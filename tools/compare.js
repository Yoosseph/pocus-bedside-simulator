// compare.js — is the PUBLISHED copy pixel-for-pixel the same app as the master?
// Usage: node tools/compare.js [--shots <dir>]        © 2026 POCUS Bedside Simulator contributors
//
// The only tool here that needs Playwright. It opens index.html (master, fourteen script tags)
// and dist/index.html (published, one mangled bundle) side by side from file://, drives both
// through the same states — every view, every hydronephrosis grade, every extra finding, every
// bladder volume, shape, Foley and contents, the sweep buttons, the bladder-finding sweep and the
// keyboard shortcuts — and after each one compares the ultrasound canvas as a PNG, the readout
// text and the status line. Then two full-page screenshots, light at 1400 px and dark at 390 px,
// compared byte for byte. Any console error on either side is a failure.
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || '/home/claude/.npm-global/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const SHOTS = (process.argv.indexOf('--shots') > 0) ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const MASTER = 'file://' + path.join(ROOT, 'index.html');
const DIST = 'file://' + path.join(ROOT, 'dist', 'index.html');

const settle = async page => {
  await page.waitForFunction(() => {
    const s = document.getElementById('status'), r = document.getElementById('readout');
    return s && r && s.textContent === '' && r.textContent.length > 20;
  }, { timeout: 60000 });
};
const snap = page => page.evaluate(() => ({
  canvas: document.getElementById('screen').toDataURL(),
  readout: document.getElementById('readout').innerText,
  pressed: Array.from(document.querySelectorAll('button[aria-pressed="true"]')).map(b => b.textContent.trim()).join('|')
}));

/* the states both copies are driven through, in order; each is a function of the page */
const click = sel => async p => { await p.click(sel); };
const key = k => async p => { await p.keyboard.press(k); };
const steps = [];
const add = (name, fn) => steps.push({ name, fn });
['rk-long', 'rk-short', 'lk-long', 'lk-short', 'bl-trans', 'bl-sag'].forEach(v => add('view ' + v, click(`button[data-plane="${v}"]`)));
add('view rk-long', click('button[data-plane="rk-long"]'));
['none', 'mild', 'moderate', 'severe'].forEach(g => add('hydro ' + g, click(`button[data-hydro="${g}"]`)));
add('chronic: small', click('button[data-size="small"]'));
add('chronic: thin cortex', click('button[data-cortex="thin"]'));
add('chronic: bright', click('button[data-echo="increased"]'));
add('back to normal size', click('button[data-size="normal"]'));
add('back to normal cortex', click('button[data-cortex="normal"]'));
add('back to normal echo', click('button[data-echo="normal"]'));
add('hydro none', click('button[data-hydro="none"]'));
['cyst', 'complex', 'parapelvic', 'mass', 'erp', 'stone', 'vessels', 'prominent', 'none']
  .forEach(e => add('extra ' + e, click(`button[data-extra="${e}"]`)));
add('sweep slide head', click('#btnUp'));
add('sweep slide head again', click('#btnUp'));
add('sweep rock', click('#btnRockUp'));
add('sweep fan', click('#btnFanUp'));
add('sweep back to calibrated', click('#btnCanon'));
add('left kidney, severe', async p => { await p.click('button[data-plane="lk-long"]'); await p.click('button[data-hydro="severe"]'); });
add('left short axis', click('button[data-plane="lk-short"]'));
add('bladder transverse', click('button[data-plane="bl-trans"]'));
['empty', 'small', 'half', 'full', 'distended'].forEach(v => add('bladder ' + v, click(`button[data-vol="${v}"]`)));
['cuboid', 'prism', 'undefined', 'ellipsoid'].forEach(s => add('shape ' + s, click(`button[data-shape="${s}"]`)));
add('foley balloon', click('button[data-foley="balloon"]'));
add('bladder small + balloon', click('button[data-vol="small"]'));
add('find the bladder', click('#btnFind'));
add('bladder sagittal + balloon', click('button[data-plane="bl-sag"]'));
add('clot', click('button[data-contents="clot"]'));
add('thick wall', click('button[data-wall="thick"]'));
add('male pelvis', click('button[data-sex="m"]'));
add('male transverse', click('button[data-plane="bl-trans"]'));
add('back to clear', click('button[data-contents="clear"]'));
add('no foley', click('button[data-foley="none"]'));
add('female', click('button[data-sex="f"]'));
add('key 1 (R long)', key('1'));
add('key 4 (L short)', key('4'));
add('key ArrowUp', key('ArrowUp'));
add('key ArrowLeft', key('ArrowLeft'));
add('key ] (fan)', key(']'));
add('key R (reset)', key('r'));
add('key 5 (bladder T)', key('5'));
add('key F (find)', key('f'));

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
    .catch(() => chromium.launch());
  let same = 0, total = 0, bad = [];
  const errs = { master: [], dist: [] };

  for (const [w, h, theme] of [[1400, 900, 'light'], [390, 844, 'dark']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, deviceScaleFactor: 1 });
    const pages = {};
    for (const [tag, url] of [['master', MASTER], ['dist', DIST]]) {
      const p = await ctx.newPage();
      p.on('console', m => { if (m.type() === 'error') errs[tag].push(m.text()); });
      p.on('pageerror', e => errs[tag].push(String(e)));
      await p.goto(url); await settle(p);
      pages[tag] = p;
    }
    // the first render, before any interaction
    {
      const a = await snap(pages.master), b = await snap(pages.dist);
      total++; const ok = a.canvas === b.canvas && a.readout === b.readout && a.pressed === b.pressed;
      if (ok) same++; else bad.push(`${w}px ${theme} · first render · ` + (a.canvas !== b.canvas ? 'CANVAS' : 'readout'));
    }
    for (const s of steps) {
      await s.fn(pages.master); await settle(pages.master);
      await s.fn(pages.dist); await settle(pages.dist);
      const a = await snap(pages.master), b = await snap(pages.dist);
      total++;
      const ok = a.canvas === b.canvas && a.readout === b.readout && a.pressed === b.pressed;
      if (ok) same++;
      else bad.push(`${w}px ${theme} · ${s.name} · ` + (a.canvas !== b.canvas ? 'CANVAS differs' : 'readout differs\n    master: ' + a.readout.slice(0, 200) + '\n    dist:   ' + b.readout.slice(0, 200)));
    }
    // full-page screenshots, byte for byte
    const shots = {};
    for (const tag of ['master', 'dist']) {
      await pages[tag].evaluate(() => { document.getElementById('btnCanon').click(); });
      await settle(pages[tag]);
      shots[tag] = await pages[tag].screenshot({ fullPage: true });
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `${tag}-${w}-${theme}.png`), shots[tag]);
    }
    total++;
    if (Buffer.compare(shots.master, shots.dist) === 0) { same++; console.log(`  ${w} px ${theme}: full-page screenshot identical (${shots.master.length} bytes)`); }
    else bad.push(`${w}px ${theme} · FULL-PAGE SCREENSHOT differs (${shots.master.length} vs ${shots.dist.length} bytes)`);
    await ctx.close();
  }
  await browser.close();

  console.log(`  ${same} of ${total} comparisons identical`);
  console.log(`  console errors: master ${errs.master.length}, dist ${errs.dist.length}`);
  errs.master.concat(errs.dist).slice(0, 6).forEach(e => console.log('    ' + e));
  bad.slice(0, 12).forEach(b => console.log('  DIFF ' + b));
  const failed = bad.length || errs.master.length || errs.dist.length;
  console.log(failed ? 'PUBLISHED COPY DIFFERS FROM MASTER' : 'published copy is identical to master');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('compare failed:', e); process.exit(1); });
