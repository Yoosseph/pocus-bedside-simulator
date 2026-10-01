# Handoff: Renal-GU POCUS Simulator — after v0.4

**v0.4 (23 Sep 2026)** added the phone probe, moved tilt + readouts under the image and moved the
abdominal aorta beside the spine (engine change — see STATUS.md). The v0.3 notes below still hold,
except that item 3 (phone probe) and the "no pixel moved" claim are superseded.

## Carry this to the other apps

The aorta/spine change is anatomy, so it belongs to every app on this engine: FAST, gastric and
cardiac should take `anatomy.js`'s lumbar aorta points, `body.js`'s rounded lumbar bodies and the
opt-in `spineSlab`, each in its own session with verify, regress and a look (FAST's LUQ view gains
0.85 cm² of aorta). `tools/aorta.js` measures the rule for a window.

---

# Handoff: after v0.3 (the interface)

Prepared 23 Sep 2026 by the Claude instance that built v0.3, for the next instance. Read
`CLAUDE.md`, `STATUS.md` (the v0.3 section first), `SPEC.md`, `DECISIONS.md`, then this. The
build-session-1 handoff is kept below it for the engine's loop and its mistakes.

## Where things stand

v0.3 is **Explore**: FAST v0.8's interface ported — both body drawings (drawn from renal.js's own
kidneys and bladder), the right column of grouped case controls, the indicator in words on every
view, the bezel (depth, labels, Detail, convention, Freeze, Save image), sign-in, feedback, help.
The ultrasound image did not change by one pixel (STATUS.md, Checks).

## After v0.7 (1 Oct 2026): Acquire and Measure are built — what is next is Read and the algorithm (v0.8). See STATUS.md. The text below is the older plan; its items 1 and 2 are done.

## What the next session builds (proposed — ask Yuriy to lock the staging)

SPEC §1 decision 13 had v0.3 = Explore + Acquire + Measure. This session built Explore only, so:

