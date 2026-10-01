#!/usr/bin/env node
/**
 * The ultrasound worker alone (BUILT app; no 3D): how long a probe move waits when the worker
 * is busy with a detail pass, and how fast drag steps come back. node tools/perf-worker.mjs
 */
import { createServer } from 'node:http';
import { readFile, stat, readdir } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const root = resolve('dist');
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x').pathname;
    if (u === '/blank.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>w</title>'); return; }
    const p = join(root, decodeURIComponent(u));
    if ((await stat(p)).isDirectory()) throw 0;
    res.writeHead(200, { 'content-type': extname(p) === '.js' ? 'text/javascript' : 'application/octet-stream' });
    res.end(await readFile(p));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const workerFile = (await readdir(join(root, 'assets'))).find((f) => f.startsWith('engine.worker'));
const exe = process.env.CHROMIUM ?? (() => {
  const b = process.env.PLAYWRIGHT_BROWSERS_PATH;
  for (const d of readdirSync(b).filter((d) => d.startsWith('chromium-')).sort().reverse())
    for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) if (existsSync(join(b, d, sub))) return join(b, d, sub);
})();
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(base + 'blank.html');
const out = await page.evaluate(async ({ base, file }) => {
  const w = new Worker(`${base}assets/${file}`, { name: 'us' });
  let rid = 0; const pend = new Map();
  w.onmessage = (e) => { const p = pend.get(e.data.rid); pend.delete(e.data.rid); p(e.data); };
  const call = (req) => new Promise((r) => { const id = ++rid; pend.set(id, r); w.postMessage({ rid: id, req }); });
  const info = (await call({ type: 'init', base })).result;
  const W = info.windows.ruq, c = info.canon['rk-long'];
  const st = { ...c.state }, D = info.views.find((v) => v.id === 'rk-long').scoreDepth;
  const time = async (req) => { const t = performance.now(); const r = await call(req); return { ms: Math.round(performance.now() - t), r: r.result }; };
  const res = {};
  res.coarse = (await time({ type: 'frame', win: 'ruq', state: st, depth: D, quality: 'coarse' })).ms;
  res.settled = (await time({ type: 'frame', win: 'ruq', state: st, depth: D, quality: 'settled' })).ms;
  res.hd2 = (await time({ type: 'frame', win: 'ruq', state: st, depth: D, quality: 'hd2' })).ms;
  // start a 4× pass, then move the probe 30 ms later: how long until the move is answered?
  const pt = info.landmarks.kidneyRight; // any point; locate clamps to the window
  const hd4 = time({ type: 'frame', win: 'ruq', state: st, depth: D, quality: 'hd4' });
  await new Promise((r) => setTimeout(r, 30));
  const probeMove = info.dragSupported === false ? null : await time({ type: 'drag', win: 'ruq', point: [pt[0] + 20, pt[1], pt[2]], state: st, depth: D, lim: { u: W.u, v: W.v } });
  const loc = await time({ type: 'locate', win: 'ruq', point: [pt[0] + 20, pt[1], pt[2]], v: st.v });
  res.hd4 = (await hd4).ms;
  res.moveDuringHd4 = probeMove ? probeMove.ms : null;
  res.moveGotFrame = !!probeMove?.r?.frame;
  res.locateAfter = loc.ms;
  // a run of drag steps, back to back
  const steps = [];
  for (let i = 0; i < 20; i++) steps.push((await time({ type: 'drag', win: 'ruq', point: [pt[0] + 20 + i, pt[1], pt[2] + i], state: st, depth: D, lim: { u: W.u, v: W.v } })).ms);
  steps.sort((a, b) => a - b);
  res.dragStepMedian = steps[10];
  w.terminate();
  return res;
}, { base, file: workerFile });
console.log(JSON.stringify(out));
await browser.close();
server.close();
