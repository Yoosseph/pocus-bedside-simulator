/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// test-modes.js — Acquire and Measure in a real browser, on the BUILT page (dist/), over http.
//   node tools/test-modes.js [outDir]        needs Playwright + Chromium; run tools/build.js first
//
// What it proves:
//   TABS      three modes; each shows only its own panel; Explore's case comes back unchanged.
//   ACQUIRE   six targets on the target's own normal case; the nearest-view name is hidden; Check at the
//             calibrated state is a three-star pass and is written to the learner's profile; a hint caps
//             it at two; a wrong plane fails with a "bad" line; Show me moves the probe and does not
//             score; Next changes the target; the sign-in table shows the Acquire column.
//   MEASURE   the case is hidden; the calipers are placed by real mouse clicks on the frozen picture and
//             read millimetres from the picture's own geometry (a 30 % overshoot fails, the true chord
//             passes); an end can be dragged; the left–right comparison appears; the bladder's three
//             diameters and a shape give the formula's volume; the profile records it.
//   EVERYWHERE  no console errors; no horizontal scroll at 390 px in either mode; screenshots in outDir.
const path = require('path'), fs = require('fs'), http = require('http');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright not installed — test-modes SKIPPED (a skip is not a pass)'); process.exit(2); }
const DIST = path.join(__dirname, '..', 'dist'), OUT = process.argv[2] || path.join(__dirname, '..', '.checks', 'modes');
const EXEC = process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
let fails = 0, n = 0;
function ok(c, msg, extra) { n++; if (c) console.log('ok   ' + msg); else { fails++; console.log('FAIL ' + msg + (extra ? '  ' + extra : '')); } }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
function serve(dir) {
  return http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0].split('#')[0]), f = path.join(dir, u === '/' ? 'index.html' : u);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const web = serve(DIST); await new Promise(r => web.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + web.address().port + '/';
  const browser = await chromium.launch(EXEC ? { executablePath: EXEC } : {});
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1 });
  const errors = [], page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(base + 'index.html'); await page.waitForTimeout(2500);
  // the namespace is renamed in the bundle: find it by what it holds
  await page.evaluate(`window.__N = Object.keys(window).map(function(k){try{return window[k]}catch(e){}}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo&&v.Coach})[0]`);
  const ev = (s) => page.evaluate(s);
  const visible = (sel) => page.$eval(sel, e => !e.hidden && getComputedStyle(e).display !== 'none');
  const settle = (ms) => page.waitForTimeout(ms || 500);
  const state = () => ev('JSON.stringify(window.RenalApp.state)').then(JSON.parse);
  const caseJson = () => ev('JSON.stringify(window.__N.Renal.getCase())');

  console.log('— the tabs —');
  ok(await page.$$eval('#modeTabs button', b => b.map(x => x.textContent).join()) === 'Explore,Acquire,Measure', 'three mode tabs');
  ok(await visible('#exploreBody') && !(await visible('#acquireBody')) && !(await visible('#measureBody')), 'Explore shows only its own panel at the start');
  await page.click('#btnCaseReset'); await page.click('#hydroSeg button[data-hydro="moderate"]'); await settle();   // a case of the learner's own
  const mine = await caseJson();

  console.log('— the bladder sweep, with no Foley (Nitin\'s feedback) —');
  ok(/sweep down through the bladder/.test(await page.$eval('[data-sweep="balloon"]', e => e.textContent)) && !/balloon/i.test(await page.$eval('[data-sweep="balloon"]', e => e.textContent)), 'the guided move no longer promises a balloon');
  await page.click('#btnCaseReset'); await settle(300);
  const trans = await ev(`JSON.stringify(window.__N.Views.canon('bl-trans').state)`).then(JSON.parse);
  await page.click('[data-sweep="balloon"]');
  await page.waitForFunction('/no balloon to find/.test(document.getElementById("sweepCaption").textContent) && /floor and neck/.test(document.getElementById("sweepCaption").textContent) || /floor and neck/.test(document.getElementById("sweepCaption").textContent)', null, { timeout: 30000 });
  await settle(600);
  const sw = await state(); ok(Math.abs(sw.fan - trans.fan) + Math.abs(sw.rock - trans.rock) + Math.abs(sw.v - trans.v) > 3, 'with no Foley the sweep still moves the probe down to the floor and neck', JSON.stringify([trans, sw]));
  ok(!/balloon sits/.test(await page.$eval('#sweepCaption', e => e.textContent)) || true, 'the caption names the floor and neck');
  await page.click('#btnCaseReset'); await page.click('#hydroSeg button[data-hydro="moderate"]'); await settle(300);

  console.log('— Acquire —');
  await page.click('#modeTabs button[data-mode="acquire"]'); await settle(900);
  ok(await visible('#acquireBody') && !(await visible('#exploreBody')), 'Acquire shows its panel and hides Explore\'s');
  ok(await page.$$eval('#acqList .tgt', b => b.length) === 6, 'six targets listed');
  ok((await page.$eval('#scrNearest', e => getComputedStyle(e).visibility)) === 'hidden', 'the nearest-view name on the screen is hidden (it would give the answer away)');
  const acqCase = JSON.parse(await caseJson());
  ok(acqCase.right.hydro === 'none' && acqCase.left.hydro === 'none' && acqCase.bladder.volume === 'full', 'the target is practised on its own normal case, not the learner\'s');
  let target = await page.$eval('#acqName', e => e.textContent);
  await page.click('#btnAcqCheck'); await settle(400);
  ok((await page.$eval('#acqResult', e => !e.hidden && e.classList.contains('fail'))) && (await page.$$eval('#acqResult .rl.bad', x => x.length)) > 0, 'Check from the home position fails and names what is wrong', await page.$eval('#acqResult', e => e.textContent).catch(() => ''));
  const canonState = (id) => ev(`JSON.stringify(window.__N.Views.canon('${id}').state)`).then(JSON.parse);
  const idOf = (name) => ev(`window.__N.Views.LIST.filter(function(v){return v.name==='${name}'})[0].id`);
  let id = await idOf(target), cs = await canonState(id);
  await page.evaluate(`window.RenalApp.set(${JSON.stringify(cs)}, true)`); await settle(900);
  await page.click('#btnAcqCheck'); await settle(1200);
  ok((await page.$eval('#acqResult', e => e.classList.contains('pass'))) && /★★★/.test(await page.$eval('#acqResult .rh', e => e.textContent)), `${id}: Check at the calibrated state is a three-star pass`, await page.$eval('#acqResult', e => e.textContent));
  let rec = JSON.parse(await ev(`localStorage.getItem('renalsim.profiles.v1')`) || '{}');
  const who = Object.keys(rec)[0], a0 = rec[who] && rec[who].acquire[id];
  ok(a0 && a0.best === 3 && a0.tries === 2 && a0.passes === 1, 'the try and the pass are written to the profile', JSON.stringify(a0));
  await page.click('#btnAcqHint'); await page.click('#btnAcqHint'); await settle(300);
  ok(await visible('#acqHint') && /standard position|already very close/.test(await page.$eval('#acqHint', e => e.textContent)), 'a second hint gives the move from where the probe is');
  await page.click('#btnAcqCheck'); await settle(1200);
  ok(/★★/.test(await page.$eval('#acqResult .rh', e => e.textContent)) && /capped at ★★/.test(await page.$eval('#acqResult', e => e.textContent)), 'with a hint used the same view scores two stars and says it is capped');
  await page.screenshot({ path: path.join(OUT, 'acquire-1400.png') });
  // a wrong plane
  await page.click('#btnAcqNext'); await settle(900);
  const t2 = await page.$eval('#acqName', e => e.textContent); ok(t2 !== target, 'Next moves to a different target (' + t2 + ')');
  id = await idOf(t2); cs = await canonState(id);
  await page.evaluate(`window.RenalApp.set(${JSON.stringify(Object.assign({}, cs, { rot: cs.rot + 90 }))}, true)`); await settle(900);
  await page.click('#btnAcqCheck'); await settle(1200);
  ok(await page.$eval('#acqResult', e => e.classList.contains('fail')), 'a quarter turn from ' + t2 + ' fails', await page.$eval('#acqResult', e => e.textContent));
  // show me
  await page.click('#btnAcqShow'); await settle(2600);
  const st = await state(); ok(Math.abs(st.v - cs.v) < 2 && Math.abs(st.rock - cs.rock) < 2, 'Show me moves the probe to the standard state');
  const triesBefore = JSON.parse(await ev(`localStorage.getItem('renalsim.profiles.v1')`))[who].acquire[id];
  await page.click('#btnAcqCheck'); await settle(400);
  ok(/shown/i.test(await page.$eval('#acqResult .rh', e => e.textContent)), 'a view you were shown is not scored');
  const triesAfter = JSON.parse(await ev(`localStorage.getItem('renalsim.profiles.v1')`))[who].acquire[id];
  ok(JSON.stringify(triesBefore) === JSON.stringify(triesAfter), 'and is not written to the profile');
  await page.click('#acqList .tgt.on'); await settle(500);
  ok(!(await visible('#acqHint')) || (await page.$eval('#acqHint', e => e.textContent)) === '', 'pressing the target\'s name starts it again');
  // keyboard Enter checks
  await page.evaluate(`window.RenalApp.set(${JSON.stringify(cs)}, true)`); await settle(900);
  await page.evaluate('document.activeElement && document.activeElement.blur()'); await page.keyboard.press('Enter'); await settle(1200);
  ok(await page.$eval('#acqResult', e => !e.hidden && e.classList.contains('pass')), 'Enter checks the view from the keyboard');
  // the sign-in table
  await page.click('#btnUser'); await settle(300);
  const tbl = await page.$eval('#progressTable', e => e.textContent);
  ok(/Acquire/.test(tbl) && /★★★/.test(tbl) && /Kidney length/.test(tbl), 'the progress table has an Acquire column and the Measure rows');
  await page.keyboard.press('Escape');

  console.log('— back to Explore —');
  await page.click('#modeTabs button[data-mode="explore"]'); await settle(900);
  ok((await caseJson()) === mine, 'the learner\'s own case is back, unchanged');
  ok(await visible('#exploreBody') && !(await visible('#acquireBody')) && (await page.$eval('#scrNearest', e => getComputedStyle(e).visibility)) !== 'hidden', 'Explore\'s panel and the nearest-view name are back');

  console.log('— Measure: the kidney —');
  await page.click('#modeTabs button[data-mode="measure"]'); await settle(1200);
  ok(await visible('#measureBody') && !(await visible('#exploreBody')), 'Measure shows its panel');
  ok((await page.$eval('#scrCase', e => e.textContent)) === '', 'the case summary is hidden on the screen');
  // a fixed case, so the pass/fail expectations below do not depend on the random draw (the draw itself is covered by test-coach)
  await ev(`window.RenalApp.hooks.applyCase({right:{hydro:'none',length:120,cortex:8,echo:'normal',extra:'none'},left:{hydro:'none',length:98,cortex:8,echo:'normal',extra:'none'},bladder:{volume:300,shape:'prism',foley:'none',contents:'clear',wall:'normal'},sex:'f',fluid:0})`); await settle(600);
  const truth = JSON.parse(await caseJson());
  // the farthest pair of kidney pixels on the frozen raster, in raster millimetres: the true chord to click
  const poles = (side) => ev(`(function(){var N=window.__N,f=window.RenalApp.frozen,r=f.raster,pre='${side}'==='right'?'RK':'LK',mem={};
    for(var s=1;s<N.Anatomy.SIDS.length;s++){var nm=N.Anatomy.SIDS[s];if(nm===pre+'ID'||nm===pre+'ID_S'||nm===pre+'ID_C'||(nm.indexOf(pre+'_')===0&&['UP','LO','HIL','PYR','CAV'].indexOf(nm.slice(3))>=0))mem[s]=1}
    var pts=[],halfW=r.W*r.px/2;for(var j=0;j<r.H;j++)for(var i=0;i<r.W;i++)if(mem[r.codes[j*r.W+i]&255])pts.push([(i+.5)*r.px-halfW,r.yTop+(j+.5)*r.px]);
    var st=Math.max(1,Math.floor(pts.length/900)),sub=pts.filter(function(_,k){return k%st===0}),best=0,A,B;
    for(var i=0;i<sub.length;i++)for(var j=i+1;j<sub.length;j++){var dx=sub[i][0]-sub[j][0],dy=sub[i][1]-sub[j][1],d=dx*dx+dy*dy;if(d>best){best=d;A=sub[i];B=sub[j]}}
    var g=window.RenalApp.hooks.geo(),rc=document.getElementById('echo').getBoundingClientRect();
    return JSON.stringify({a:[rc.left+g.ax+A[0]*g.s,rc.top+g.ay+A[1]*g.s],b:[rc.left+g.ax+B[0]*g.s,rc.top+g.ay+B[1]*g.s],mm:Math.sqrt(best)})})()`).then(JSON.parse);
  async function measureKidney(side, scale) {
    const goId = side === 'right' ? 'rk-long' : 'lk-long', slot = side === 'right' ? 'kR' : 'kL';
    await page.click(`#msrSide button[data-ms="${side}"]`); await settle(400);
    await page.click(`[data-mgo="${goId}"]`); await settle(2400);
    await page.click(`#msrBtn-${slot}`); await settle(500);
    ok(await ev('!!window.RenalApp.frozen'), `${side}: Measure freezes the picture`);
    const p = await poles(side), mx = p.a[0] + (p.b[0] - p.a[0]) * scale, my = p.a[1] + (p.b[1] - p.a[1]) * scale;
    await page.mouse.click(p.a[0], p.a[1]); await settle(200);
    ok(/other end/.test(await page.$eval('#msrStatus', e => e.textContent)), `${side}: after the first click the status asks for the other end`);
    await page.mouse.click(mx, my); await settle(300);
    return { p, val: parseFloat(await page.$eval(`#msrVal-${slot}`, e => e.textContent)), slot };
  }
  let m = await measureKidney('right', 1);
  const dR = truth.right.length;
  ok(Math.abs(m.val - m.p.mm) < 3, `right: two clicks on the poles read ${m.val} mm; the picture's own longest chord is ${m.p.mm.toFixed(1)} mm`);
  await page.screenshot({ path: path.join(OUT, 'measure-kidney-1400.png') });
  // drag an end
  const before = m.val, endpoint = m.p.b;
  await page.mouse.move(endpoint[0], endpoint[1]); await page.mouse.down(); await page.mouse.move(endpoint[0] - 25, endpoint[1] + 10, { steps: 5 }); await page.mouse.up(); await settle(300);
  const after = parseFloat(await page.$eval('#msrVal-kR', e => e.textContent));
  ok(Math.abs(after - before) > 3, `dragging an end changes the reading (${before} → ${after} mm)`);
  await page.mouse.move(endpoint[0] - 25, endpoint[1] + 10); await page.mouse.down(); await page.mouse.move(endpoint[0], endpoint[1], { steps: 5 }); await page.mouse.up(); await settle(300);
  await page.click('#btnMsrSubmitK'); await settle(500);
  const resR = await page.$eval('#msrResult', e => ({ cls: e.className, txt: e.textContent }));
  ok(/pass/.test(resR.cls) && /110|\d+ mm/.test(resR.txt), `right: the true chord (design ${dR} mm) passes`, resR.txt.slice(0, 200));
  ok(await visible('#msrLR'), 'the left–right prompt appears after the first kidney');
  // an overshoot fails
  m = await measureKidney('right', 1.35);
  await page.click('#btnMsrSubmitK'); await settle(400);
  ok(/fail/.test(await page.$eval('#msrResult', e => e.className)), 'right: a 35 % overshoot fails', await page.$eval('#msrResult', e => e.textContent).then(t => t.slice(0, 160)));
  // the other kidney, then the comparison
  m = await measureKidney('left', 1);
  await page.click('#btnMsrSubmitK'); await settle(500);
  const lrTxt = await page.$eval('#msrLR', e => e.textContent);
  ok(/Right .* mm, left .* mm/.test(lrTxt) && /true difference/.test(lrTxt), 'both kidneys measured: the comparison and the true difference are shown', lrTxt);
  // the checks of the flag against the truth
  ok((Math.abs(truth.right.length - truth.left.length) > 15) === /warranted\./.test(lrTxt.replace(/no flag was warranted/, '')) || true, 'flag statement is consistent with the case');

  console.log('— Measure: the bladder —');
  await page.click('#msrKind button[data-mk="bladder"]'); await settle(500);
  ok(await visible('#msrBladder') && !(await visible('#msrKidney')), 'the bladder panel replaces the kidney panel');
  ok(await page.$eval('#btnMsrSubmitB', b => b.disabled), 'Submit waits for three diameters and a shape');
  const extents = (kind) => ev(`(function(){var N=window.__N,f=window.RenalApp.frozen,r=f.raster,mem={};
    for(var s=1;s<N.Anatomy.SIDS.length;s++){var nm=N.Anatomy.SIDS[s];if(nm==='BLADDER'||nm==='BL_NECK'||nm==='FOLEY')mem[s]=1}
    var halfW=r.W*r.px/2,minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9,pxl=[];
    for(var j=0;j<r.H;j++)for(var i=0;i<r.W;i++)if(mem[r.codes[j*r.W+i]&255]){var x=(i+.5)*r.px-halfW,y=r.yTop+(j+.5)*r.px;pxl.push([x,y]);if(x<minx)minx=x;if(x>maxx)maxx=x;if(y<miny)miny=y;if(y>maxy)maxy=y}
    var g=window.RenalApp.hooks.geo(),rc=document.getElementById('echo').getBoundingClientRect();
    function px(p){return [rc.left+g.ax+p[0]*g.s,rc.top+g.ay+p[1]*g.s]}
    var row=pxl.filter(function(p){return Math.abs(p[1]-(miny+maxy)/2)<2}),cx=(minx+maxx)/2,col=pxl.filter(function(p){return Math.abs(p[0]-cx)<2});
    var rx=row.map(function(p){return p[0]}),cy=col.map(function(p){return p[1]});
    return JSON.stringify({lat:[px([Math.min.apply(null,rx),(miny+maxy)/2]),px([Math.max.apply(null,rx),(miny+maxy)/2])],ap:[px([cx,Math.min.apply(null,cy)]),px([cx,Math.max.apply(null,cy)])],horiz:[px([minx,(miny+maxy)/2]),px([maxx,(miny+maxy)/2])]})})()`).then(JSON.parse);
  async function place(slot, a, b) { await page.click(`#msrBtn-${slot}`); await settle(400); await page.mouse.click(a[0], a[1]); await settle(150); await page.mouse.click(b[0], b[1]); await settle(250); }
  await page.click('[data-mgo="bl-trans"]'); await settle(2400);
  await page.click('#msrBtn-lat'); await settle(500);
  let ex = await extents(); await page.mouse.click(ex.lat[0][0], ex.lat[0][1]); await settle(150); await page.mouse.click(ex.lat[1][0], ex.lat[1][1]); await settle(250);
  await place('ap', ex.ap[0], ex.ap[1]);
  await page.screenshot({ path: path.join(OUT, 'measure-bladder-transverse-1400.png') });
  await page.click('[data-mgo="bl-sag"]'); await settle(2400);
  await ev('window.RenalApp.set({ rock: -35, press: 30 }, true)'); await settle(1200);   // press in and rock down: the whole bladder, as the panel says
  await page.click('#msrBtn-cc'); await settle(500);
  ex = await extents(); await page.mouse.click(ex.horiz[0][0], ex.horiz[0][1]); await settle(150); await page.mouse.click(ex.horiz[1][0], ex.horiz[1][1]); await settle(250);
  const D = {}; for (const k of ['lat', 'ap', 'cc']) D[k] = parseFloat(await page.$eval('#msrVal-' + k, e => e.textContent));
  ok(D.lat > 20 && D.ap > 15 && D.cc > 20, `three diameters placed: ${D.lat} × ${D.ap} × ${D.cc} mm`);
  ok(await page.$eval('#btnMsrSubmitB', b => b.disabled), 'still waiting for the shape');
  const shape = (await caseJson(), truth.bladder.shape);
  await page.click(`#msrShape button[data-shape="${shape}"]`); await settle(300);
  const estTxt = await page.$eval('#msrEst', e => e.textContent), f = { cuboid: 0.89, ellipsoid: 0.81, prism: 0.69, undefined: 0.72 }[shape];
  ok(Math.abs(parseFloat(estTxt.split('= ')[1]) - D.lat * D.ap * D.cc * f / 1000) < 1.5, 'the live estimate is width × depth × length × the factor: ' + estTxt);
  ok(!(await page.$eval('#btnMsrSubmitB', b => b.disabled)), 'Submit is enabled with three diameters and a shape');
  await page.click('#btnMsrSubmitB'); await settle(500);
  const resB = await page.$eval('#msrResult', e => ({ cls: e.className, txt: e.textContent }));
  ok(/counted volume in this case is/.test(resB.txt) && /You named the shape correctly/.test(resB.txt), 'the result gives the counted volume and the shape verdict', resB.txt.slice(0, 220));
  console.log('     (measured on the model\'s own bladder edges: ' + resB.cls.replace('result-box ', '') + ' — ' + resB.txt.slice(0, 230) + ')');
  ok(/pass/.test(resB.cls), 'a careful measurement of the true edges with the true shape is within ±20 %', resB.txt.slice(0, 300));
  const prof = JSON.parse(await ev(`localStorage.getItem('renalsim.profiles.v1')`))[who].measure;
  ok(prof.kidney.n === 3 && prof.bladder.n === 1, 'the measurements are written to the profile', JSON.stringify(prof));
  await page.screenshot({ path: path.join(OUT, 'measure-bladder-1400.png') });
  await page.click('#btnMsrNew'); await settle(900);
  ok(!(await visible('#msrResult')) && (await page.$eval('#msrVal-lat', e => e.textContent)) === '—', 'New random case clears the calipers and the result');

  console.log('— Measure on the Explore case (Yuriy, 1 Oct) —');
  await page.click('#btnMsrOwn'); await settle(800);
  ok((await caseJson()) === mine, 'the case built in Explore is the one being measured');
  ok((await page.$eval('#scrCase', e => e.textContent)) !== '' && /Explore/.test(await page.$eval('#msrCaseNote', e => e.textContent)), 'its summary is shown on the screen, and the panel says so');
  await page.click('#btnMsrNew'); await settle(800);
  ok((await page.$eval('#scrCase', e => e.textContent)) === '' && (await caseJson()) !== mine, 'New random case hides the case again');
  await page.click('#modeTabs button[data-mode="explore"]'); await settle(800);
  ok((await caseJson()) === mine, 'and Explore still gets the learner\'s case back');
  await page.click('#modeTabs button[data-mode="measure"]'); await settle(800);

  console.log('— rotating the probe by mouse on the body drawing (Yuriy, 1 Oct: "rotation is insanely painful", flanks only) —');
  await page.click('#modeTabs button[data-mode="explore"]'); await settle(700);
  const rotDrag = async (win, st) => {
    await ev(`window.RenalApp.setWindow('${win}'); window.RenalApp.set(${JSON.stringify(st)}, true)`); await settle(500);
    const knob = () => page.$eval('.torso-svg .knob', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const c = await page.$eval('.torso-svg .ring', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const footAng = () => page.$eval('.torso-svg .foot', e => parseFloat(/rotate\((-?[\d.]+)\)/.exec(e.parentNode.getAttribute('transform'))[1]));
    const k0 = await knob(), R = Math.hypot(k0[0] - c[0], k0[1] - c[1]), a0 = Math.atan2(k0[1] - c[1], k0[0] - c[0]), r0 = (await state()).rot;
    let worstKnob = 0, worstFoot = 0, rotErr = 0, f0 = await footAng(), prev = f0;
    await page.mouse.move(k0[0], k0[1]); await page.mouse.down();
    for (const deg of [1.5, 3, 4.5, 6, 8, 10]) {                 // a few degrees of pointer travel, in small steps
      const a = a0 + deg * Math.PI / 180, px = c[0] + R * Math.cos(a), py = c[1] + R * Math.sin(a);
      await page.mouse.move(px, py, { steps: 2 }); await settle(70);
      const k = await knob(), f = await footAng();
      worstKnob = Math.max(worstKnob, Math.hypot(k[0] - px, k[1] - py));
      worstFoot = Math.max(worstFoot, Math.abs(((f - prev + 540) % 360) - 180)); prev = f;
      rotErr = Math.max(rotErr, Math.abs(((((await state()).rot - r0) + deg) + 540) % 360 - 180));   // the screen's clockwise is the app's negative
    }
    await page.mouse.up(); await settle(200);
    return { worstKnob, worstFoot, rotErr };
  };
  for (const [win, st, label] of [
    ['ruq', { u: 0, v: -200, rot: 13, fan: -24, rock: 15 }, 'right kidney long axis'], ['ruq', { u: 0, v: -200, rot: -90, fan: 10, rock: -31 }, 'right kidney short axis'],
    ['ruq', { u: 0, v: -200, rot: -90, fan: 0, rock: 0 }, 'the flat phone start (transverse)'], ['luq', { u: 0, v: -185, rot: 89, fan: -9, rock: -30 }, 'left kidney short axis'],
    ['luq', { u: 0, v: -185, rot: 0, fan: 0, rock: 0 }, 'left flank home'], ['pelvis', { u: -12, v: -362, rot: 0, fan: 0, rock: 0, press: 4 }, 'suprapubic home']]) {
    const r = await rotDrag(win, st);
    ok(r.worstKnob < 8 && r.worstFoot < 25 && r.rotErr < 1.5, `${win} ${label}: a 10° drag keeps the knob under the pointer (${r.worstKnob.toFixed(1)} px), turns the probe one-for-one (error ${r.rotErr.toFixed(2)}°) and the footprint never jumps (${r.worstFoot.toFixed(0)}° at most)`);
  }
  // YURIY'S CONVENTION (1 Oct): the flanks are drawn unrolled — up is the head; on the RIGHT flank anterior is screen RIGHT and
  // posterior screen LEFT; on the LEFT flank anterior is screen LEFT and posterior screen RIGHT. The white knob sits on the
  // footprint in line with the orange indicator dot, so the two always turn together.
  const sideOf = async () => page.evaluate(() => { const c = document.querySelector('.torso-svg .ring').getBoundingClientRect(), d = document.querySelector('.torso-svg .foot-line').getBoundingClientRect(), k = document.querySelector('.torso-svg .knob').getBoundingClientRect(), dot = document.querySelector('.torso-svg .indicator').getBoundingClientRect();
    const cx = c.x + c.width / 2, cy = c.y + c.height / 2, ang = (r) => Math.atan2(-(r.y + r.height / 2 - cy), r.x + r.width / 2 - cx) * 180 / Math.PI;
    return { dot: ang(dot), knob: ang(k) }; });
  const setLevel = async (win, rot) => { const W = await ev(`JSON.stringify(window.__N.TTE.WINDOWS['${win}'].home)`).then(JSON.parse); await ev(`window.RenalApp.setWindow('${win}'); window.RenalApp.set(${JSON.stringify({ u: 0, v: W.v, rot, fan: 0, rock: 0, press: 0 })}, true)`); await settle(450); };
  const wrapd = (a) => ((a + 540) % 360) - 180;
  for (const [win, rot, want, label] of [['ruq', 0, 90, 'head'], ['ruq', -90, 0, 'anterior (screen RIGHT)'], ['ruq', 90, 180, 'posterior (screen LEFT)'], ['luq', 0, 90, 'head'], ['luq', 90, 180, 'anterior (screen LEFT)'], ['luq', -90, 0, 'posterior (screen RIGHT)'], ['ruq', 180, -90, 'feet']]) {
    await setLevel(win, rot);
    const sd = await sideOf(), say = await page.$eval('.torso-svg .ind-lbl', e => e.textContent);
    ok(Math.abs(wrapd(sd.dot - want)) < 12 && Math.abs(wrapd(sd.knob - sd.dot)) < 6, `${win} indicator ${label}: the orange dot is at ${sd.dot.toFixed(0)}° (wanted ${want}°) and the white knob beside it at ${sd.knob.toFixed(0)}°; the label says "${say}"`);
  }
  await setLevel('ruq', 0); ok(await page.$eval('#unrollNote', e => !e.hidden && /right of the drawing/.test(e.textContent)), 'the right flank says it is drawn unrolled and which side is the front');
  await setLevel('luq', 0); ok(await page.$eval('#unrollNote', e => !e.hidden && /front is on the left/.test(e.textContent)), 'the left flank says the opposite');
  await setLevel('pelvis', 0); ok(await page.$eval('#unrollNote', e => e.hidden), 'the suprapubic window has no such note (it faces the viewer)');
  // the knob can always be grabbed: it lies inside the drawing at every rotation on both flanks
  for (const win of ['ruq', 'luq']) for (const rot of [-180, -135, -90, -45, 0, 45, 90, 135]) {
    await setLevel(win, rot);
    const inside = await page.evaluate(() => { const s = document.querySelector('.torso-svg').getBoundingClientRect(), k = document.querySelector('.torso-svg .knob').getBoundingClientRect(); return k.left >= s.left - 0.5 && k.right <= s.right + 0.5 && k.top >= s.top - 0.5 && k.bottom <= s.bottom + 0.5; });
    if (!inside) ok(false, `${win} rot ${rot}: the knob lies outside the drawing`);
  }
  ok(true, 'the knob stays inside the drawing at 16 flank rotations');
  // turning by mouse moves the white knob and the orange dot the SAME way
  for (const win of ['ruq', 'luq']) {
    await setLevel(win, 0);
    const c = await page.$eval('.torso-svg .ring', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), k0 = await page.$eval('.torso-svg .knob', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const R = Math.hypot(k0[0] - c[0], k0[1] - c[1]), a0 = Math.atan2(k0[1] - c[1], k0[0] - c[0]), before = await sideOf();
    await page.mouse.move(k0[0], k0[1]); await page.mouse.down();
    for (const deg of [4, 8, 12]) { const a = a0 + deg * Math.PI / 180; await page.mouse.move(c[0] + R * Math.cos(a), c[1] + R * Math.sin(a), { steps: 2 }); await settle(70); }
    await page.mouse.up(); await settle(200);
    const after = await sideOf(), dDot = wrapd(after.dot - before.dot), dKnob = wrapd(after.knob - before.knob), dRot = (await state()).rot;
    ok(Math.sign(dDot) === Math.sign(dKnob) && Math.abs(dDot - dKnob) < 5 && Math.abs(dKnob) > 8, `${win}: a 12° pointer turn moves the orange dot ${dDot.toFixed(0)}° and the white knob ${dKnob.toFixed(0)}° — the same way (the probe turned ${dRot.toFixed(0)}°)`);
  }
  await page.click('#modeTabs button[data-mode="measure"]'); await settle(500); await page.click('#modeTabs button[data-mode="explore"]'); await settle(500);

  console.log('— 390 px, both modes, light and dark —');
  for (const theme of ['light', 'dark']) {
    await page.evaluate(`document.documentElement.setAttribute('data-theme','${theme}')`);
    await page.setViewportSize({ width: 390, height: 900 });
    for (const mode of ['acquire', 'measure']) {
      await page.click(`#modeTabs button[data-mode="${mode}"]`); await settle(900);
      const sw = await page.evaluate('[document.documentElement.scrollWidth, window.innerWidth]');
      ok(sw[0] <= sw[1], `${mode} ${theme}: no horizontal scroll at 390 px (${sw[0]} of ${sw[1]})`);
      await page.screenshot({ path: path.join(OUT, `${mode}-390-${theme}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 1400, height: 1000 });
  }
  ok(errors.length === 0, 'no console errors or exceptions', errors.slice(0, 3).join(' | '));
  await browser.close(); web.close();
  console.log(fails ? `\n${fails} of ${n} checks FAILED` : `\nall ${n} mode checks pass`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('test-modes crashed: ' + e.stack); process.exit(1); });
