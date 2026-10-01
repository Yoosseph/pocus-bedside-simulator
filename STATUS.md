# Status — 1 Oct 2026 (v0.7.2: the flank footprint drawn unrolled — Yuriy's convention)

**Yuriy, on v0.7.1:** "RUQ & LUQ rotation is even weirder. In On the Body: (1) RUQ: screen L should be posterior and screen R anterior; (2) LUQ: screen L should be anterior and screen R posterior. Right now the opposite happens. And when you rotate in RUQ & LUQ the white dot moves in the opposite direction of the orange dot." He was right, and v0.7.1 had only half-fixed it: it made the knob follow the pointer but kept the footprint's *edge-on* drawing, so the orange indicator dot and the white knob were driven by two different rules and turned opposite ways (measured on v0.7.1: a 12° turn moved the knob −12° and the orange dot 0° on the right flank, +6° on the left).
**The fix (`torsoui.js`, front view):** the flank footprint is drawn *unrolled*: up = head; the horizontal is front-to-back, front toward the middle of the body — **right flank: anterior = screen RIGHT, posterior = screen LEFT; left flank: anterior = screen LEFT, posterior = screen RIGHT** (his rule). The beam is then the only direction into the page, the indicator is always in it (in-page part ≥ 0.77 at every ordinary state; measured over rot ±180°, fan ±40°, rock ±40°), and a turn about the beam is a true in-plane turn: drawn angle = 90° + rotation to within ~7° at the six calibrated flank states (exactly in the level probe). The knob is back on the foot, in line with the orange dot, so they always turn together, and a mouse drag turns the probe one-for-one. The v0.7.1 dial and foreshortening are gone except for an extreme beam tilt. The ⊙/⊗ glyph and "(toward you, out of this page)" note remain only for the suprapubic window. A one-line note under the drawing says it is unrolled and which side is the front. The viewBox gained 32 mm of side margin so a footprint pointing outward (and its knob) is never cut off — **it was cut off in the first version of this fix; found by looking**. The suprapubic window is unchanged.
**Checks:** `test-modes.js` now asserts the convention itself (level probe at rot 0 / −90 / +90 / 180 on both flanks: where the orange dot and the white knob sit, and that the label agrees), that a 12° mouse turn moves the dot and the knob the same way, that the knob stays inside the drawing at 16 flank rotations, and the unrolled note. **Run against v0.7.1 they fail exactly as Yuriy described** (dot 0° vs knob −12°; anterior on the wrong side). Looked at all six flank positions (head / anterior / posterior × both flanks).
**FAST (and gastric):** the same drawing code; very likely the same fault there; not touched.

---

# Status — 1 Oct 2026 (v0.7.1: rotating by mouse on the flanks; Measure on your own case)

