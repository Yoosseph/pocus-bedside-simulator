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
  { name: 'right-flank-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('right-flank') },
  { name: 'left-flank-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('left-flank') },
  { name: 'suprapubic-desktop', viewport: DESKTOP, act: (a) => a.selectRegion('suprapubic') },
  { name: 'right-flank-noskin-desktop', viewport: DESKTOP, act: (a) => { a.selectRegion('right-flank'); a.setLayer('skin', false); a.setLayer('skeleton', true); a.setLayer('organs', true); } },
  { name: 'bedside-noskin-desktop', viewport: DESKTOP, act: (a) => { a.setLayer('skin', false); a.setLayer('skeleton', true); a.setLayer('organs', true); } },
  { name: 'bedside-tablet', viewport: TABLET, touch: true },
  { name: 'left-flank-tablet', viewport: TABLET, touch: true, act: (a) => a.selectRegion('left-flank') },
  { name: 'bedside-phone', viewport: PHONE, touch: true },
  { name: 'suprapubic-phone', viewport: PHONE, touch: true, act: (a) => a.selectRegion('suprapubic') },
];

const browser = await chromium.launch({
  executablePath: findChromium(),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
await mkdir(outDir, { recursive: true });
let failed = 0;
for (const s of STATES) {
  if (only && !only.has(s.name)) continue;
  const ctx = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: 1, hasTouch: !!s.touch, isMobile: s.viewport.width < 500, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.__bedside?.getState().ready, null, { timeout: 120_000 });
  if (s.act) await page.evaluate(`(${s.act.toString()})(window.__bedside.actions)`);
  // let the camera land and the region's groups load
  await page.waitForTimeout(150);
  await page.waitForFunction(() => window.__bedside.engine.idle, null, { timeout: 120_000 });
  await page.waitForTimeout(400);
  const file = join(outDir, `${s.name}.png`);
  await page.screenshot({ path: file });
  const info = await page.evaluate(() => {
    const e = window.__bedside.engine, c = e.rig.camera, st = window.__bedside.getState();
    const scroll = document.documentElement.scrollWidth > window.innerWidth;
    return { frames: e.frames, region: st.region, loaded: Object.keys(st.loaded), cam: c.position.toArray().map((v) => +v.toFixed(3)), hScroll: scroll };
  });
  const ok = errors.length === 0 && !info.hScroll;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${s.name.padEnd(28)} ${((Date.now() - t0) / 1000).toFixed(1)}s  region=${info.region} loaded=${info.loaded.join('+')} cam=${info.cam.join(',')}${info.hScroll ? ' HORIZONTAL SCROLL' : ''}`);
  for (const e of errors) console.log('     ', e);
  await ctx.close();
}
await browser.close();
server.close();
console.log(failed ? `${failed} state(s) failed` : 'all states rendered');
process.exit(failed ? 1 : 0);
