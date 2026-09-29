/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// shot-body.js — screenshot the two body drawings at a set of probe states, so a change to
// them can be LOOKED AT rather than asserted, and check that they agree with each other and
// with the readout.   Usage: node tools/shot-body.js [outDir] [--page dist]
//
// Ported from the FAST Exam Simulator v0.8. It exists because of FAST v0.7: the front view drew
// an angle the projection does not have, every test was green, and the only way anyone found
// out was Yuriy reading the picture. It asserts, in every state and in both themes:
//   1. the front view and the cross-section say the same thing about the indicator;
//   2. both agree with the Indicator readout;
//   3. no indicator label's rendered box escapes its own drawing (getBBox vs the viewBox);
// and it writes a PNG of the probe panel for each state to a gitignored folder (.checks/body)
// so the drawings can be looked at — the part that actually found FAST's bug.
//
// The renal states: the FLAT-PHONE start of each window (v0.4, through app.phoneRebase), the
// quarter turn from it and a mid-slide on each flank (FAST's eight); each window's HOME (rot 0,
// indicator toward the head) with the same turn and slide; PLUS the six calibrated views — the states a learner is
// taken to by "Go to a view" — and a pathology case, so the organ drawings follow the case.
//
// --flip / --noclamp (proof that the check can fail) patch the page IN THE BROWSER before the
// states are driven: --flip reverses the front view's through-the-page sense, --noclamp removes
// the label clamp. Neither touches a file on disk.
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.log('Playwright not installed — skipping.'); process.exit(0); }
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const OUT = args.find(a => !a.startsWith('--')) || path.join(ROOT, '.checks', 'body');
const PAGE = args.includes('--dist') ? path.join(ROOT, 'dist', 'index.html') : path.join(ROOT, 'index.html');
const FLIP = args.includes('--flip'), NOCLAMP = args.includes('--noclamp');
fs.mkdirSync(OUT, { recursive: true });

const NS = `(window.TEE||Object.keys(window).map(function(k){return window[k]}).filter(function(v){return v&&typeof v==='object'&&v.TTE&&v.Views&&v.Echo})[0])`;

