# Passoff — the flank footprint in "On the body": the fix made in the Renal-GU simulator (v0.7.1–v0.7.2), for the FAST simulator

© 2026 POCUS Bedside Simulator contributors. All rights reserved. Written 1 Oct 2026 by the Claude Code session that built Renal-GU v0.7.x.
For: a Claude session working on the **FAST Exam Simulator** (and, afterwards, the gastric app). Yuriy has confirmed the fix "works MUCH better" in Renal-GU.

## 0. What to do, in one paragraph

The **front view** of the torso ("On the body", `js/torsoui.js`, class `TorsoUI`) draws the probe footprint on the **right and left flank windows** at the indicator's *in-page* angle. On a flank that angle is the wrong thing to draw: the footprint is edge-on, so the drawn angle swings wildly (and the wrong way) when the probe is turned, and the grab-knob leaps away from the mouse. Renal-GU fixed it by drawing the flank footprint **unrolled** (up = head; front-to-back is horizontal, front toward the middle of the body). Port the same three-line idea and the tests to FAST. **Do not change the model, `echo.js`, `tte.js`, `windows.js`, scoring or `indicatorSay`** — it is a drawing change only. The suprapubic window must not change at all.

## 1. Who Yuriy is and how to work with him

Yuriy, MD, FASE — intensivist/anaesthesiologist/echocardiographer at Duke, author of the JoVE protocol these apps teach. He is the clinical authority; never teach him ultrasound; **ask him to lock conventions**. He is non-technical: never ask him to run a command; explain at a high-school level, briefly. **FAST's own CLAUDE.md governs the workflow** (in Claude Code: branch → checks → PR → merge to `main`; in Cowork: a versioned zip). Read FAST's `CLAUDE.md`, `STATUS.md`, `HANDOFF.md` first, and bump FAST's version/footer as it requires.

## 2. What Yuriy reported (Renal-GU, mouse/keyboard mode, 1 Oct 2026)

1. "Rotation is insanely painful. Every time I grab the probe to rotate it a few degrees, it rotates 180° or more." — **RUQ and LUQ only; the pelvic window is fine.**
2. "RUQ: sometimes the probe doesn't seem to rotate physically in On the Body, while the words in that view and the image in Around the Body show rotation."
3. "RUQ: I can't make the probe appear to be in a transverse position in On the Body."
4. After a first (half) fix: "RUQ & LUQ rotation is even weirder. (1) RUQ: intuitively screen L should be **posterior** and screen R **anterior**; (2) LUQ: screen L should be **anterior** and screen R **posterior**. Right now the opposite happens. And when you rotate in RUQ & LUQ the **white dot moves in the opposite direction of the orange dot**."
5. After the final fix: "this works MUCH better!"

**His convention (locked by him; do not re-litigate):** in "On the body" the flank footprint is drawn as if the strip of skin were unrolled into the page. **Up = head. Right flank: anterior = screen RIGHT, posterior = screen LEFT. Left flank: anterior = screen LEFT, posterior = screen RIGHT** (i.e. the front is always toward the middle of the body).

## 3. The root cause — measure it yourself first (10 minutes, headless, no browser)

The stored rotation was always right. The **drawing** was wrong. Run this in FAST's folder (adapt the loader path; `tools/load.js` exists in both apps; FAST's window ids are the same `ruq`/`luq`/`pelvis`):

```js
const TEE = require('./tools/load.js')(); const { TTE, Views } = TEE; const DEG = Math.PI / 180;
// the OLD drawing's angle: the indicator's in-page angle seen from the front
for (const rot of [-100, -96, -92, -88, -84, -80]) {                       // the right flank, level probe, near "indicator anterior"
  const p = TTE.pose('ruq', { u: 0, v: -200, rot, fan: 0, rock: 0, press: 0 });
  console.log(rot, Math.atan2(p.i[2], p.i[0]) / DEG, Math.hypot(p.i[0], p.i[2]));
}
// Renal-GU's result: -100:-90/0.17  -96:-90/0.10  -92:-90/0.03  -88:+90/0.03  -84:+90/0.10  -80:+90/0.17
//   i.e. a 4° turn flips the drawn footprint 180°, and the in-page part of the indicator is ~0.03.
```