**Yuriy's reports (1 Oct), one cause.** (1) "Rotation is insanely painful: when I grab the probe to rotate a few degrees it rotates 180° or more — in the right and left flank windows, not the pelvic one." (2) "RUQ: sometimes the probe doesn't seem to rotate physically in On the Body while the words and the Around the Body image show rotation." (3) "RUQ: I can't make the probe appear to be in a transverse position in On the Body."
*Measured first* (`/tmp` scripts, then `tools/test-modes.js`): the stored rotation was always right — the drag moved it one-for-one with the pointer. The DRAWING was wrong. The front view draws the footprint at the indicator's *in-page* angle; on a flank the beam lies in the page and the indicator tips toward or away from the viewer when the probe turns, so near the short-axis views its in-page part is tiny and its angle is ill-conditioned: at the right kidney's short axis 16° of real turn swung the drawn footprint ~120°; at the flat phone start 4° flipped it 180°; near the long axis it turned the *opposite* way at half the rate. The knob was a child of the footprint, so it leapt away from the pointer (44–75 px in the old code), and a footprint that seemed not to turn at one moment and flipped at the next. The pelvis is unaffected because there the beam points into the page, so the in-page angle is the rotation.
*The fix (`torsoui.js`, front view only):* (a) the knob is now a dial on the ring at 90° + rotation — it stays under the pointer and a drag turns it one-for-one in every window; (b) the footprint is foreshortened by the in-page part of the indicator (the real projection of a rectangle whose long side lies along the indicator): full length when the indicator lies along the body, a short block with the ⊙ / ⊗ at the transverse position (indicator anterior or posterior), full length again at 180° — so a turn is visible on the body view, and the transverse position is the short block with the ⊙; (c) below 0.45 in-page the footprint holds its last reliable angle instead of spinning. Looked at (rot 0, −40, −90, −140 on the right flank, pelvis 0 and 60). Six new checks in `test-modes.js` (a 10° drag at the long axis, the short axes, the flat phone start, left flank home, suprapubic home: knob within 8 px of the pointer, rotation error < 1.5°, footprint never jumps more than 25°; the footprint's length at 0°, −90°, 180°) — **run against the old code they fail** (knob 44–75 px off, footprint jumping 65°); the pelvis passes on both, as Yuriy saw.
**FAST (and the gastric app) very likely have the same fault** — this drawing code came from FAST v0.8. Not touched here.
**Measure on your own case** (Yuriy, 1 Oct): "Measure my Explore case" beside "New random case" measures the case built in Explore, with its summary on the screen; "New random case" hides it again; Explore still gets the learner's case back. Four checks.

---

# Status — 1 Oct 2026 (v0.7: Acquire and Measure)

Yuriy asked for Acquire and Measure together. Both are built, tested and merged; Read and the algorithm are next (v0.8).

**Acquire** (tab at the top). The six views to find, one at a time, on the view's own normal case (`ref`), starting from the window's home position; the nearest-view name on the screen is hidden (it would give the answer away). **Check** (or Enter) runs `Views.score` unchanged — the learner's physical plane against the calibrated one, shadow never counting — and `coach.js` words the result so the four faults stay apart: *wrong plane* (names the other view it is, e.g. "this is the short axis"), *mirror image*, *right plane, blocked window* (re-position, not re-aim), *footprint on a rib or gas*. **Hint** gives the protocol's description, a second press adds the move from the probe's position to the calibrated state; any hint caps the score at ★★ (SPEC decision 15) and says so. **Show me** animates to the view and is not scored. **Next** goes to the next view not yet passed. Tries, best stars and passes are kept per learner (`profile.acquire`), shown in the sign-in progress table.

**Measure** (tab at the top). The case is hidden (random: kidney lengths 82–128 mm, one case in three with a left–right difference over 15 mm, bladder 80–520 mL in any of the four shapes, a Foley one time in four). Calipers are placed by two clicks on the frozen picture and read in the picture's own millimetres (`app.frozen`: pose and depth — never the resolution); either end can be dragged; the picture the caliper was placed on is checked and a warning shown if it is not the standard view. *Kidney length:* truth = the designed length, pass ±10 %; the feedback says when a pole is lost in rib shadow (the same chord with the shadow lifted is compared) or the plane is not the long axis; both kidneys measured → the right-vs-left comparison, flagged over 15 mm, with the case's true difference. *Bladder volume:* width and depth on the transverse view, length on the sagittal view, then one of the paper's four shape buttons; estimate = D1×D2×D3×factor; truth = the counted volume, pass ±20 %; the feedback separates a wrong shape (and gives the volume the right factor would have given) from wrong diameters, names a Foley's 10 mL, and gives the reference points (capacity 400–600 mL, urge ~150, fullness ~300). Results are kept in `profile.measure.kidney` and `.bladder`.

**A finding about fairness, measured (`tools/test-coach.js`).** On the calibrated sagittal view the bladder's head-to-foot length reads 10–30 % short, more for a small bladder, because part of it lies behind the pubic bone (a 100 mL bladder: 41 of 53 mm). Pressing the probe in and rocking the beam down recovers 90–100 % (49 of 53 mm). So a careful learner can pass at every volume, but must use that technique; the Measure panel says so and the feedback tells a short length to press and rock. Without it the ±20 % tolerance would fail every small bladder.

**Also in v0.7**
- Nitin Mehdiratta, MD added to the footer credit (now: Ben Smith, MD; Ryan Martin; Yoseph Naoom; and Nitin Mehdiratta, MD).
- Nitin's feedback: the guided move is now "Bladder: sweep down through the bladder" (it promised a balloon most cases do not have). With no Foley it used to stop where it started; it now sweeps on to the lowest plane that is still a bladder view and says there is no balloon to find.
- Files: `js/coach.js` (pure, headless-testable; in `tools/load.js` DEFAULT), `js/modes.js` (the two panels, the calipers), hooks in `app.js` (`app.hooks`, `app.overlay`, `frozen.id`), the mode tabs and the two panels in `index.html`, the styles at the end of `styles.css`. 22 scripts now.
- Tests: `tools/test-coach.js` (73 checks, source and bundle, steps 6b/6c) and `tools/test-modes.js` (54 checks in Chromium on the built page, step 10: the tabs, a three-star Check, hint cap, wrong plane, Show me not scored, Enter, real mouse clicks placing calipers on the model's own poles and bladder edges, a 35 % overshoot failing, the drag, the left–right box, the bladder estimate, the profile, no horizontal scroll at 390 px, no console errors). Screenshots in `.checks/modes` — looked at: Acquire and Measure at 1400 px, Measure at 390 px dark.
- Not changed: engine files, `views.js`, `renal.js`, canonical states; verify.js output is identical.

**Limits, stated.** On a phone the Measure and Acquire panels sit below the probe panel, so a learner scrolls between the picture and the panel (as Explore's controls already do). The caliper has no zoom. Read is not built. The Measure random case uses the model's own lengths 82–128 mm only (the range verified).

**Ask Yuriy:** (1) the pass tolerances ±10 % and ±20 % are the SPEC's ⟨tune⟩ numbers — keep? (2) should a learner also be able to practise Measure on the case built in Explore (the truth then being on screen)? (3) Read and the algorithm next, as v0.8?

---

# Status — 1 Oct 2026 (v0.6)

v0.6: FAST v0.9–v0.11 ported (v0.12's physical paint, phased probe and password gate were NOT taken; they change the image and were not asked for).
- **Flex tilt row** (FAST v0.9): `.probe-row` is flex, so the hidden Press gauge no longer leaves an empty track on the flank windows. Looked at on the right flank at 1400 px: no gap.
- **Mouse steps back while the phone is linked** (FAST v0.11): `app.pointerLocked`, `phone-drives` class, two amber notices; dragging the footprint, ring, tilt pad and press gauge is ignored, window clicks still work, keyboard untouched. Seven browser checks added to `tools/test-phone.js` (all pass, same as FAST's).
- **Credit line** in the `index.html` footer (not `probe.html`, as in FAST): "Created by Yuriy Bronshteyn, MD, FASE, with co-creators Ben Smith, MD; Ryan Martin; Yoseph Naoom; and Nitin Mehdiratta, MD."
- Footer v0.6 · October 2026. No simulator numbers moved; engine untouched.
- Checks: `check.js --fast-app` against FAST's current main (v0.13 tree): all ten steps pass, including regress (FAST's default paint is unchanged, so FAST images still match). Note the baseline in the old handoff (2.49 %) was against FAST v0.8.

---

# Status — 29 Sep 2026 (v0.5)

v0.5 (Sep 2026): proprietary licence (LICENSE.txt), © headers, new footer; no change to the simulator. Everything below (v0.4, 23 Sep 2026) still describes the simulator.

# v0.4 — 23 Sep 2026 (aorta beside the spine, phone probe, tilt under the image)

Yuriy's three requests on v0.3, all done:

1. **The aorta no longer shows beyond the spine from the right flank** (his rule: from the RUQ
   window the abdominal aorta is always just anterior to the spine or partly hidden by it).
   *Why it happened:* the model's abdominal aorta sat in the midline, wholly in front of a
   flat-fronted, square-cornered lumbar body. A plane from the right flank could cut its back
   half ~1 cm in front of the bone with no vertebra in the picture, or pass the square corner and
   show the aorta 2–4 cm deeper than the vertebra's echo. `tools/aorta.js` (new) counted it:
   near the kidney views, 2102 states showed ≥ 1 cm² of aorta with no spine at all.
   *The fix (engine, stamp 2026-09-23.2):* (a) `anatomy.js` — below the crura the aorta lies
   20 mm LEFT of the midline on the left anterolateral face of the lumbar body, its centre at
   the level of the body's anterior apex; (b) `body.js` — lumbar bodies rounded in front (an
   elliptical anterior half); (c) an opt-in **slice thickness for the vertebral bodies**
   (`Echo.setOptions({spineSlab})`, 0 by default so other apps are unchanged; 6 mm here): a real
   probe's slice is several millimetres thick, so a vertebral cortex within 6 mm of the plane
   shows, with its shadow. Over the right-flank grid (6825 states) the frames showing ≥ 1 cm² of
   aorta fell from 2194 to 654, and those with no spine anywhere in the frame from 582 to 118
   (the rest are thin slivers at the far edge). Looked at: `renal-v0.4-aorta-before-after.png`
   — short axis: the aorta now emerges from behind the vertebra; transverse: hidden behind it;
   near the long axis: a sliver at the far edge instead of a long tube floating below the psoas.
   *Views:* all six still pass; verify changed only in shadow % on three views by ±1 and the
   left "dilated vessels" extra (1.80 → 1.56 cm² in plane); robustness unchanged, so the
   canonical states were NOT recalibrated. `regress.js` vs FAST v0.8: FAST's LUQ view would now
   show 0.85 cm² of aorta (2.49 % of its pixels) — FAST should take this change in its own
   session, with its own look.
2. **The phone probe**, ported from FAST v0.8 unchanged: `motion.js`, `link.js` (topic prefix
   `renal1/`), `qr.js`, `probepage.js`, `probe.html`, the pairing modal, `app.phoneRebase` with
   FAST's (and the lung app's) flat start — transverse cut, indicator to the patient's front on
   the right flank, back on the left, patient's left over the pubis; one +90° turn to the long
   axis in every window. `build.js` now publishes a second page (`dist/probe.html` +
   `dist/js/probelink.js`) from the same rename pass. One test adapted: FAST checks the flat
   start's ROTATION is ≥ 25° from every view; renal's right-kidney short axis IS a transverse
   cut with the indicator anterior (rot −90°), so the check is now the one the rule means — at
   each window's home and at every view's footprint the flat phone is named by no standard view
   (true in all 9 cases).
3. **Tilt pad, press gauge and readouts moved under the image** (bottom of the middle panel;
   readouts in two columns there). On a phone they follow the image.

Checks: `node tools/check.js` — all ten steps pass: build; verify source ("all views pass (2
warnings)") and bundle equal line for line; regress vs FAST v0.8 (healthy, 2.49 % worst, the
LUQ aorta); test-motion; test-link (offline broker, failover); test-qr (real decoder);
compare.js 318/318 identical source vs dist; test-phone on the built pages over http (pairing,
relay→direct, flat start per window, the sign set, pad slide, press, Zero, freeze drops frames,
Detail, save, depth 8–24, no overflow at 390 px, no errors); shot-body 23 states × 2 themes,
agreeing, nothing clipped — the flat starts read "anterior (toward you, out of this page)" on
the right flank, "posterior + patient's right (away from you, into this page)" on the left,
"patient's left" suprapubic, and "head" after the quarter turn, exactly as the handoff
predicted. Looked at 1400 px light and 390 px dark.

---

# Previous status — 23 Sep 2026 (v0.3, the interface: Explore)

## What this version is

**The first renal interface, ported from the FAST Exam Simulator v0.8.** This session started from
**v0.2** (engine + preview page, 13 Sep) — so it was the full Phase-B port, not a move of existing
controls; Yuriy was told before work began. The preview page is gone. `index.html` is now FAST's
three-column Explore page:

- **Left — the probe.** Window buttons, then the two body drawings in FAST's order: **"On the
  body"** (front view: windows, height, rotation, ribs, costal margin, iliac crests, pubis) and
  **"Around the body"** (the cross-section at the probe's own height, anterior up, the patient's
  left on the viewer's right, where `u` lives on the flanks). Then the tilt pad, the press gauge
  (suprapubic only) and the readouts.
- **Middle — the image** and FAST's bezel: depth 8–24 cm, labels, Detail (the high-detail pass),
  Abdominal/Cardiac, Freeze, Save image.
- **Right — the case, grouped.** The nearest-standard-view card; an "In this image" line measured
  on the settled raster (kidney area and collecting system on a flank; bladder area and, when the
  case has a Foley, whether the balloon is in this plane; the shadow fraction); then **This
  kidney** (hydronephrosis, length, cortex, echogenicity, extra finding), **Bladder** (volume,
  shape, Foley, contents, wall), **Patient** (sex) with a one-sentence case summary and a "Normal
  case" link; "Go to a view"; three guided moves (the six views in order, right kidney long → short
  axis, sweep down through the bladder); per-view feedback.

The body drawings are drawn **from this app's model**: the kidneys' front outline is the exact
silhouette of renal.js's own kidney ellipsoid (centre, eL/eM/eA, semi-axes — the surface
`kidneyHit()` tests), their cross-section is found by bisecting on **`Renal.classify`** itself;
the bladder's outlines (front: cut through its own centre; cross-section) likewise come from
`Renal.classify`, so all four of the paper's shapes draw correctly; the Foley balloon is drawn when
the case has one; the liver and spleen are faint context. Both drawings are cached against the
**whole case** (`JSON.stringify(Renal.getCase())`), so every adjuster redraws them.