1. **Acquire** (`Views.LIST`, `Views.score`): the six targets; FAST/gastric feedback sentences
   (`mirrored`, `blockedWindow`, `centreBlocked`, missing/unwanted structures); the case fixed per
   target (the view's `ref`). The FAST v0.8 package has no Acquire mode yet either — build it here
   or wait for FAST's, and ask Yuriy which.
2. **Measure**: freeze → calipers (kidney length vs `Renal.CASE[side].length`, noting rib-shadowed
   poles; three bladder diameters across the two views + the four shape-factor buttons vs
   `Renal.bladder().mL`); flag a left–right length difference over 15 mm. `app.frozen` already
   carries pose, depth, state and the raster; measure from the pose and depth, never from the
   picture's resolution.
3. **The phone probe** — deliberately left out of v0.3 (Yuriy, 23 Sep). FAST's `motion.js`,
   `link.js` (topic prefix per app), `qr.js`, `probepage.js`, `probe.html` and its two-page build
   are the pattern; this app's `build.js` handles one page and would need the second bundle from the
   same rename pass. Then the flat-phone start (FAST's `phoneRebase`) and FAST's flank wordings.
4. The open model items in STATUS.md (the sacrum and shadow tone from FAST v0.7; the rib question;
   the ⟨tune⟩ numbers) — model sessions, each with verify + regress + contact sheets.

## Before any delivery

`node tools/check.js` — builds `dist/` first, then verify (source), verify (bundle, compared line
for line), regress against the FAST folder beside this one, compare.js, shot-body.js. It must end
"all checks pass". Then bump the version (footer), run it again, zip under a new name. Look at
`.checks/body/*.png` whenever the drawings change.

## Traps met in v0.3

1. **FAST v0.8's echo.js is not display-neutral for this app**: besides the row-band split it
   carries FAST v0.7's greyer shadow and darker uterus tones. Taking the file whole moved every
   renal pixel (codes identical, shading not). The two tone lines were set back to renal's; a
   hash over six views × six cases proved the image identical.
2. **The "In this image" line was stale by one case change**: updateNearest's timer fired before
   the next frame was drawn, so it measured the previous raster. It is now refreshed inside
   `render(fine)`, where the settled raster exists. FAST's fluid line has the same ordering.
3. **The FAST kidney ellipsoid is not this app's kidney** — drawing `Abdomen.organs().RKID` would
   show the wrong size and turn. The drawings use `Renal.kidney(side)` and `Renal.classify`.
4. **`regress.js` against FAST v0.8 is not 0.00 %** and was not before this session (0.75 %,
   sacrum): the renal engine predates FAST v0.7's model change. Compare against the baseline, not
   against zero.

---

# Handoff: Renal-GU POCUS Simulator — build session 1 (v0.1, engine)

Prepared 12 Sep 2026 by the Claude instance that built v0.1, for the next instance. Read `CLAUDE.md`, `STATUS.md`, `SPEC.md`, `DECISIONS.md`, then this.

## How to use this package

**Yuriy:** look at the four contact sheets in this folder first (`reference-views-v0.1.png`, `grades-right-v0.1.png`, `grades-left-v0.1.png`, `bladder-states-v0.1.png`) and decide the ⟨tune⟩ numbers you want changed and the rib question (STATUS.md, finding 1). The next renal session is **after FAST Phase B** (SPEC §1 decision 13). Start it with code execution (Cowork), attach `renal-simulator-v0.1.zip` and the newest FAST package (the one with the interface), say which ⟨tune⟩ numbers to change, and: *"Unzip these, read the renal HANDOFF.md completely, then tell me what you plan to do before you touch anything."*

**Claude, reading order:** `CLAUDE.md`, `STATUS.md`, `SPEC.md`, `DECISIONS.md`; then `js/renal.js`, `js/views.js`, `js/abdomen.js` (FAST's, unchanged), `tools/calibrate.js`, `tools/case.js`, `tools/verify.js`; then, for the interface, the FAST package's `js/app.js`, `js/torsoui.js`, `js/scene3d.js` as FAST Phase B left them, and this package's `js/preview.js`. Run `node tools/verify.js` first — it must end with "all views pass".

## Before any delivery — rebuild the published folder

The live site serves `dist/`, which is committed already built (`PUBLISHING.md`). **The last step
before zipping is always:**

```
node tools/build.js                                  # rewrite dist/ from the current source
node tools/verify.js                                 # master; must end "all views pass" and "dist/ is current"
RENAL_BUNDLE=dist/js/sim.js node tools/verify.js     # the published bundle; must match line for line
node tools/compare.js                                # master vs dist/ in a browser; needs Playwright
```

A stale `dist/` means the live site quietly keeps the old code — the main way this setup fails.
`verify.js` prints `STALE PUBLISH` if `dist/js/sim.js` is older than `index.html`, `styles.css`,
`tools/build.js` or anything in `js/`.

## The loop that keeps this app honest

```
edit renal / views / windows
node tools/trace.js part=kidney grade=none,mild,moderate,severe   # numbers before pictures: the collecting system along the pelvis-to-papilla rays at each grade
node tools/trace.js part=bladder                                    # every preset with and without the balloon down the suprapubic midline
node tools/case.js px=1                                             # bladder scale ↔ mL tables (3 min) — after ANY change to the bladder or its surroundings
node tools/calibrate.js                                             # ~65 s per view, six views (the long-axis seeds in views.js are kept only if they render better)
node tools/verify.js                                                # must end with "all views pass"
node tools/regress.js ../fast-simulator-v0.1                        # the shared engine must keep the FAST app identical (and ../gastric-simulator-v0.1 when available)
node tools/tte-sheet.js s.json --canon && python3 tools/sheet.py s.json s.png 3 520          # look
node tools/tte-sheet.js g.json --grades [side=left] && python3 tools/sheet.py g.json g.png 4 480
node tools/tte-sheet.js b.json --bladder && python3 tools/sheet.py b.json b.png 4 480
```
Then the browser (Cowork has Chromium + Playwright at `/home/claude/.npm-global/lib/node_modules/playwright`): a harness loads `index.html` from `file://` at 1400 px light and 390 px dark, clicks the plane and case buttons and the sweep, and reports console errors, scroll width and render timing.

## What v0.3 has to build (SPEC §5), once FAST Phase B exists

1. **Adapt the FAST interface** (`app.js`, `torsoui.js`, `scene3d.js`, `profile.js`, `feedback.js`): the three drawings (front with the pelvis window, right and left flank between the drawn ribs), footprint, rotation ring, tilt pad, press gauge; the flank windows use `u` = arc length. Rename storage keys to `renalsim.*`, the app name, the footer version → 0.2. Delete `preview.js` once the interface exists.
2. **Explore:** case buttons as in the preview (kidney of the current view: hydro, size, cortex, echogenicity, extra; bladder: volume, shape, Foley, contents, wall; sex) — `Renal.kidneyPreset(side, o)` and `Renal.setCase({bladder, sex})`; the live nearest-view readout (`Views.nearestPose`); "Go to a view"; the Abdominal/Cardiac toggle; the phased-array option (`W.probe = {R: 0, fov: 90}` on a copy of the window).
3. **Acquire:** six targets (`Views.LIST`); the feedback sentences of the gastric/FAST app carry over (`score()` returns `mirrored`, `blockedWindow`, `centreBlocked`, missing and unwanted structures). The case is fixed per target: the view's `ref`.
4. **Measure:** freeze; two calipers on the kidney long axis → length; truth `Renal.CASE[side].length` (the rendered length `Views.kidneyLength(raster, side)` is within 2 % of it at the canonical plane, but a pole in rib shadow shortens what the learner can measure — the feedback should say so); three diameters on the bladder (two in transverse, one in sagittal, remembered across the rotation) and the four shape-factor buttons (`Renal.K.BLADDER.shapes`); truth `Renal.bladder().mL` (counted), the case's shape and factor; show estimate, truth, error, the correct shape; flag a left–right length difference over 15 mm.
5. Keyboard shortcuts, help panel, sign-in, feedback form — the standing conventions.

## What v0.4 has to build — Read and the algorithm

Rounds of ten. Kidney items: draw a side and a case (`Renal.kidneyPreset`; grades and mimics; lengths, cortex and grade sizes continuous within their ranges ⟨tune⟩), render the canonical long-axis plane (`TEE.CANON[id].state`) or a faulted one (footprint on a rib: `verify.js` shows how to find one; too cranial; through gas), and **compute the answer key from the image**: `Views.structureCheck` decides adequate/inadequate, `Renal.gradeOnRaster(side, raster, pose)` gives the grade and its evidence (cavity area, sinus fat left, papillae cupped); a mimic case's answer is "not hydronephrosis" with the extra's name. Bladder items: draw volume small/distended, Foley none/balloon, a shape, a sex; render both bladder views at `Views.sweepFor(id, canonState, foley ? ['FOLEY'] : [])` so the balloon is in the picture when present; state the clinical flag ("Foley in place" / "no Foley"); the answer is the algorithm branch the state implies (misplaced Foley / obstructed Foley / outlet obstruction or detrusor dysfunction / look at the kidneys); feedback names the branch, the finding that decided it (balloon seen or not, bladder small or distended, the counted volume) and the heuristic disclaimer.

## Mistakes and near-misses this session

1. The first trace put the renal vein on the sinus centre, hiding the pelvis; the hilum channel at 7 mm ate the anterior lip; the severe cups stopped 4 mm short of the cortex. One numeric trace found all three before any picture.
2. The FAST ellipsoid helper's radii run along x, −z, y. My bladder stand-in used x, y, z and a "pouch" appeared in front of the bladder in the trace. Read the helper before trusting its argument order.
3. The FAST kidney's turn about its long axis is not what the hilum needs; the first calibrated long-axis planes cut the kidney 28–48° off its coronal plane and showed one papilla on the left. Fixed by turning this app's kidney (SPEC §2), not by moving the plane.
4. The calibration objective traded the kidney away for a wedge with fewer rib bands (9 cm² of kidney from below the ribs) until it got a term for the organ's own unshadowed fraction; then it traded the poles away for kidney area at a want of 20; then a liver want of 8 pulled the probe up under the ribs. Fix the structure, then set the wants at what the anatomy allows.
5. The grading rule that read only the papillae misfired on the left (one papilla in plane). The sinus-fat fraction is the robust image feature.
6. The transverse sweep could not reach the balloon at the floor of a small bladder until it pressed the probe in — the bone was in the way, as in life.
7. A "hole" test sampled points outside the body and reported 17 holes. Check the sample box before believing the count.

## Where the budget went

About a fifth on reading the FAST package and writing the model, a fifth on the traces and the bladder tables, two fifths on calibrating the long-axis views against the FAST ribs (six calibration runs and three experiments), and the rest on verify, the sheets, the preview page and the documents.

## Open threads

- The ⟨tune⟩ numbers in SPEC.md await Yuriy's look at the four contact sheets; the rib question (STATUS.md finding 1) needs his decision and, if the ribs change, a FAST/engine change verified in both apps.
- The gastric package (`gastric-simulator-v0.1.zip`) was not available: `tools/regress.js` has been run against the FAST package only (identical). No engine file changed in this session, so nothing is owed yet.
- The FAST kidney's turn (finding 2) and thickness (finding 3) are FAST ⟨tune⟩ questions this app has an opinion on.
- v0.3 waits for FAST Phase B; v0.4 for v0.3; decubitus positions and the Doppler-free vascular lesson are v1.1.
