#!/usr/bin/env node
/**
 * Stability checks of the BUILT app (run `npm run build` first), headless on SwiftShader:
 *   node tools/stability.mjs [outDir=.checks/stability] [only=scanfail,ctxloss,sexswitch]
 * - scanfail: a scan engine that cannot load (its /engine/gastric/ files 404) shows an error
 *   while its region is open ("Not running", usError), and leaving for renal clears it.
 * - ctxloss: WEBGL_lose_context drops the 3D context: the error toast shows; on restore it goes
 *   and the scene draws again.
 * - sexswitch: Male → Female releases the old engine: its canvas's context is lost
 *   (forceContextLoss) and the old Engine object is garbage-collected (nothing keeps it).
 * Chromium: $CHROMIUM, else Playwright's own install.
 */
import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const root = resolve(args.dist ?? 'dist');
const outDir = resolve(args.outDir ?? '.checks/stability');
const only = args.only ? new Set(args.only.split(',')) : null;
if (!existsSync(join(root, 'index.html'))) throw new Error('dist/ is missing — run npm run build first');
await mkdir(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
let broken = null; // a path prefix answered with 404 (a scan engine that cannot load)
const server = createServer(async (req, res) => {
  try {
    // Vercel Web Analytics' script exists only on Vercel: answer it here so it is no 404
    if (req.url.startsWith('/_vercel/')) { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(''); return; }
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (broken && path.startsWith(broken)) { res.writeHead(404); res.end('gone'); return; }
    let p = join(root, path);
    if ((await stat(p).catch(() => null))?.isDirectory()) p = join(p, 'index.html');
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/?quality=low`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'],
});

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); };
async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const log = [];
  page.on('console', (m) => log.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => log.push(`pageerror: ${e.message}`));
  await page.goto(url);
  await page.waitForFunction(() => window.__bedside?.getState().ready && !window.__bedside.getState().loading && window.__bedside.getState().usReady, null, { timeout: 300_000 });
  return { ctx, page, log };
}
const quiet = (page) => page.waitForFunction(() => window.__bedside.engine.idle && performance.now() - window.__bedside.engine.lastRender > 1500, null, { timeout: 300_000, polling: 500 });

if (!only || only.has('scanfail')) {
  broken = '/engine/gastric/';
  const { ctx, page, log } = await open();
  await page.evaluate(() => window.__bedside.actions.selectRegion('epigastric'));
  const err = await page.waitForFunction(() => window.__bedside.getState().usError, null, { timeout: 120_000 }).then((h) => h.jsonValue()).catch(() => null);
  check('scanfail: error while its region is open', !!err && /gastric/.test(err), JSON.stringify(err));
  const live = await page.textContent('.us-panel .live').catch(() => null);
  check('scanfail: panel says Not running', live === 'Not running', JSON.stringify(live));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(outDir, 'scanfail.png'), timeout: 180_000 });
  await page.evaluate(() => window.__bedside.actions.selectRegion('right-flank'));
  const back = await page.waitForFunction(() => { const s = window.__bedside.getState(); return s.usReady && !s.usError && s.nearest; }, null, { timeout: 180_000 }).then(() => true).catch(() => false);
  check('scanfail: renal region clears it and runs', back);
  const unhandled = log.filter((l) => /Uncaught|unhandled/i.test(l));
  check('scanfail: no unhandled rejections', unhandled.length === 0, unhandled.join(' | '));
  broken = null;
  await ctx.close();
}

if (!only || only.has('ctxloss')) {
  const { ctx, page, log } = await open();
  await quiet(page);
  const f0 = await page.evaluate(() => window.__bedside.engine.frames);
  await page.evaluate(() => { window.__lose = window.__bedside.engine.renderer.getContext().getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
  const err = await page.waitForFunction(() => window.__bedside.getState().error, null, { timeout: 30_000 }).then((h) => h.jsonValue()).catch(() => null);
  check('ctxloss: error toast on loss', !!err && /lost its graphics/.test(err), JSON.stringify(err));
  await page.screenshot({ path: join(outDir, 'ctxloss-lost.png'), timeout: 180_000 });
  await page.evaluate(() => window.__lose.restoreContext());
  const cleared = await page.waitForFunction(() => !window.__bedside.getState().error, null, { timeout: 30_000 }).then(() => true).catch(() => false);
  check('ctxloss: toast cleared on restore', cleared);
  await page.waitForTimeout(500);
  await quiet(page);
  const f1 = await page.evaluate(() => window.__bedside.engine.frames);
  check('ctxloss: draws again after restore', f1 > f0, `frames ${f0} → ${f1}`);
  // the region still opens and images after a restore
  await page.evaluate(() => window.__bedside.actions.selectRegion('right-flank'));
  const ok = await page.waitForFunction(() => { const s = window.__bedside.getState(); return s.usReady && s.nearest?.view; }, null, { timeout: 180_000 }).then(() => true).catch(() => false);
  check('ctxloss: region opens after restore', ok);
  await quiet(page);
  await page.screenshot({ path: join(outDir, 'ctxloss-restored-right-flank.png'), timeout: 180_000 });
  const errs = log.filter((l) => /^error|pageerror/.test(l) && !/context lost/i.test(l));
  check('ctxloss: no other console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

if (!only || only.has('sexswitch')) {
  const { ctx, page, log } = await open();
  await page.evaluate(() => { window.__oldCanvas = window.__bedside.engine.renderer.domElement; window.__oldEngine = new WeakRef(window.__bedside.engine); });
  await page.evaluate(() => window.__bedside.actions.setSex('female'));
  await page.waitForFunction(() => window.__bedside && window.__bedside.getState().sex === 'female' && window.__bedside.getState().ready && !window.__bedside.getState().loading && window.__bedside.getState().usReady, null, { timeout: 300_000 });
  const lost = await page.evaluate(() => { const c = window.__oldCanvas; const gl = c.getContext('webgl2') || c.getContext('webgl'); delete window.__oldCanvas; return gl ? gl.isContextLost() : 'no context'; });
  check('sexswitch: old WebGL context released', lost === true, String(lost));
  let gone = false;
  for (let i = 0; i < 8 && !gone; i++) {
    await page.evaluate(() => window.gc?.());
    await page.waitForTimeout(500);
    gone = await page.evaluate(() => window.__oldEngine.deref() === undefined);
  }
  check('sexswitch: old engine garbage-collected', gone);
  const ctxWarn = log.filter((l) => /Too many active WebGL contexts/i.test(l));
  check('sexswitch: no context-limit warning', ctxWarn.length === 0);
  await ctx.close();
}

await browser.close();
server.close();
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