**The indicator in words on every view.** One function, `TorsoUI.indicatorSay` (ported unchanged),
words the indicator for the front view, the cross-section and the Indicator readout. On the front
view it sits under the footprint, never rotates, and adds "(toward you, out of this page)" /
"(away from you, into this page)" when the indicator leaves the page. Labels are clamped by their
measured width. What it reads (rendered, not assumed): every window's home — "head"; the quarter
turn — "posterior" (right flank), "anterior + patient's left" (left flank), "patient's right"
(suprapubic); the calibrated views — rk-long and lk-long "head", rk-short and lk-short "anterior
(toward you, out of this page)", bl-trans "patient's right", bl-sag "head + posterior".

**This app has no flat-phone start** (no phone probe yet — Yuriy, 23 Sep 2026), so FAST's flank
wordings "anterior" / "posterior + patient's right" at the start do not apply: the start here is
each window's home, indicator to the head.

## Checks (all run this session; `node tools/check.js` runs them in order)

- `node tools/verify.js`: **identical to the v0.2 baseline line for line except the engine-stamp
  line** (2026-09-12.3 → 2026-09-23.1, bumped on purpose; see echo.js below), still ending **"all
  views pass (2 warnings)"** (the 80 mm kidney's pole in a rib band). Timing lines excluded.
