/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// test-phone.js — browser test of the phone-as-probe link and the sharper-image pass on the
// BUILT pages (dist/), served over http with the offline mini broker. Needs Playwright + the
// preinstalled Chromium; without them it says so and exits 0 (like compare.js).
// Usage: node tools/test-phone.js [outDir]
//
// What it proves, with synthetic DeviceOrientationEvents on the phone page (phone zeroed flat):
//   - desktop + phone pair through the relay and upgrade to a direct WebRTC channel
//   - on linking the probe starts FLAT-ALIGNED: fan 0, rock 0, rot = rotFlat, and that start
//     survives the relay→direct upgrade. In FAST and renal the reference direction is patient-left on
//     the suprapubic window and patient-ANTERIOR on the two flank windows, where patient-left
//     is the surface normal and has no tangential part (app.js phoneRebase)
//   - the field-approved sign set, each axis alone: +β (tip the top edge up) → fan −β;
//     +α (flat twist) → rock −α; +γ (roll) → rot −γ (on top of rotFlat)
//   - dragging a finger on the pad slides the footprint; the press slider presses
//   - the window name reaches the phone; Zero snaps back to the flat start
//   - switching window re-zeroes the phone and the new window's name reaches it
//   - frames are dropped while the image is frozen
//   - the Detail control cycles Auto → High → Max → Off and persists across a reload
//   - F freezes, Save image downloads a PNG, the depth keys and buttons span 8–24 cm
//   - no console or page errors on either page; no horizontal overflow at 390 px
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.log('Playwright not installed — skipping the phone-probe browser test.'); process.exit(0); }
const path = require('path'), fs = require('fs'), http = require('http');
const startBroker = require('./mini-broker');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist');
const OUT = process.argv[2] || path.join(ROOT, '.phone-test');
const EXEC = process.env.CHROMIUM_PATH || null;
let fail = 0;
function ok(name, cond, detail) { console.log((cond ? 'ok  ' : 'FAIL'), name, cond ? '' : (detail || '')); if (!cond) fail++; }
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 0.6 : tol);

