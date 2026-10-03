// verify.js — headless checks of the POCUS view library, scoring and speed. Exit code 1 on failure.
// Usage: node tools/verify.js            © 2026 POCUS Bedside Simulator contributors
//
// For every view, at its stored canonical probe state:
//   health   the rendered (shadowed) image really shows every required structure and none of
//            the excluded ones, AND the state scores 3★ against itself — Views.health(), the
//            same rule the app uses to decide whether an advanced view may be named in
//            Explore. A basic view failing this is a FAILURE (it is an Acquire target); an
//            advanced view failing is a WARNING and is hidden from the learner.
//   robust   small hand tremor (±2 mm slide, ±4° rotate/fan/rock) still passes most of the time.
//   nearest  Explore names this view, not another, at its own canonical state.
// Ends with "all views pass" only when nothing failed.
const TEE = require('./load')(['vec', 'anatomy', 'body', 'echo', 'tte', 'views', 'canonical']);
const { Views, TTE, Echo } = TEE;
let fail = 0, warn = 0;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
function why(h) {
  const bits = h.missing.map(m => m.sid ? `${m.sid} ${m.area.toFixed(2)} of ${m.want} cm²` : m)
    .concat(h.unwanted.map(u => `+${u.sid} ${u.area.toFixed(1)} cm²`));
  if (!h.selfOK && h.self) bits.push('self-score ' + (h.self.pass ? h.self.stars + '★' : 'fails: missing ' + h.self.structures.missing.join(',') + (h.self.structures.unwanted.length ? ' unwanted ' + h.self.structures.unwanted.join(',') : '')));
  return bits.join('; ');
}

Views.LIST.forEach(v => {
  const c = TEE.CANON[v.id];
  if (!c) { console.log('FAIL', v.id.padEnd(11), 'no canonical state'); fail++; return; }
  const h = Views.health(v.id), basic = v.tier !== 'advanced';
  if (!h.ok) {
    if (basic) { console.log('FAIL', v.id.padEnd(11), 'basic view, reference image not recognisable:', why(h)); fail++; }
    else { console.log('WARN', v.id.padEnd(11), 'advanced view hidden from Explore:', why(h)); warn++; return; }
  }
  let ok = 0, N = 30;
  for (let i = 0; i < N; i++) {
    const st = Object.assign({}, c.state);
    st.u += rnd() * 4; st.v += rnd() * 4; st.rot += rnd() * 8; st.fan += rnd() * 8; st.rock += rnd() * 8;
    if (Views.score(v.id, st).pass) ok++;
  }
  const confused = Views.LIST.filter(w => w.id !== v.id && w.window === v.window && Views.shown(w) && Views.score(w.id, c.state).pass).map(w => w.id);
  const near = Views.nearest(v.window, c.state);
  const line = `${v.id.padEnd(11)} ${basic ? 'basic   ' : 'advanced'} robust ${String(ok).padStart(2)}/${N}  nearest=${near.view ? near.view.id : '-'}${confused.length ? '  also passes: ' + confused.join(',') : ''}`;
  if (h.ok && ok < N * 0.6) { warn++; console.log('WARN', line); } else console.log(h.ok ? 'ok  ' : '    ', line);
  if (h.ok && (!near.view || near.view.id !== v.id) && !confused.length) { console.log('FAIL', v.id.padEnd(11), 'nearest-view mismatch'); fail++; }
});

// speed at the app's interactive and settled resolutions (170 mm depth, PLAX)
const p = TTE.pose('parasternal', TEE.CANON.plax.state);
[[170 / 150, 'interactive'], [170 / 300, 'settled']].forEach(([px, name]) => {
  let t0 = Date.now(), n = 0;
  while (Date.now() - t0 < 1000) { Echo.raster(p, 170, px); n++; }
  console.log(`raster ${name.padEnd(11)} ${(1000 / n).toFixed(1)} ms/frame`);
});
const shown = Views.LIST.filter(Views.shown).length;
console.log(`${shown}/${Views.LIST.length} views shown to the learner (${Views.BASIC.length} basic + ${shown - Views.BASIC.length} advanced)`);
console.log(fail ? `${fail} FAILURES, ${warn} warnings` : `all views pass (${warn} warnings)`);
process.exit(fail ? 1 : 0);