Why: on a flank the **beam lies in the page** (it points sideways, toward ±x). Turning the probe about its beam therefore tips the indicator toward or away from the viewer, so its in-page projection shrinks to almost nothing near the short-axis views and its angle (`atan2(i·Z, i·X)`) is ill-conditioned: at the right kidney's short axis, 16° of real turn swung the drawn footprint ~120°; at the "flat phone start" a 4° turn flipped it 180°; near the long axis it turned the **opposite** way at about half the rate. The **suprapubic** window is fine because there the beam points *into* the page, so the in-page angle *is* the rotation (drawn angle = 90° + `rot`).

The knob (white dot) was a child of the footprint group, so it rode on that unstable angle and leapt away from the pointer; the orange indicator dot sat on the foot too, but the **drag** used a different rule (pointer angle about the footprint centre → `rot += Δangle`). So the knob/dot and the pointer disagreed.

**The first (wrong) fix, v0.7.1 — do not repeat it.** Renal-GU first made the knob a "dial" on the ring at 90° + rotation and foreshortened the foot. That made the knob follow the pointer but left the orange dot on the old edge-on rule, so the **white knob and the orange dot moved in opposite directions** and anterior/posterior stayed on the wrong sides. Yuriy caught it in one try. The right fix is to change the *projection the whole footprint is drawn in*, so knob, dot and drag all agree.

## 4. The fix (net change to `js/torsoui.js`, Renal-GU v0.7.2 — port to FAST's `TorsoUI.prototype.update`, `drawProbe`, constructor)

FAST's `torsoui.js` is the file Renal-GU's was copied from (FAST v0.8), so these hunks should apply with small edits; **diff FAST's file against Renal-GU's v0.6 `torsoui.js` first** — FAST has had changes since (v0.9–v0.13: the phone-lock `app.pointerLocked`, etc.) that Renal-GU already ported. Keep FAST's.

### 4a. The drawing basis (the heart of it) — in `update(pose)`, replacing the block that computes `ip`, `out`, `ang`, `edgeOn`

```js
var app = this.app, st = app.state, w = app.win, self = this, Wn = TTE.WINDOWS[w];   // (add Wn)
...
var flank = !!(Wn.side && Wn.side !== 'front'), sgn = Wn.side === 'left' ? -1 : 1;
// on a flank the page is the UNROLLED skin: horizontal = front-to-back (front toward the middle of the body), vertical = head
var px = flank ? sgn * pose.i[1] : pose.i[0], pz = pose.i[2], out = flank ? pose.i[0] : pose.i[1];
var ip = Math.hypot(px, pz);
var ang = ip >= 0.3 || this.lastAng == null ? Math.atan2(pz, px) / DEG : this.lastAng;   // only at an extreme beam tilt does the in-page part vanish: hold the last good angle
this.lastAng = ang;
var sx = Math.max(0.3, Math.min(1, ip / 0.7));                       // an extreme beam tilt foreshortens the footprint, as a real rectangle would
this.gFoot.setAttribute('transform', 'rotate(' + (-ang).toFixed(1) + ') scale(' + sx.toFixed(3) + ',1)');
this.indDot.setAttribute('rx', (2.8 / sx).toFixed(2));              // the indicator dot is an <ellipse> now (see 4b) so it stays round under the scale
var edgeOn = !flank && Math.abs(out) > ip;                          // the ⊙/⊗ glyph and its note: suprapubic window ONLY
```

Everything after (`gOut` glyph, `indLbl`, `indNote`, `place`, the aim arrow) stays as it was. The words come from `indicatorSay(pose.i)`, **unchanged** — they are in the body frame and were never wrong; only the drawing was.