- `RENAL_BUNDLE=dist/js/sim.js node tools/verify.js`: equal to the source run line for line.
- Pixel proof beyond verify: raster codes and the synchronous shaded image hashed for all six views
  × six cases (normal, severe right, small/thin/bright/cyst left, moderate + mass right, small
  bladder + balloon, distended prism + clot + thick wall, male) × two resolutions — **byte-identical
  before and after** (hash f32ada46cca6a557). Not one ultrasound pixel moved.
- `node tools/regress.js ../fast-simulator-v0.8`: poses identical, FAST healthy, worst difference
  **0.75 %** — the same as before this session (FAST v0.7 moved its sacrum; renal's body.js has not
  taken that). The one line that changed is FAST's LUQ diaphragm *area* summary, which now agrees
  (echo.js is now FAST's), codes unchanged.
- `node tools/compare.js`: source vs `dist/` in Chromium, 38 states (every view; every case button
  clicked; left-side kidney buttons; cardiac convention; labels off; depth 24 cm) plus six
  interactions (HD 2×/4×, freeze, the whole-exam and balloon guided moves, help, keyboard) and
  full-page screenshots at 1400 px light and 390 px dark: **318 of 318 comparisons identical**, no
  console errors, no horizontal scroll at 390 px.
- `node tools/shot-body.js` (new, ported from FAST): 15 states × light/dark — each window's home,
  the quarter turn, a mid-slide on each flank, the six calibrated views, a pathology case (severe
  right with a mass, small/thin/bright left, small prism bladder with a balloon, male) — asserts the
  two drawings agree, both agree with the readout, and no label's box escapes its drawing. Writes
  the panel screenshots to `.checks/body` (gitignored); **looked at**. **Made to fail on purpose:**
  flipping the front view's through-the-page sense → 24 failed assertions (6 of 15 states
  disagree, in each theme); removing the clamp → 16 (8 of 15 states clip a label, in each theme).
