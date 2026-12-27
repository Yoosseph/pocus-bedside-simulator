#!/usr/bin/env node
/**
 * Playwright screenshots of fixed states of the BUILT app (run `npm run build` first).
 *   node tools/shots.mjs [outDir=.checks/shots] [only=name,name]
 * Chromium: $CHROMIUM, else Playwright's own install. WebGL runs on SwiftShader, so this
 * works headless on a machine without a GPU. Fails on any page error or console error.
 */
import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const root = resolve('dist');
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const outDir = resolve(args.outDir ?? '.checks/shots');
const only = args.only ? new Set(args.only.split(',')) : null;
if (!existsSync(join(root, 'index.html'))) throw new Error('dist/ is missing — run npm run build first');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  try {
    // Vercel Web Analytics' script exists only on Vercel: answer it here so it is no 404
    if (req.url.startsWith('/_vercel/')) { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(''); return; }
    let p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if ((await stat(p).catch(() => null))?.isDirectory()) p = join(p, 'index.html');
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

function findChromium() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (base && existsSync(base)) {
    for (const d of readdirSync(base).filter((d) => d.startsWith('chromium-')).sort().reverse()) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) if (existsSync(join(base, d, sub))) return join(base, d, sub);
    }
  }
  return undefined; // playwright-core's default lookup
}

