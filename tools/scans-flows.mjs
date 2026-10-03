// Flows through the other scans in the built app (positions, cases, compression, calipers, probes).
// Headless Chromium on SwiftShader (PLAYWRIGHT_BROWSERS_PATH); the body takes ~1–2 min to load.
// node tools/scans-flows.mjs [out=.checks/flows] [only=a,b] [vp=phone]
import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const root = resolve(args.dist ?? 'dist'), outDir = resolve(args.out ?? '.checks/flows');
const only = args.only ? new Set(args.only.split(',')) : null;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  try { let p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if ((await stat(p).catch(() => null))?.isDirectory()) p = join(p, 'index.html'); const b = await readFile(p); res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const base = process.env.PLAYWRIGHT_BROWSERS_PATH; let exe;
for (const d of readdirSync(base).filter((d) => d.startsWith('chromium-')).sort().reverse()) for (const s of ['chrome-linux64/chrome', 'chrome-linux/chrome']) if (!exe && existsSync(join(base, d, s))) exe = join(base, d, s);
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await mkdir(outDir, { recursive: true });
const phone = args.vp === 'phone';
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', hasTouch: phone, isMobile: phone });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
await page.goto(`${url}?quality=low${args.sex === 'female' ? '&sex=female' : ''}`);
await page.waitForFunction(() => window.__bedside?.getState().ready && !window.__bedside.getState().loading, null, { timeout: 400_000 });
await page.waitForFunction(() => Object.keys(window.__bedside.engine.scanReport).length >= 4, null, { timeout: 400_000, polling: 1000 });
const settled = async (ms = 3000) => {
  await page.waitForFunction(() => { const st = window.__bedside.getState(); const f = window.__bedside.engine.us.lastFrame; return st.usReady && st.nearest && f && (f.quality !== 'coarse'); }, null, { timeout: 240_000 });
  await page.waitForFunction(() => window.__bedside.engine.idle, null, { timeout: 120_000 });
  await page.waitForTimeout(ms);
};
const ev = (fn, arg) => page.evaluate(fn, arg);
const state = () => ev(() => { const s = window.__bedside.getState(); return { region: s.region, scan: s.scan, win: s.win, probe: Object.fromEntries(Object.entries(s.probe).map(([k, v]) => [k, +(+v).toFixed(1)])), nearest: s.nearest?.view ? `${s.nearest.view.id} ${s.nearest.stars}*` : s.nearest?.closest ? `none (closest ${s.nearest.closest.name}: ${s.nearest.closest.how})` : null, inImage: s.inImage, measure: s.measure, positions: s.positions, roll: +window.__bedside.engine.roll.toFixed(2) }; });
const enter = async (id) => { await ev((id) => { const b = window.__bedside; b.actions.bedside(); b.store.setState({ nearest: null, frozen: false }); b.actions.selectRegion(id); }, id); await settled(); };
const go = async (view) => { await ev((v) => { window.__bedside.store.setState({ nearest: null }); window.__bedside.engine.us.goToView(v, 300); }, view); await page.waitForTimeout(800); await settled(); };
const FLOWS = {
  'gastric-rld': async () => { await enter('epigastric'); await go('ant-sag-rld'); },
  'gastric-measure': async () => {
    await enter('epigastric'); await go('ant-sag-rld');
    await ev(() => window.__bedside.engine.us.toggleFreeze());
    // calipers across the antrum: find it from the frame's labels, click its outer wall on the canvas
    const pts = await ev(() => {
      const us = window.__bedside.engine.us, f = us.lastFrame, scr = us.screen, g = scr.geo, cv = scr.canvas.getBoundingClientRect();
      const l = f.labels.find((x) => x.name === 'Antrum'); if (!l) return null;
      const X = (x) => cv.left + g.ax + x * g.s, Y = (y) => cv.top + g.ay + y * g.s, r = 11;
      return [[X(l.x - r), Y(l.y)], [X(l.x + r), Y(l.y)], [X(l.x), Y(l.y - r)], [X(l.x), Y(l.y + r)]];
    });
    if (pts) for (const [x, y] of pts) await page.mouse.click(x, y);
    await page.waitForTimeout(800);
  },
  'cardiac-a4c': async () => { await enter('apical'); },
  'cardiac-supine-a4c': async () => { await enter('apical'); await ev(() => window.__bedside.engine.us.setPosition('cardiac', 'supine')); await page.waitForTimeout(1500); await settled(); },
  'cardiac-ivc': async () => { await enter('subcostal'); await go('ivc-lax'); },
  'lung-blines-linear': async () => { await enter('right-chest'); await ev(() => window.__bedside.actions.setLung({ case: 'b', probe: 'linear' })); await page.waitForTimeout(1500); await settled(); },
  'lung-effusion-r3': async () => { await enter('right-chest'); await ev(() => window.__bedside.actions.setLung({ case: 'effusion', probe: 'sector' })); await go('R3'); },
  'dvt-compress-normal': async () => { await enter('right-leg'); await ev(() => window.__bedside.engine.us.set({ press: 15 })); await page.waitForTimeout(1200); await settled(); },
  'dvt-compress-clot': async () => { await enter('right-leg'); await ev(() => window.__bedside.actions.setDvtCase({ thrombus: 'p1', echogenicity: 'faint', occlusion: 'occlusive' })); await page.waitForTimeout(1500); await ev(() => window.__bedside.engine.us.set({ press: 15 })); await page.waitForTimeout(1200); await settled(); },
  'dvt-popliteal': async () => { await enter('left-leg'); await go('p5'); },
  'renal-after-scans': async () => { await enter('right-flank'); },
  'bedside-lung': async () => { await ev(() => { const b = window.__bedside; b.actions.bedside(); b.actions.setDockScan('lung'); }); await page.waitForTimeout(2500); },
  'bedside-cardiac': async () => { await ev(() => { const b = window.__bedside; b.actions.bedside(); b.actions.setDockScan('cardiac'); }); await page.waitForTimeout(2500); },
  'bedside-all': async () => { await ev(() => { const b = window.__bedside; b.actions.bedside(); b.actions.setDockScan('all'); }); await page.waitForTimeout(2500); },
  'all-apical': async () => { await ev(() => window.__bedside.actions.setDockScan('all')); await enter('apical'); },
  'bedside-dvt': async () => { await ev(() => { const b = window.__bedside; b.actions.bedside(); b.actions.setDockScan('dvt'); }); await page.waitForTimeout(2500); },
};
for (const [name, fn] of Object.entries(FLOWS)) {
  if (only && !only.has(name)) continue;
  const t0 = Date.now();
  try {
    await fn();
    await page.screenshot({ path: join(outDir, `${name}${phone ? '-phone' : ''}.png`), timeout: 180_000 });
    console.log(`ok   ${name.padEnd(22)} ${((Date.now() - t0) / 1000).toFixed(0)}s ${JSON.stringify(await state())}`);
  } catch (e) { console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); await page.screenshot({ path: join(outDir, `${name}-fail.png`) }).catch(() => {}); }
  for (const e of errors.splice(0)) console.log('    ', e.slice(0, 500));
  await ev(() => { const b = window.__bedside; b.store.setState({ frozen: false }); b.actions.setDvtCase({ thrombus: 'none' }); b.actions.setLung({ case: 'normal', probe: 'sector' }); b.engine.us.setPosition('cardiac', null); b.engine.us.setPosition('gastric', 'supine'); b.engine.us.clearCalipers(); });
}
await browser.close(); server.close();