- Build: 17 scripts bundled; 542 of 1822 identifiers renamed; 280 KB source → 194 KB bundle;
  localStorage keys `renalsim.theme/.detail/.convention/.profiles.v1/.current.v1`.

## What changed in the files

- **Interface (new/adapted):** `js/app.js` (FAST v0.8's, adapted: renal case controls, kidney side,
  image line, three guided moves; no phone link, no Trendelenburg, no free-fluid line),
  `js/torsoui.js` (FAST v0.8's with this app's organ list and case signature), `js/profile.js` and
  `js/feedback.js` (keys → `renalsim.*`, app name), `index.html`, `styles.css` (FAST v0.8's plus a
  short renal block at the end).
- **Removed:** `js/preview.js` (superseded), `js/scene3d.js` (the gastric app's 3D inset — meshes the
  stomach, pancreas, colon; dead here). The gastric app's other four interface copies were
  replaced by the working files above.
- **`js/echo.js`** — FAST v0.8's (the row-band split `rasterBegin/rasterRows/shadeRows` +
  `rasterRefineRows` the high-detail pass needs), **with this app's v0.2 shadow and uterus tones
  kept**: FAST v0.7 greyed its shadows (0.02 → 0.085) and darkened the uterus (0.36 → 0.30); taking
  those would have moved renal pixels. Engine stamp 2026-09-23.1.