const STATES = [
  /* v0.4: the FLAT-PHONE starts, driven through the app's own phoneRebase (FAST's eight) */
  { id: 'flat-ruq', win: 'ruq', flat: true },
  { id: 'flat-ruq-turned', win: 'ruq', flat: true, turn: 90 },
  { id: 'flat-ruq-slid', win: 'ruq', flat: true, du: 40 },
  { id: 'flat-luq', win: 'luq', flat: true },
  { id: 'flat-luq-turned', win: 'luq', flat: true, turn: 90 },
  { id: 'flat-luq-slid', win: 'luq', flat: true, du: -40 },
  { id: 'flat-pelvis', win: 'pelvis', flat: true },
  { id: 'flat-pelvis-turned', win: 'pelvis', flat: true, turn: 90 },
  { id: 'ruq-home', win: 'ruq', home: true },
  { id: 'ruq-turned', win: 'ruq', home: true, turn: 90 },
  { id: 'ruq-slid', win: 'ruq', home: true, du: 40 },
  { id: 'luq-home', win: 'luq', home: true },
  { id: 'luq-turned', win: 'luq', home: true, turn: 90 },
  { id: 'luq-slid', win: 'luq', home: true, du: -40 },
  { id: 'pelvis-home', win: 'pelvis', home: true },
  { id: 'pelvis-turned', win: 'pelvis', home: true, turn: 90 },
  { id: 'view-rk-long', view: 'rk-long' },
  { id: 'view-rk-short', view: 'rk-short' },
  { id: 'view-lk-long', view: 'lk-long' },
  { id: 'view-lk-short', view: 'lk-short' },
  { id: 'view-bl-trans', view: 'bl-trans' },
  { id: 'view-bl-sag', view: 'bl-sag' },
  { id: 'case-severe-small-balloon', view: 'bl-sag', pathology: true }
];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
  const errs = [];
  let fails = 0;
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('file://' + PAGE);
  await page.waitForFunction(`!!window.RenalApp && !!${NS}`);
  if (FLIP || NOCLAMP) {
    await page.evaluate(({ FLIP, NOCLAMP, NSsrc }) => {
      const N = eval(NSsrc), T = N.TorsoUI.TorsoUI.prototype, R = N.TorsoUI.RingUI.prototype;
      if (FLIP) {                                   // the v0.7 class of fault: the front view says the opposite through the page
        const up = T.update;
        T.update = function (pose) {
          up.call(this, pose);
          if (!pose) return;
          const i = pose.i, flipped = [i[0], -i[1], i[2]];
          this.indLbl.textContent = 'indicator → ' + N.TorsoUI.indicatorSay(flipped);
        };
      }
      if (NOCLAMP) {                                // remove the measured-width clamp on both drawings
        T.place = function (t, cx, cy) { t.setAttribute('x', cx.toFixed(1)); t.setAttribute('y', cy.toFixed(1)); };
        const ru = R.update;
        R.update = function (pose) {
          ru.call(this, pose);
          if (!pose) return;
          const st = this.app.state, s = N.Body.surface(st.u, st.v, N.TTE.WINDOWS[this.app.win]); if (!s) return;
          const p = this.pt(s.p[0], s.p[1]), ix = pose.i[0], iy = pose.i[1], A = 52 * Math.hypot(ix, iy);
          this.indLbl.setAttribute('x', (p[0] + ix * (A + 30)).toFixed(1));
          this.indLbl.setAttribute('y', (p[1] - iy * (A + 30) + 5).toFixed(1));
        };
      }
    }, { FLIP, NOCLAMP, NSsrc: NS });
  }

  for (const theme of ['light', 'dark']) {
    for (const s of STATES) {
      const pose = await page.evaluate(({ s, theme, NSsrc }) => {
        const N = eval(NSsrc), a = window.RenalApp, R = N.Renal;
        document.documentElement.setAttribute('data-theme', theme);
        if (a.frozen) a.unfreeze();
        const NORM = { hydro: 'none', length: 'normal', cortex: 'normal', echo: 'normal', extra: 'none' };
        R.kidneyPreset('right', NORM); R.kidneyPreset('left', NORM);
        R.setCase({ bladder: { volume: 'full', shape: 'ellipsoid', foley: 'none', contents: 'clear', wall: 'normal' }, sex: 'f' });
        if (s.pathology) {
          R.kidneyPreset('right', { hydro: 'severe', extra: 'mass' }); R.kidneyPreset('left', { length: 'small', cortex: 'thin', echo: 'increased' });
          R.setCase({ bladder: { volume: 'small', shape: 'prism', foley: 'balloon' }, sex: 'm' });
        }
        if (s.view) {
          const v = N.Views.BY[s.view];
          a.setWindow(v.window);
          a.state = N.TTE.clampState(v.window, N.Views.canon(s.view).state);
        } else if (s.flat) {
          a.setWindow(s.win);
          const W = N.TTE.WINDOWS[s.win];
          a.state = N.TTE.clampState(s.win, { u: (s.du || 0), v: (W.v[0] + W.v[1]) / 2, rot: 0, fan: 0, rock: 0, press: 0 });
          a.phoneRebase();                          // the flat start through the app's OWN path
          if (s.turn) a.set({ rot: a.state.rot + s.turn }, true);
        } else {
          a.setWindow(s.win);
          const W = N.TTE.WINDOWS[s.win];
          a.state = N.TTE.clampState(s.win, Object.assign({}, W.home, { u: W.home.u + (s.du || 0) }));
          if (s.turn) a.state = N.TTE.clampState(s.win, Object.assign({}, a.state, { rot: a.state.rot + s.turn }));
        }
        a.set({});
        const p = N.TTE.pose(a.win, a.state);
        return p ? p.i.map(x => +x.toFixed(3)) : null;
      }, { s, theme, NSsrc: NS });
      /* read the words AFTER the drawing has settled: a.set() renders on the next frame, and
         reading in the same turn returns the PREVIOUS state's label — which looks exactly like
         a wrong answer. */
      await page.waitForTimeout(250);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const said = await page.evaluate(() => {
        function outside(sel) {
          const bad = [];
          document.querySelectorAll(sel + ' .ind-lbl').forEach(e => {
            if (!e.textContent) return;
            const svg = e.ownerSVGElement, vb = svg.viewBox.baseVal, b = e.getBBox();
            if (b.x < vb.x - 0.5 || b.x + b.width > vb.x + vb.width + 0.5 ||
              b.y < vb.y - 0.5 || b.y + b.height > vb.y + vb.height + 0.5) bad.push(e.textContent);
          });
          return bad;
        }
        return {
          readout: (document.getElementById('roInd') || {}).textContent,
          front: Array.from(document.querySelectorAll('.torso-svg .ind-lbl')).map(e => e.textContent),
          ring: Array.from(document.querySelectorAll('.ring-svg .ind-lbl')).map(e => e.textContent),
          organs: Array.from(document.querySelectorAll('.torso-svg .organ')).length + '/' + Array.from(document.querySelectorAll('.ring-svg .organ')).length,
          clipped: outside('.torso-svg').concat(outside('.ring-svg'))
        };
      });
      const panel = await page.$('.probe-panel');
      await panel.screenshot({ path: path.join(OUT, s.id + '-' + theme + '.png') });
      const core = t => String(t || '').replace('indicator → ', '').replace(/ \(.*\)$/, '');
      const short = t => core(t).replace(/patient's/g, 'pt.');
      const bad = [];
      if (core(said.front[0]) !== core(said.ring[0])) bad.push('the front view and the cross-section disagree');
      if (short(said.front[0]) !== short('indicator → ' + said.readout)) bad.push('the drawings and the readout disagree');
      if (said.clipped.length) bad.push('label runs outside its drawing — "' + said.clipped.join('", "') + '"');
      if (theme === 'light' || bad.length) {
        console.log(s.id.padEnd(26) + theme.padEnd(6) + ' i=[' + (pose || []).join(', ') + ']  organs ' + said.organs +
          '\n    front: "' + said.front.filter(Boolean).join(' ') + '"   cross-section: "' + said.ring.join('|') + '"   readout: "' + said.readout + '"');
      }
      bad.forEach(b => console.log('  FAIL (' + theme + '): ' + b));
      fails += bad.length;
    }
  }
  await browser.close();
  if (errs.length) { console.log('page errors:\n' + errs.join('\n')); fails++; }
  console.log('\nwrote ' + (STATES.length * 2) + ' images to ' + OUT);
  if (fails) { console.log(fails + ' FAILURE(S) — the body drawings do not agree, or a label is clipped'); process.exit(1); }
  console.log('the two body drawings and the readout agree in every state, and every label fits');
})();