Check the sign convention on paper (all verified in Renal-GU): right flank, `sgn = +1`: indicator anterior (`i·Y > 0`) → `px > 0` → screen right. Left flank, `sgn = −1`: anterior → `px < 0` → screen left. `pz = i·Z` → up = head. With fan = rock = 0 the drawn angle is exactly **90° + `rot`** in every window, so the existing mouse-drag rule (`pointer angle about the footprint centre`, `rot += Δ`) turns the footprint one-for-one with no change to `bindPointer`.

### 4b. `drawProbe` — keep the knob on the foot; make the indicator dot an ellipse

```js
this.indDot = el('ellipse', { cx: hl - 6, cy: 0, rx: 2.8, ry: 2.8, class: 'indicator' }, this.gFoot);
this.knob   = el('circle',  { cx: hl + 9, cy: 0, r: 7, class: 'knob' }, this.gFoot);   // ON the foot, in line with the dot: they turn together
```
(CSS for `.indicator` / `.knob` is unchanged. If FAST's CSS targets `circle.indicator`, retarget it to `.indicator`.)

### 4c. The viewBox needs side margin — **this is a bug the first version of this fix had**

Pointing outward, the footprint and its knob reach ~48 mm past the skin edge, so with FAST's 26 mm margin the knob is cut off and cannot be grabbed (right flank pointing posterior, left flank pointing posterior). Renal-GU found it only by *looking at a screenshot*, not from a test. In the `TorsoUI` constructor:
```js
var vb = [X0 - AX - 58, -zTop - 16, 2 * AX + 116, (zTop - zBot) + 32].map(function (n) { return Math.round(n); });
```
(was `X0 - AX - 26` and `2 * AX + 52`). The drawing becomes ~18 % smaller in its column; labels are clamped to `this.vb` automatically. Check FAST's layout and `shot-body`'s clamp test still pass.

### 4d. A one-line note under the drawing (so the convention is discoverable)

`index.html`, directly after `<div id="torsoHost" class="torso-host"></div>`:
```html
<p class="caption" id="unrollNote" hidden></p>
```
and in `update()` (after `indLbl.textContent = ...`):
```js
var un = document.getElementById('unrollNote');
if (un) { un.hidden = !flank; un.textContent = flank ? 'The flank is drawn unrolled: up is the head, and toward the middle of the body is the front — ' + (Wn.side === 'left' ? 'front is on the left of the drawing, back on the right.' : 'front is on the right of the drawing, back on the left.') : ''; }
```

### 4e. Do NOT touch
`indicatorSay`, the cross-section `RingUI`, `bindPointer` (the drag rule is already right once the drawing is), the tilt pad / press gauge, `app.js`, any engine file, any scoring. `tools/shot-body.js` (FAST has it too) compares the label *words* across the three displays; those do not change, so it should stay green — run it.

## 5. The tests — add these; **make them fail on the old code first** (Yuriy's standing rule: a check that has never failed is decoration)

Renal-GU put them in `tools/test-modes.js` (a Playwright test over the built page, served over http). FAST has `tools/test-phone.js` / `tools/shot-body.js` doing the same kind of thing: add the block below to whichever fits (a new `tools/test-flank-drawing.js` is fine; add it to `tools/check.js`). Adapt `window.__N` (the renamed namespace discovery), `window.RenalApp` → `window.FastApp`, and the helper names. It asserts:

* a 10° mouse drag at six states keeps the knob under the pointer (< 8 px), turns the probe one-for-one (< 1.5° error) and the footprint never jumps (< 25°);
* **the convention**: level probe at `rot` 0 / −90 / +90 / 180 on both flanks — the orange dot's screen angle is 90° (head) / 0° (right flank: anterior, **screen right**) / 180° (posterior, **screen left**) … and the mirror on the left flank; the white knob is within 6° of the dot; the label agrees;
* a 12° pointer turn moves the orange dot and the white knob **the same way** (this is the check that catches Yuriy's "opposite directions");
* the knob lies **inside the drawing** at 16 flank rotations (this is the check for 4c);
* the unrolled note shows on the flanks (right/left wording) and is hidden on the suprapubic window.

Renal-GU's code, verbatim (adapt names):

```js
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
```

**Proof the checks bite (Renal-GU, run against the old code):** knob 44–75 px from the pointer and footprint jumping 65°; on the right flank the orange dot did not move (0°) while the knob moved −12°; on the left flank the dot moved +6° while the knob moved −12°; anterior/posterior on the wrong sides. All pass on the fix. The suprapubic cases pass on both (as Yuriy saw).

## 6. Look at it — do not report it fixed from the tests alone

Render the six flank states (right and left flank × head / anterior / posterior) and look. A short script (Playwright, `deviceScaleFactor: 2`, clip to `.torso-host`) set each state through the app's own path (`App.setWindow(win); App.set({u:0, v:<window mid>, rot, fan:0, rock:0}, true)`), wait 500 ms, screenshot. You should see: head = bar standing up, orange dot at the top, knob above it; right flank anterior = bar lying horizontal pointing **right**; posterior = pointing **left** (knob inside the drawing); left flank mirrored. A contact sheet of the six is the thing to show Yuriy.

## 7. Traps (all met in Renal-GU)

1. **Reading the label right after `app.set()`** returns the previous state's text (render happens on the next frame). Wait two `requestAnimationFrame`s / ~450 ms.
2. **Do not "fix" the stored `rot`.** It was always correct. If you find yourself editing `tte.js`/`windows.js`/`clampState`, stop.
3. **Do not drive the knob and the dot from different rules** (the v0.7.1 mistake). One angle, `ang`, positions the whole foot group; the knob is inside it.
4. **Hold the last good angle when the in-page part is tiny** (`ip < 0.3`, only at an extreme beam tilt, ±60° fan/rock) — otherwise `atan2` of noise flips the foot.
5. **`lastAng == null` on the first frame** must still draw (the `|| this.lastAng == null` in the ternary).
6. **The phone link**: FAST v0.11 locks mouse drags while the phone is linked (`app.pointerLocked()`). Keep that gate in `bindPointer`; the new tests must run with the phone unlinked.
7. **The password gate (FAST v0.12+)**: FAST's built pages may be behind the gate — its test runner has a helper (`tools/gate.js`) to go through it. Use it in the new test.
8. **FAST build**: rebuild `dist/` last (`tools/build.js`), re-run the checks on the built page, bump the footer version and "Last updated". Never rename object properties/keys (the build's rename pass leaves properties alone).
9. **Gastric app**: same code lineage; apply the same change afterwards if its front view has flank windows (it may have different windows — check `TTE.WINDOWS`).

## 8. Numbers to quote back to Yuriy when you report

* In-page part of the indicator on a flank, unrolled basis, over rot ±180°, fan ±40°, rock ±40°: **≥ 0.77 on the right flank; ≥ 0.30 only at the extreme tilts on the left** (so the "hold the last angle" branch is nearly never taken).
* At the calibrated flank views the drawn angle equals 90° + `rot` to within ~7° (right kidney long axis: 103 vs 103; right short axis: −5 vs 0; left long: 78 vs 71; left short: −176 vs 179).
* The pelvic window is unchanged.

## 9. Questions to put to Yuriy only if they come up
* Whether FAST's other drawings (the cross-section ring) need the same treatment — he did not ask for it in Renal-GU, and the ring looked fine to him.
* Whether he wants the "unrolled" note wording changed.

— End of passoff. The Renal-GU commits are `6e950b4` (v0.7.1, the half-fix; superseded) and `751c39d` (v0.7.2, the fix) in `thefyuriy/renal-GU-simulator`; `STATUS.md` there has the same story in its first two sections.