- **`js/windows.js`** — `depthRange` 8–24 cm on every window (display only; nothing but the
  interface reads it). Homes and everything else unchanged; canonical states not regenerated
  (nothing they depend on changed — verify proves it).
- **Tools:** `load.js` bundle mode no longer needs a DOM stub (the interface files return early in
  Node, as in FAST); `compare.js` rewritten for the new page from FAST's; `shot-body.js` and
  `check.js` new; `.gitignore` new (`.checks/`).

## Findings for Yuriy (v0.3)

1. **The renal engine is one step behind FAST v0.8's**: FAST v0.7 moved the sacrum (0.75 % of its
   pelvic sagittal pixels) and greyed acoustic shadows so they can be told from fluid. Kept out of
   this interface-only release on Yuriy's decision (23 Sep); a model session should take both and
   re-verify renal's bladder views.
2. **Bladder sagittal reads "indicator → head + posterior"**: at the calibrated state the beam aims
   caudally behind the pubis, so the indicator also tilts back (i = [0, −0.48, 0.88]; the second
   axis is named when it passes 0.45). True to the model; if he wants "head" alone there, the
   threshold is a one-number choice for all apps.
3. **The balloon sweep** (the same `Views.sweepFor` the v0.2 "Find the bladder" button used) stops
   at the first plane that catches the balloon on a small bladder — 0.5 cm², its bright rim more
   than its fluid centre. A Read-time ⟨tune⟩ (ask for more balloon area) if he wants the full ring.
4. The kidney buttons are **per side** now (the preview reset the other kidney to normal on every
   render); a bilateral case is possible.


---

# Previous status — 13 Sep 2026 (v0.2)


## New in v0.2 — the published build

The live site no longer serves the repository. `netlify.toml` publishes `dist/`, a generated folder
written by `tools/build.js` and committed already built, holding four files: `index.html` with one
script tag, one mangled comment-free `js/sim.js`, `styles.css` and `LICENSE.txt`. The specs, the
decision log, the handoff, `CLAUDE.md`, the whole of `tools/`, the four contact sheets and the
gastric app's five interface files (89 KB this page never loads) are no longer reachable from the
public URL. Nothing runs at deploy time.

The app itself did not change. `verify.js` against the published bundle matched the master run
**81 of 81 lines**, both exit 0; `tools/compare.js` drove both copies through 64 states in a
browser and found **130 of 130 comparisons identical**, both full-page screenshots byte for byte,
no console errors. 415 of 1384 identifiers renamed, 969 kept; 193 KB of source → a 135 KB bundle.
The one deliberate data change is the engine stamp's `since` string, which named the sibling
simulators and which nothing reads. What this does and does not protect: `PUBLISHING.md`.

**Rebuilding `dist/` is the last step before zipping any delivery.** `verify.js` prints
`STALE PUBLISH` when it is older than any source.

## What this version is

