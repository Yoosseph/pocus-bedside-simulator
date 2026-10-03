// tte-sheet.js — render arbitrary TTE poses to a JSON contact sheet (then tools/sheet.py).
// Usage: node tools/tte-sheet.js out.json 'win:u,v,rot,fan,rock[,depth]' ...
//        node tools/tte-sheet.js out.json --canon          (all calibrated views)
// © 2026 POCUS Bedside Simulator contributors
const fs = require('fs');
const TEE = require('./load')(['vec', 'anatomy', 'body', 'echo', 'tte', 'views', 'canonical']);
const { TTE, Echo, Views } = TEE;

const out = [];
const args = process.argv.slice(3);

function tile(name, win, st, depth) {
  const p = TTE.pose(win, st);
  if (!p) { console.error('off torso:', name); return; }
  const d = depth || TTE.WINDOWS[win].depth;
  const r = Echo.raster(p, d, 0.62);
  const blocked = TTE.centreBlock(p, d);
  out.push({ name, W: r.W, H: r.H, px: r.px, img: Buffer.from(Echo.shade(r)).toString('base64'), labels: Echo.labels(r) });
  const ar = Echo.areas(r);
  const top = Object.keys(ar).filter(k => ar[k] > 0.4 && !['SOFT', 'SKIN', 'FAT', 'MUSCLE', 'SHADOW', 'RFAT'].includes(k))
    .sort((a, b) => ar[b] - ar[a]).map(k => `${k}:${ar[k].toFixed(1)}`).join(' ');
  console.log(name.padEnd(26), 'centre', blocked ? `BLOCKED@${blocked}mm` : 'clear', '\n   ', top);
}

if (args[0] === '--canon') {
  Views.LIST.forEach(v => {
    const c = (TEE.CANON || {})[v.id];
    if (!c) { console.error('no canonical for', v.id); return; }
    const s = c.state;
    tile(`${v.short} ${s.u.toFixed(0)},${s.v.toFixed(0)} r${s.rot.toFixed(0)} f${s.fan.toFixed(0)} k${s.rock.toFixed(0)}`,
      v.window, s, v.scoreDepth);
  });
} else {
  args.forEach(a => {
    const [win, rest] = a.split(':');
    const n = rest.split(',').map(Number);
    tile(`${win} ${n.slice(0, 5).join('/')}`, win, { u: n[0], v: n[1], rot: n[2], fan: n[3], rock: n[4], press: n[6] || 0 }, n[5]);
  });
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