function serve(dir) {                                        // tiny static server for dist/
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
  return http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    const f = path.join(dir, u === '/' ? 'index.html' : u);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const broker = await new Promise(r => startBroker(0, s => r(s)));
  const relay = 'ws://127.0.0.1:' + broker.address().port + '/mqtt';
  const web = serve(DIST); await new Promise(r => web.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + web.address().port + '/';
  const browser = await chromium.launch(EXEC ? { executablePath: EXEC } : {});
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  const errors = { app: [], phone: [] };
  const app = await ctx.newPage();
  app.on('console', m => { if (m.type() === 'error') errors.app.push(m.text()); });
  app.on('pageerror', e => errors.app.push('pageerror: ' + e.message));
  await app.goto(base + 'index.html?relay=' + encodeURIComponent(relay));
  await app.waitForTimeout(1500);
  await app.evaluate('window.RenalApp.setDetail("off")');

  // open the pairing modal → code + QR
  await app.click('#btnPhone'); await app.waitForTimeout(600);
  const code = await app.$eval('#phoneCode', e => e.textContent.trim());
  ok('pairing code shown (5 chars, no lookalikes)', /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(code), code);
  ok('QR canvas visible over http', await app.$eval('#phoneQR', e => !e.hidden && e.width > 100));
  fs.writeFileSync(path.join(OUT, 'phone-modal-dark.png'), await app.screenshot());

  // the phone page in the same browser
  const phone = await ctx.newPage();
  await phone.setViewportSize({ width: 390, height: 844 });
  phone.on('console', m => { if (m.type() === 'error') errors.phone.push(m.text()); });
  phone.on('pageerror', e => errors.phone.push('pageerror: ' + e.message));
  await phone.goto(base + 'probe.html?relay=' + encodeURIComponent(relay) + '#' + code);
  await phone.waitForTimeout(600);
  ok('code prefilled from the QR link', (await phone.$eval('#codeIn', e => e.value)) === code);
  // the phone lies flat: one flat reading before linking, so the zero-at-link is flat
  const orient = (a, b, g) => phone.evaluate(`window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:${a},beta:${b},gamma:${g},absolute:false}))`);
  await phone.click('#btnConnect');
  await phone.waitForTimeout(300); await orient(0, 0, 0);
  await app.waitForFunction('document.getElementById("phoneLinked") && !document.getElementById("phoneLinked").hidden', null, { timeout: 20000 });
  await phone.waitForTimeout(400); await orient(0, 0, 0);
  ok('phone page shows linked', await phone.$eval('#statusTxt', e => e.textContent) === 'linked');
  ok('app modal switched to "Phone linked"', await app.$eval('#phoneLinked', e => !e.hidden && e.textContent.indexOf('Phone linked') >= 0));
  await app.keyboard.press('Escape'); await app.waitForTimeout(200);          // close the modal; the link stays up
  ok('window name reached the phone', (await phone.$eval('#winName', e => e.textContent)) === 'Right flank');
  ok('no press slider on a flank window', !(await phone.$eval('#pressWrap', e => e.classList.contains('on'))));

  const state = () => app.evaluate('JSON.stringify(window.RenalApp.state)').then(JSON.parse);
  /* Clear hdLast BEFORE asking for the pass: it is sticky, so waiting on it without clearing
     is satisfied by a pass that landed minutes earlier, and the sharpness crops below then
     come out byte-identical because the picture never actually changed. */
  const waitHD = async F => {
    await app.evaluate('window.RenalApp.hdLast=null');
    await app.evaluate('window.RenalApp.setDetail("' + F + '")');
    await app.waitForFunction('window.RenalApp.hdLast && window.RenalApp.hdLast.F===' + F, null, { timeout: 90000 });
    return app.evaluate('JSON.stringify(window.RenalApp.hdLast)');
  };
  // the same reference app.js uses: patient-left on a front window, patient-anterior on a flank
  const RF = `(function(w){var N=(window.TEE||Object.keys(window).map(function(k){return window[k]}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo})[0]),a=window.RenalApp,V=N.V,st=a.states[w],W=N.TTE.WINDOWS[w];
    var p0=N.TTE.pose(w,{u:st.u,v:st.v,rot:0,fan:0,rock:0,press:st.press||0});
    var flank=!!(W.side&&W.side!=='front');
    // mirrored on the two flanks, exactly as app.js phoneRebase does it
    var X=flank?[0,(W.side==='left'?-1:1),0]:[1,0,0],n=p0.n;
    var raw=V.sub(X,V.mul(n,V.dot(X,n)));
    if(Math.sqrt(raw[0]*raw[0]+raw[1]*raw[1]+raw[2]*raw[2])<=0.15)return 0;
    var T=V.norm(raw);return Math.atan2(V.dot(V.cross(p0.i,T),n),V.dot(p0.i,T))/V.DEG;})`;
  const rotFlatOf = w => app.evaluate(RF + '("' + w + '")');
  let rotFlat = await rotFlatOf('ruq');
  let s = await state();
  ok('flat-aligned start on link: fan 0, rock 0, rot = rotFlat (' + rotFlat.toFixed(1) + '°)', near(s.fan, 0) && near(s.rock, 0) && near(s.rot, rotFlat), JSON.stringify(s));
  // on the right flank the flat start must point the indicator at the patient's FRONT (+Y)
  const iY = await app.evaluate(`(function(){var N=(window.TEE||Object.keys(window).map(function(k){return window[k]}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo})[0]),a=window.RenalApp;var p=N.TTE.pose(a.win,a.state);return p.i[1];})()`);
  /* renal starts on the long-axis footprint, 55 mm behind the mid-axillary line, where the skin
     faces back and out: "toward the front" along that skin is i·Y ≈ 0.83, not FAST's ≈ 1 */
  ok('indicator points to the patient\'s front at the flat start on the flank (i·Y = ' + iY.toFixed(2) + ')', iY > 0.7);
  // and it must NOT be the RUQ view: a flat phone never hands over a standard view
  /* renal: the right kidney's short axis shares the flat start's rotation, so the check is the
     one the rule means — the app's own nearest-view readout names no standard view */
  const named = await app.evaluate(`(function(){var N=(window.TEE||Object.keys(window).map(function(k){return window[k]}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo})[0]),a=window.RenalApp;var n=N.Views.nearest(a.win,a.state);return n.view?n.view.id:'';})()`);
  ok('the flat start is not a standard view (nearest: ' + (named || 'none') + ')', !named);

  // direct upgrade: wait for it, the start must be unchanged
  const kind = await app.waitForFunction('document.getElementById("phoneKind").textContent.indexOf("direct")>=0', null, { timeout: 25000 }).then(() => 'direct').catch(() => 'relay only');
  s = await state();
  ok('upgraded to a direct channel (' + kind + ') and the flat start survived', kind === 'direct' && near(s.fan, 0) && near(s.rock, 0) && near(s.rot, rotFlat), JSON.stringify(s));

  // sign set, each axis alone
  async function axis(label, a, b, g, check) {
    await orient(0, 0, 0); await app.waitForTimeout(250);
    await orient(a, b, g); await app.waitForTimeout(400);
    const st = await state(); ok(label, check(st), JSON.stringify(st));
  }
  await axis('tip the top edge up +20° β → fan −20°, rock ≈ 0', 0, 20, 0, st => near(st.fan, -20) && near(st.rock, 0, 1) && near(st.rot, rotFlat, 1));
  await axis('flat twist +25° α → rock −25°, fan ≈ 0', 25, 0, 0, st => near(st.rock, -25) && near(st.fan, 0, 1));
  await axis('roll +15° γ → rot −15° (from rotFlat)', 0, 0, 15, st => near(st.rot, rotFlat - 15, 1) && near(st.fan, 0, 1) && near(st.rock, 0, 1));
  await orient(0, 0, 0); await app.waitForTimeout(300);

  // drag pad = slide
  const before = await state();
  const pad = await phone.$('#pad'), bb = await pad.boundingBox();
  const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  await phone.mouse.move(cx, cy); await phone.mouse.down(); await phone.mouse.move(cx + 40, cy, { steps: 5 }); await phone.mouse.move(cx + 40, cy - 30, { steps: 5 }); await phone.mouse.up();
  await app.waitForTimeout(400);
  s = await state();
  ok('drag on the pad slides the footprint (right → +u, up → +v)', s.u > before.u + 5 && s.v > before.v + 3, JSON.stringify([before.u, before.v, s.u, s.v]));

  // the LEFT flank: its flat start must mirror the right one — indicator toward the patient's
  // BACK — so the same turn of the hand reaches the coronal view on both sides (Yuriy's rule)
  await app.evaluate('window.RenalApp.setWindow("luq")'); await app.waitForTimeout(700);
  await orient(0, 0, 0); await app.waitForTimeout(300);
  ok('the left flank name reached the phone', (await phone.$eval('#winName', e => e.textContent)) === 'Left flank');
  const rfLuq = await rotFlatOf('luq');
  s = await state();
  ok('switching to the left flank re-zeroed the phone flat (rotFlat ' + rfLuq.toFixed(1) + '°)', near(s.fan, 0) && near(s.rock, 0) && near(s.rot, rfLuq), JSON.stringify(s));
  const iYl = await app.evaluate(`(function(){var N=(window.TEE||Object.keys(window).map(function(k){return window[k]}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo})[0]),a=window.RenalApp;var p=N.TTE.pose(a.win,a.state);return p.i[1];})()`);
  ok('the left flank flat start points the indicator at the patient\'s back (i·Y = ' + iYl.toFixed(2) + ')', iYl < -0.45);
  ok('both flanks need the same turn to indicator-cranial', Math.abs(rfLuq - rotFlat) < 1, 'RUQ ' + rotFlat.toFixed(1) + '°, LUQ ' + rfLuq.toFixed(1) + '°');

  // switching window: the probe jumps to a new site, so the phone re-zeroes and hears the name
  await app.evaluate('window.RenalApp.setWindow("pelvis")'); await app.waitForTimeout(700);
  await orient(0, 0, 0); await app.waitForTimeout(300);
  ok('the new window name reached the phone', (await phone.$eval('#winName', e => e.textContent)) === 'Suprapubic');
  ok('press slider appears for the suprapubic window', await phone.$eval('#pressWrap', e => e.classList.contains('on')));
  const rfPel = await rotFlatOf('pelvis');
  s = await state();
  ok('switching window re-zeroed the phone flat (rotFlat ' + rfPel.toFixed(1) + '°)', near(s.fan, 0) && near(s.rock, 0) && near(s.rot, rfPel), JSON.stringify(s));
  // on the suprapubic window the flat start points the indicator at the patient's LEFT (+X)
  const iXp = await app.evaluate(`(function(){var N=(window.TEE||Object.keys(window).map(function(k){return window[k]}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo})[0]),a=window.RenalApp;var p=N.TTE.pose(a.win,a.state);return p.i[0];})()`);
  ok('indicator points to the patient\'s left at the flat start over the pubis (i·X = ' + iXp.toFixed(2) + ')', iXp > 0.9);

  // press slider (this window has a 0–40 mm press range)
  await phone.evaluate('var e=document.getElementById("press");e.value=50;e.dispatchEvent(new Event("input"))'); await app.waitForTimeout(400);
  s = await state();
  ok('press slider at 50 % → press 20 mm (half the 0–40 mm range)', near(s.press, 20, 0.6), JSON.stringify(s));

  // zero snaps back to the flat start
  await orient(10, 15, 5); await app.waitForTimeout(300);
  await phone.click('#btnZero'); await app.waitForTimeout(400);
  s = await state();
  ok('Zero on the phone snaps the probe back flat', near(s.fan, 0) && near(s.rock, 0) && near(s.rot, rfPel), JSON.stringify(s));

  // changing the CASE must not re-zero the phone: the patient changed, the probe did not
  const beforeCase = await state();
  await app.click('#volSeg button[data-vol="distended"]'); await app.waitForTimeout(600);
  ok('changing the case does not re-zero the phone', JSON.stringify(await state()) === JSON.stringify(beforeCase));
  // v0.11: WHILE THE PHONE IS LINKED THE MOUSE DOES NOT DRIVE THE PROBE. A drag on the tilt pad,
  // on the footprint and around the ring must leave the state alone; the notices must show;
  // a click on a window strip must still switch window; and after Unlink the same drags work.
  await app.evaluate('window.RenalApp.setWindow("ruq")'); await app.waitForTimeout(700);
  await app.evaluate('document.querySelectorAll(".modal").forEach(function(m){m.hidden=true})');   // the pairing modal covers the page
  ok('phone-driving notices shown while linked', await app.evaluate('!document.getElementById("phoneDriveNote").hidden && !document.getElementById("phoneDriveNote2").hidden && document.body.classList.contains("phone-drives")'));
  async function dragOn(sel, dx, dy) {
    const b = await app.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await app.mouse.move(b.x, b.y); await app.mouse.down(); await app.mouse.move(b.x + dx, b.y + dy, { steps: 6 }); await app.mouse.up();
    await app.waitForTimeout(250);
  }
  const lockedBefore = await state();
  await dragOn('.pad-svg', 30, -25);
  ok('tilt pad drag ignored while the phone is linked', JSON.stringify(await state()) === JSON.stringify(lockedBefore), JSON.stringify([lockedBefore, await state()]));
  await dragOn('.torso-svg .foot', 0, 40);
  ok('footprint drag ignored while the phone is linked', JSON.stringify(await state()) === JSON.stringify(lockedBefore), JSON.stringify([lockedBefore, await state()]));
  await dragOn('.ring-svg', 30, 20);
  ok('ring drag ignored while the phone is linked', JSON.stringify(await state()) === JSON.stringify(lockedBefore), JSON.stringify([lockedBefore, await state()]));
  await app.click('.torso-svg .win[data-win="luq"]'); await app.waitForTimeout(600);
  ok('clicking a window strip still switches window while linked', (await app.evaluate('window.RenalApp.win')) === 'luq');
  await app.evaluate('window.RenalApp.setWindow("ruq")'); await app.waitForTimeout(600);
  // unlink → the mouse is back
  await app.evaluate('document.getElementById("btnPhoneUnlink").click()'); await app.waitForTimeout(600);
  ok('notices hidden after Unlink', await app.evaluate('document.getElementById("phoneDriveNote").hidden && document.getElementById("phoneDriveNote2").hidden && !document.body.classList.contains("phone-drives")'));
  const freeBefore = await state();
  await dragOn('.pad-svg', 30, -25);
  const freeAfter = await state();
  ok('tilt pad drag moves the probe again after Unlink', freeAfter.fan !== freeBefore.fan || freeAfter.rock !== freeBefore.rock, JSON.stringify([freeBefore, freeAfter]));
  // re-link for the rest of the run (same code, the phone page is still open)
  await app.evaluate('document.getElementById("btnPhone").click()'); await app.waitForTimeout(300);
  const code2 = await app.$eval('#phoneCode', e => e.textContent.trim());
  await phone.evaluate(`(function(){var i=document.getElementById('codeIn');i.value=${JSON.stringify(code2)};i.dispatchEvent(new Event('input'));})()`);
  await phone.evaluate('document.getElementById("btnUnlink").click()').catch(() => {});   // the phone side dropped too
  await phone.waitForTimeout(300);
  await phone.click('#btnConnect');
  await phone.waitForTimeout(300); await orient(0, 0, 0);
  await app.waitForFunction('!document.getElementById("phoneLinked").hidden', null, { timeout: 20000 }).catch(() => {});
  await phone.waitForTimeout(400); await orient(0, 0, 0);
  ok('re-linked after Unlink', await app.evaluate('!document.getElementById("phoneLinked").hidden'));
  await app.evaluate('document.querySelectorAll(".modal").forEach(function(m){m.hidden=true})');
  await app.waitForTimeout(500);

  // frozen image: frames dropped
  await app.evaluate('window.RenalApp.setWindow("ruq")'); await app.waitForTimeout(700);
  await orient(0, 0, 0); await app.waitForTimeout(400);
  rotFlat = await rotFlatOf('ruq');
  await app.evaluate('window.RenalApp.freeze()'); await app.waitForTimeout(500);
  const frozen = await state();
  await orient(0, 30, 0); await app.waitForTimeout(400);
  s = await state();
  ok('frames dropped while frozen', JSON.stringify(s) === JSON.stringify(frozen), JSON.stringify([frozen, s]));
  await app.evaluate('window.RenalApp.unfreeze()'); await app.waitForTimeout(400);

  // Detail control: cycles and persists
  const labels = [];
  for (let i = 0; i < 4; i++) { labels.push(await app.$eval('#btnDetail', e => e.textContent)); await app.click('#btnDetail'); await app.waitForTimeout(100); }
  ok('Detail cycles Off → Auto → High → Max', labels.join('|') === 'Detail: Off|Detail: Auto|Detail: High|Detail: Max', labels.join('|'));
  await app.click('#btnDetail'); await app.waitForTimeout(100);       // → Off (was Max after 4 clicks? sequence: off→auto→2→4→off, then click → auto)
  const cur = await app.$eval('#btnDetail', e => e.textContent);
  await app.reload(); await app.waitForTimeout(1500);
  ok('Detail persists across a reload (' + cur + ')', (await app.$eval('#btnDetail', e => e.textContent)) === cur);
  const hl = await waitHD(4);
  ok('4× pass lands over http ' + hl, JSON.parse(hl).F === 4);

  // freeze, save image, depth keys
  await app.evaluate('window.RenalApp.setDetail("off")'); await app.waitForTimeout(700);
  await app.keyboard.press('f'); await app.waitForTimeout(300);
  const fz = await app.evaluate('JSON.stringify([!!window.RenalApp.frozen, window.RenalApp.locked, document.getElementById("freezeTag").hidden, document.getElementById("btnFreezeAny").textContent])');
  ok('F freezes (frozen, locked, tag shown, button says Unfreeze) ' + fz, fz === '[true,true,false,"Unfreeze"]');
  const st0 = await state(); await app.keyboard.press('w'); await app.waitForTimeout(200);
  ok('probe keys ignored while frozen', JSON.stringify(await state()) === JSON.stringify(st0));
  const [dl] = await Promise.all([app.waitForEvent('download', { timeout: 15000 }), app.click('#btnSave')]);
  const dlPath = await dl.path(); const png = fs.readFileSync(dlPath);
  fs.writeFileSync(path.join(OUT, 'saved-image.png'), png);
  ok('Save image downloads a PNG (' + dl.suggestedFilename() + ', ' + png.length + ' B)', /^renal-sim-explore-(ruq|luq|pelvis)-\d{8}-\d{6}\.png$/.test(dl.suggestedFilename()) && png.slice(1, 4).toString() === 'PNG' && png.length > 50000);
  const d0 = await app.$eval('#scrImgDepth', e => e.textContent);
  await app.keyboard.press(']'); await app.waitForTimeout(400);
  const d1 = await app.$eval('#scrImgDepth', e => e.textContent);
  ok('] unfreezes and deepens by 1 cm (' + d0 + ' → ' + d1 + ')', !(await app.evaluate('!!window.RenalApp.frozen')) && parseInt(d1) === parseInt(d0) + 1);
  for (let i = 0; i < 10; i++) { await app.keyboard.press(']'); await app.waitForTimeout(60); }
  await app.waitForTimeout(600);
  ok('depth caps at 24 cm', (await app.$eval('#scrImgDepth', e => e.textContent)) === '24 cm');
  for (let i = 0; i < 18; i++) { await app.click('#btnDepthMinus'); await app.waitForTimeout(40); }
  await app.waitForTimeout(600);
  ok('bezel − reaches the 8 cm floor', (await app.$eval('#scrImgDepth', e => e.textContent)) === '8 cm');
  await app.evaluate('window.RenalApp.nudgeDepth(80)'); await app.waitForTimeout(800);
  await waitHD(4);

  // sharpness crops: Off vs Max, same region of the echo canvas
  const crop = async () => { const e = await app.$('#echo'); const b = await e.boundingBox(); return app.screenshot({ clip: { x: b.x + b.width * 0.3, y: b.y + b.height * 0.25, width: b.width * 0.4, height: b.height * 0.4 } }); };
  const cropMax = await crop();
  fs.writeFileSync(path.join(OUT, 'crop-max.png'), cropMax);
  await app.evaluate('window.RenalApp.setDetail("off")'); await app.waitForTimeout(1200);
  const cropOff = await crop();
  fs.writeFileSync(path.join(OUT, 'crop-off.png'), cropOff);
  ok('the Max crop really differs from the Off crop (the HD pass reached the screen)', !cropMax.equals(cropOff));
  await app.evaluate('window.RenalApp.setDetail("auto")');

  // 390 px: no horizontal overflow, on both pages
  const narrow = await ctx.newPage(); await narrow.setViewportSize({ width: 390, height: 844 });
  await narrow.goto(base + 'index.html'); await narrow.waitForTimeout(1500);
  const sw = await narrow.evaluate('document.documentElement.scrollWidth');
  ok('app at 390 px: no horizontal overflow (scrollWidth ' + sw + ')', sw <= 390);
  await narrow.click('#btnPhone'); await narrow.waitForTimeout(500);
  const sw2 = await narrow.evaluate('document.documentElement.scrollWidth');
  ok('pairing modal at 390 px: no horizontal overflow (' + sw2 + ')', sw2 <= 390);
  fs.writeFileSync(path.join(OUT, 'phone-modal-390-dark.png'), await narrow.screenshot());
  const psw = await phone.evaluate('document.documentElement.scrollWidth');
  ok('probe page at 390 px: no horizontal overflow (' + psw + ')', psw <= 390);
  fs.writeFileSync(path.join(OUT, 'probe-page.png'), await phone.screenshot());

  ok('no console/page errors on the app page', !errors.app.length, errors.app.join(' | '));
  ok('no console/page errors on the phone page', !errors.phone.length, errors.phone.join(' | '));
  console.log(fail ? fail + ' FAILURES' : 'all phone-probe browser checks pass');
  await browser.close(); web.close(); broker.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL harness error', e); process.exit(1); });