The first version of the Renal-GU POCUS Simulator: the **engine** (Phase A of the handout) on top of the FAST package — the kidney interior (twelve medullary pyramids, the collecting system that dilates with the hydronephrosis grade, the hilum with its vein, cysts, a mass, a stone, an extra-renal pelvis), the kidney case (length, cortex, echogenicity), the bladder in the paper's four shapes with counted volumes, a Foley balloon with its shaft and a lumen echodensity — with the six Acquire targets calibrated (right and left kidney in long and short axis, bladder transverse and sagittal) and a **browser preview** (`index.html`) that shows any of the six planes on any case with a small sweep and the readouts the feedback will use. The probe controls, the torso drawings, Acquire in the interface, Measure and Read are later versions: **the FAST interface (Phase B) is built first, in its own session, and this app's interface adapts it** (SPEC §1 decision 13).

Deliverable: `renal-simulator-v0.2.zip`, footer "version 0.2 (engine preview)". Tested headless in Chromium from `file://` at 1400 px light and 390 px dark: no console errors, no horizontal scroll, first render 350–620 ms.

`node tools/verify.js` ends with **"all views pass (2 warnings)"**:

- all six views healthy; robustness under ±2 mm / ±4° tremor: rk-long 24/30, rk-short 27/30, lk-long 26/30, lk-short 27/30, bladder transverse 30/30, sagittal 30/30; each named by the nearest-view readout at its own state;
- kidney length: the rendered long axis measures 108–129 mm for designs of 110 / 130 and 79 mm for 80, within 2 %; the two warnings: at 80 mm a pole of the small kidney lies in a rib shadow band at the canonical state, so the longest visible chord is 69 mm (the learner must slide);
- bladder volume: every preset counted within 5 % of its mL in every shape (worst 2.8 % at the 18 mL bladder); counted mL / (D1·D2·D3) = 0.807 (paper 0.81), 0.877 (0.89), 0.720 (0.72), 0.694 (0.69); the balloon holds 10.0 mL and a 50 mL bladder keeps 40 mL of urine around it;
- grades, both sides, at the canonical long-axis plane: none → no collecting-system pixels, the sinus 100 % bright; mild → black branches (1.7–3.4 cm²), papillae preserved, 67–78 % of the sinus still bright, cortex 8.5 mm; moderate → all five papillae in plane cupped, 15–23 % sinus fat left, cortex intact; severe → one cavity (22–26 cm²), the sinus gone (0–3 %), cortex thinned to 4.3 mm at the calyces (cap 4); the image rule (`Renal.gradeOnRaster`) returns the case's grade in all eight cases and 'none' for all eight extras, each of which shows 0.5–4 cm² in its plane;
- the four bladder states: small and distended, with and without the balloon, adequate in both views — the balloon at the floor of a small bladder is found by the transverse sweep (fan 8°, slide 20 mm, press 30 mm), at the canonical sagittal state directly; the empty bladder wraps the balloon; the echodensity shows (2 cm²); the shaft runs from the balloon through the neck (it lies in the pubic shadow at the canonical sagittal state, as in life);
- both sexes pass the bladder views; an empty bladder fails; a footprint on a rib fails the long axis; an 80 mm kidney leaves no hole in the FAST kidney's space;
- raster 59 ms/frame interactive, 250 ms settled.

`node tools/regress.js ../fast-simulator-v0.1`: the FAST app's six poses are identical and its images differ by 0.00 % of pixels — no engine file was changed (stamp 2026-09-12.3). The gastric package was not available this session (open thread).

## What was built

- `js/renal.js` (new): the kidney interior, the bladder shape family, the case (`Renal.setCase`, `kidneyPreset`), the classifier wrapper registered with `Body.setAbdomen` (kidneys and bladder first, then `Abdomen.classify`), landmarks, the grading rule on a raster, the sinus-fat measure, the traces. Materials 40–43 registered in `Echo.BASE/TEX`; labels pushed to `Echo.LABELLED`. `abdomen.js` is byte-identical to FAST's; its ellipsoid stand-in for the bladder (`K.BLADDER.renal`) is set from the true shape's semi-axes (note the FAST ellipsoid helper's radii run along x, −z, y).
- `js/views.js`: six targets with `unshadowed` terms, alternatives per sex, `sweepFor`, `kidneyLength`. `js/windows.js`: unchanged from FAST. `js/canonical.js` (generated), `js/bladder.js` (generated: scale ↔ mL per shape at 1 mm voxels). `js/fluid.js` is FAST's table, used only if free fluid is set (its pelvic key falls back to the estimate for this app's bladder).
- `js/preview.js` + `index.html`: the preview page. `js/app.js`, `torsoui.js`, `scene3d.js`, `profile.js`, `feedback.js`, `gastric.js` are the FAST package's copies (the first five unadapted and not loaded).
- Tools: `trace.js` (kidney at each grade, bladder per preset, the FAST lines), `case.js` (bladder tables; `fit=1` fits the squareness to the paper's factors), `calibrate.js` (+ the unshadowed-organ term; a longer shortlist ranked by the full objective before descent), `verify.js`, `regress.js` (finds the other app's files), `tte-sheet.js` (`--canon`, `--grades [side=left]`, `--bladder`, explicit states) + `sheet.py` (tile size argument), `load.js`.
- Contact sheets in the package: `reference-views-v0.1.png` (the six views, normal case), `grades-right-v0.1.png` and `grades-left-v0.1.png` (long and short axis at the four grades, then the eight extras and the chronic kidney), `bladder-states-v0.1.png` (the four algorithm states in both views, then the FAST fillings, the empty bladder with a balloon, the other three shapes, the echodensity, the thick wall, the male pelvis).