const DESKTOP = { width: 1440, height: 900 };
const TABLET = { width: 1024, height: 768 };
const PHONE = { width: 390, height: 844 };
/** state name → viewport, touch, and what to do in the page before the shot */
const STATES = [
  { name: 'bedside-desktop', viewport: DESKTOP },
  { name: 'bedside-skin-desktop', viewport: DESKTOP, act: (a) => a.setLayer('skin', true) },
  { name: 'bedside-peeled-desktop', viewport: DESKTOP, act: (a) => { a.peel(); a.peel(); } },
  { name: 'right-flank-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('right-flank'), us: true },
  { name: 'left-flank-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('left-flank'), us: true },
  { name: 'suprapubic-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('suprapubic'), us: true },
  { name: 'right-flank-isolate-desktop', viewport: DESKTOP, act: (a) => { a.selectRegion('right-flank'); a.toggleIsolate(); }, us: true },
  // "Reset view" from an inspected region with the camera moved: must equal the opening view
  { name: 'reset-desktop', viewport: DESKTOP, act: (a) => { a.selectRegion('left-flank'); a.setLayer('skin', true); a.resetView(); } },
  // "Reset view" after the region has opened (probe on, cut-away compiled in): the body must be
  // whole again — the shot fails if any layer still carries the cut-away
  { name: 'reset-after-region-desktop', viewport: DESKTOP, enter: 'right-flank', act: (a) => a.resetView(), noCut: true },
  // the gown is on by default; this is the body without it
  { name: 'bedside-nogown-desktop', viewport: DESKTOP, act: (a) => a.toggleGown() },
  // the Foley toggle in the Layers panel (the reset between states takes it out again)
  { name: 'bedside-foley-desktop', viewport: DESKTOP, act: (a) => a.toggleFoley() },
  { name: 'suprapubic-foley-desktop', viewport: DESKTOP, act: (a) => { a.toggleFoley(); a.selectRegion('suprapubic'); }, us: true },
  // the patient's case: the drawer, and presets reaching the image and the 3D scene
  { name: 'case-drawer-desktop', viewport: DESKTOP, act: (a) => a.toggleCaseDrawer(true) },
  { name: 'case-hydro-right-flank-desktop', viewport: DESKTOP, act: (a) => { a.applyPreset('hydro-r-severe'); a.selectRegion('right-flank'); }, us: true },
  { name: 'case-foley-distended-suprapubic-desktop', viewport: DESKTOP, act: (a) => { a.applyPreset('luo-foley-distended'); a.selectRegion('suprapubic'); a.setLayer('muscles', false); a.toggleGown(); }, us: true },
  { name: 'bedside-tablet', viewport: TABLET, touch: true },
  { name: 'case-drawer-tablet', viewport: TABLET, touch: true, act: (a) => { a.selectRegion('left-flank'); a.toggleCaseDrawer(true); }, us: true },
  { name: 'left-flank-tablet', viewport: TABLET, touch: true, act: (a) => a.selectRegion('left-flank'), us: true },
  { name: 'bedside-phone', viewport: PHONE, touch: true },
  { name: 'case-drawer-phone', viewport: PHONE, touch: true, act: (a) => a.toggleCaseDrawer(true) },
  { name: 'suprapubic-phone', viewport: PHONE, touch: true, act: (a) => a.selectRegion('suprapubic'), us: true },
  { name: 'bedside-ao-desktop', viewport: DESKTOP, ao: true },
  // 10 Oct: the ultrasound machine by the bed, the probe parked (no region) and in use
  { name: 'machine-desktop', viewport: DESKTOP, then: () => { const e = window.__bedside.engine, V = e.rig.camera.position.constructor; e.rig.set(new V(-0.45, 1.55, -0.25), new V(1.02, 1.1, -1.2)); e.userMoved = true; } },
  { name: 'machine-right-flank-desktop', viewport: DESKTOP, act: (a) => { a.selectRegion('right-flank'); }, us: true, then: () => { const e = window.__bedside.engine, V = e.rig.camera.position.constructor; e.rig.set(new V(-1.3, 1.7, 0.6), new V(0.2, 0.8, -0.7)); e.userMoved = true; } },
  // the other scans (scans/, each in its own engine): a region of each, a position, a case
  { name: 'scan-gastric-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('epigastric'), us: true },
  { name: 'scan-gastric-rld-desktop', viewport: DESKTOP, act: (a) => { a.selectRegion('epigastric'); window.__bedside.engine.us.goToView('ant-sag-rld', 200); }, us: true },
  { name: 'scan-cardiac-parasternal-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('parasternal'), us: true },
  { name: 'scan-cardiac-subcostal-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('subcostal'), us: true },
  { name: 'scan-lung-right-desktop', viewport: DESKTOP, act: (a) => { a.setLung({ case: 'b', probe: 'linear' }); a.selectRegion('right-chest'); }, us: true },
  { name: 'scan-dvt-right-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('right-leg'), us: true },
  { name: 'scan-dvt-popliteal-desktop', viewport: DESKTOP, act: (a) => { a.selectRegion('left-leg'); window.__bedside.engine.us.goToView('p5', 200); }, us: true },
  { name: 'scan-bedside-cardiac-desktop', viewport: DESKTOP, act: (a) => a.setDockScan('cardiac') },
  { name: 'scan-case-drawer-dvt-desktop', viewport: DESKTOP, act: (a) => { a.setDockScan('dvt'); a.toggleCaseDrawer(true); } },
  { name: 'scan-cardiac-apical-tablet', viewport: TABLET, touch: true, act: (a) => a.selectRegion('apical'), us: true },
  { name: 'scan-gastric-phone', viewport: PHONE, touch: true, act: (a) => a.selectRegion('epigastric'), us: true },
  { name: 'scan-dvt-phone', viewport: PHONE, touch: true, act: (a) => a.selectRegion('right-leg'), us: true },
  // the female body (own page: ?sex=female)
  { name: 'female-bedside-desktop', viewport: DESKTOP, female: true },
  { name: 'female-bedside-skin-desktop', viewport: DESKTOP, female: true, act: (a) => a.setLayer('skin', true) },
  { name: 'female-hair-desktop', viewport: DESKTOP, female: true, act: (a) => a.setLayer('skin', true), then: () => { const e = window.__bedside.engine, V = e.rig.camera.position.constructor; e.rig.set(new V(-0.45, 1.05, -0.95), new V(0, 0.72, -0.82)); e.userMoved = true; } },
  { name: 'female-right-flank-desktop', viewport: DESKTOP, female: true, act: (a) => a.selectRegion('right-flank'), us: true },
  { name: 'female-left-flank-desktop', viewport: DESKTOP, female: true, act: (a) => a.selectRegion('left-flank'), us: true },
  { name: 'female-suprapubic-desktop', viewport: DESKTOP, female: true, act: (a) => a.selectRegion('suprapubic'), us: true },
  { name: 'female-suprapubic-foley-desktop', viewport: DESKTOP, female: true, act: (a) => { a.toggleFoley(); a.selectRegion('suprapubic'); }, us: true },
  { name: 'female-bedside-tablet', viewport: TABLET, touch: true, female: true },
  { name: 'female-right-flank-tablet', viewport: TABLET, touch: true, female: true, act: (a) => a.selectRegion('right-flank'), us: true },
  { name: 'female-bedside-phone', viewport: PHONE, touch: true, female: true },
  { name: 'female-suprapubic-phone', viewport: PHONE, touch: true, female: true, act: (a) => a.selectRegion('suprapubic'), us: true },
];

const browser = await chromium.launch({
  executablePath: findChromium(),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
await mkdir(outDir, { recursive: true });
let failed = 0;
// one page per viewport (loading the whole body takes a while on a software renderer); the
// states of a group run one after another on that page, from a reset
const groups = new Map();
for (const s of STATES) {
  if (only && !only.has(s.name)) continue;
  const key = `${s.viewport.width}x${s.viewport.height}|${!!s.touch}|${!!s.ao}|${!!s.female}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(s);
}
for (const list of groups.values()) {
  const g = list[0];
  const ctx = await browser.newContext({ viewport: g.viewport, deviceScaleFactor: 1, hasTouch: !!g.touch, isMobile: g.viewport.width < 500, reducedMotion: 'reduce' });
  // the Umami tag's script comes from the network: answer it here so the shots work offline
  await ctx.route('https://cloud.umami.is/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  const page = await ctx.newPage();
  let errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  const tLoad = Date.now();
  await page.goto(g.ao ? `${url}${process.env.SHOT_QUERY ?? ''}` : `${url}?quality=low${g.female ? '&sex=female' : ''}`);
  await page.waitForFunction(() => window.__bedside?.getState().ready && !window.__bedside.getState().loading, null, { timeout: 300_000 });
  console.log(`     ${g.viewport.width}×${g.viewport.height}: body loaded in ${((Date.now() - tLoad) / 1000).toFixed(0)} s`);
  // the other scans' engines start once the renal one is aligned; wait for them when a state uses one
  if (list.some((s) => /^scan-/.test(s.name))) await page.waitForFunction(() => Object.keys(window.__bedside.engine.scanReport).length >= 4, null, { timeout: 400_000, polling: 1000 });
  for (const s of list) {
    const t0 = Date.now();
    await page.evaluate(() => {
      const b = window.__bedside;
      b.actions.bedside(); b.actions.applyPreset('normal'); b.actions.toggleCaseDrawer(false); b.actions.resetLayers(); b.actions.select(null);
      b.store.setState({ isolate: false, nearest: null, peelDepth: 4 });
      // a state that placed the camera itself (`then`) leaves it taken: give it back
      if (b.engine.userMoved && !b.getState().region) b.engine.frameBedside(0);
      if (b.getState().dockScan !== 'all' || b.getState().lung.case !== 'normal') { b.actions.setDockScan('all'); b.actions.setLung({ case: 'normal', probe: 'sector' }); b.engine.us.setPosition('gastric', 'supine'); b.engine.us.setPosition('cardiac', null); }
    });
    if (s.enter) {
      await page.evaluate((id) => window.__bedside.actions.selectRegion(id), s.enter);
      await page.waitForFunction(() => { const st = window.__bedside.getState(); return st.usReady && st.nearest && window.__bedside.engine.probe.group.visible; }, null, { timeout: 180_000 });
    }
    if (s.act) await page.evaluate(`(${s.act.toString()})(window.__bedside.actions)`);
    await page.waitForTimeout(200);
    await page.waitForFunction(() => window.__bedside.engine.idle, null, { timeout: 120_000 });
    // an inspected region: wait for the engine's settled image and its nearest-view reading
    if (s.us) await page.waitForFunction(() => { const st = window.__bedside.getState(); return st.usReady && st.nearest && window.__bedside.engine.us.lastFrame; }, null, { timeout: 180_000 });
    if (s.then) { await page.evaluate(`(${s.then.toString()})()`); await page.waitForTimeout(300); }
    // the scene has stopped redrawing (detail passes and AO done)
    await page.waitForFunction(() => performance.now() - window.__bedside.engine.lastRender > 1500, null, { timeout: 300_000, polling: 500 });
    const file = join(outDir, `${s.name}.png`);
    await page.screenshot({ path: file, timeout: 180_000 });
    const info = await page.evaluate(() => {
      const e = window.__bedside.engine, c = e.rig.camera, st = window.__bedside.getState();
      const scroll = document.documentElement.scrollWidth > window.innerWidth;
      return { region: st.region, cam: c.position.toArray().map((v) => +v.toFixed(3)), hScroll: scroll,
        nearest: st.nearest?.view ? `${st.nearest.view.id} ${st.nearest.stars}*` : st.nearest ? 'none' : '', sim: e.sim ? `s=${e.sim.s.toFixed(3)} res=${JSON.stringify(e.sim.residualMm)}` : '' };
    });
    if (s.noCut) {
      const cut = await page.evaluate(() => [...window.__bedside.engine.anatomy.layers.values()].filter((l) => l.cut.value > 0 || 'ANATOMY_CUT' in (l.mesh.material.defines ?? {})).map((l) => l.id));
      if (cut.length) errors.push(`cut-away still on after reset: ${cut.join(', ')}`);
    }
    const ok = errors.length === 0 && !info.hScroll;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${s.name.padEnd(30)} ${((Date.now() - t0) / 1000).toFixed(1)}s  region=${info.region} cam=${info.cam.join(',')}${info.nearest ? ' view=' + info.nearest : ''}${info.hScroll ? ' HORIZONTAL SCROLL' : ''}`);
    if (info.sim && s.us) console.log('      alignment', info.sim);
    for (const e of errors) console.log('     ', e);
    errors = [];
  }
  await ctx.close();
}
await browser.close();
server.close();
console.log(failed ? `${failed} state(s) failed` : 'all states rendered');
process.exit(failed ? 1 : 0);