## Findings for Yuriy

1. **Rib shadow on the long-axis views** — the one open structural question. Three to four of the FAST model's ribs cross each kidney at the flank with 20 mm between them; a 64 mm curvilinear footprint always spans two, so the long-axis frames are 47 % (right) and 59 % (left) shadow with two bands across the kidney, and a pole of a short kidney can fall in a band. Measured, none decisive: 8 mm ribs 54 %; twice the obliquity 52–56 %; both 45–48 %; the phased-array sector 38–60 %. The cause is the rib–kidney relationship at the back (rib pitch, obliquity, how low the ribs run relative to the kidney), which lives in the engine's `body.js` and the FAST spec — a change there needs both apps re-verified.
2. **The FAST kidney's turn about its long axis** faces the kidney's front anteromedially (its width axis points posteromedially), invisible in the FAST views but wrong for the hilum. This app turns the kidney so the hilum faces anteromedially (SPEC §2) and gets the coronal plane from the posterolateral flank as the paper describes. If he agrees, the FAST kidney frame could adopt the same hint — a FAST ⟨tune⟩ with no effect on FAST's images beyond the sinus's turn.
3. **The kidney's anteroposterior thickness (30 mm in FAST)** leaves 8–10 mm of parenchyma front and back once a 10 mm sinus slit is inside; the anterolateral and posterolateral pyramids are 8 mm high and the anterior lip at the hilum has 5–6 mm of cortex. A 34–36 mm kidney would look more like the paper's pictures — a FAST ⟨tune⟩.
4. The grade sizes render as proposed; the moderate grade replaces most of the sinus (15–23 % bright left) because the pelvis alone is as wide as the sinus at 16 mm — if he wants a broader bright rim at moderate, the pelvis or infundibulum radii come down.
5. The bladder's proportions (55 : 30 : 45) make the distended bladder 111 × 61 × 91 mm; its back wall lies 100 mm deep and the uterus behind it at 116–127 mm, so the pelvic views score at 14 cm depth.

## Known gaps, in order

1. **Yuriy has not yet looked at the four contact sheets.** Every ⟨tune⟩ number in SPEC.md is a placeholder until he has: the grade sizes, the sinus proportions and the pyramids, the kidney turn, the extras' sizes and places, the bladder proportions and presets, the balloon's place, the rule thresholds.
2. The rib shadow question (finding 1).
3. The extras (cyst, mass, extra-renal pelvis) are placed where the canonical long-axis planes cut the kidney, per side, so that v0.1 can show them; Read (v0.3) may prefer to pick its own plane per finding.
4. The short-axis views show the kidney small (8–11 cm²) in a 16 cm picture from an anterior-flank probe; Explore's depth control will bring it up. The left short axis leaves the spleen above the picture (a bonus there).
5. The pelvic bowel loop of FAST's non-full-bladder cases appears in front of the small and empty bladders (FAST's rule keyed on its own presets); harmless, ⟨tune⟩.
6. Interface: v0.3 after FAST Phase B — see HANDOFF.md. Read and the algorithm: v0.4.
7. Later: decubitus positions (v1.1), Doppler-free vascular confirmation lesson (v1.1), WebAssembly protection of the model (as planned for the other apps).
