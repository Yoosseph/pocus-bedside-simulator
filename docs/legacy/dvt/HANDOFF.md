# Handoff: DVT Compression Ultrasound Simulator — build session 1 (v0.3, engine + leg map + probe)

Prepared 13 Sep 2026 by the Claude instance that built v0.1, for the next instance. Read
`CLAUDE.md`, `STATUS.md`, `SPEC.md`, `DECISIONS.md`, then this.

## How to use this package

**Yuriy:** open `index.html` from the unzipped folder (double-click it) and play with it — pick a
point, pick a case, press and hold. Then look at the three contact sheets in this folder
(`reference-points-v0.1.png`, `cases-v0.1.png`, `pressure-ladder-v0.1.png`) and decide the ⟨tune⟩
numbers you want changed and the popliteal convention (STATUS gap 2). Start the next session with
code execution (Cowork), attach `dvt-simulator-v0.3.zip` **and** `gastric-simulator-v0.2.zip` (the
interface it adapts) and the FAST and renal packages (for the regression), say which ⟨tune⟩ numbers
to change, and: *"Unzip these, read the DVT HANDOFF.md completely, then tell me what you plan to do
before you touch anything."*

**Claude, reading order:** `CLAUDE.md`, `STATUS.md`, `SPEC.md`, `DECISIONS.md`; then `js/leg.js`,
`js/windows.js`, `js/views.js`, `tools/calibrate.js`, `tools/verify.js`; then, for the interface,
the gastric package's `js/app.js`, `js/torsoui.js`, `js/scene3d.js`, and this package's
`js/preview.js`. Run `node tools/verify.js` first — it must end with "all views pass".

## The loop that keeps this app honest

```
edit leg / windows / views
node tools/trace.js part=points          # the six points: depths, calibres, medial/lateral, deep/superficial
node tools/trace.js part=rays            # what a ray meets through each window, at rest and at p = 1
node tools/trace.js part=aim             # the u on each window whose beam passes nearest the vein
node tools/calibrate.js                  # ~35 s per point, six points  -> js/canonical.js
node tools/case.js                       # the pixel-counted pressure ladder (18 s)  -> js/ladder.js
node tools/verify.js                     # must end with "all views pass"
node tools/regress.js ../fast-simulator-v0.1      # and ../gastric-simulator-v0.2, ../renal-simulator-v0.1
node tools/tte-sheet.js s.json --points && python3 tools/sheet.py s.json s.png 6 300     # look
node tools/tte-sheet.js c.json --cases  && python3 tools/sheet.py c.json c.png 6 290
node tools/build.js                      # LAST, before zipping: regenerate the published dist/
DVT_BUNDLE=dist/js/sim.js node tools/verify.js    # must match plain verify.js line for line
```
**Never zip without rebuilding `dist/`.** It is what the live site serves; a stale one keeps the
old code on the air. `verify.js` prints `STALE PUBLISH` if you forget. `PUBLISHING.md` has the
whole rule and the honest limits of it.
Then the browser (Cowork has Chromium + Playwright at `/home/claude/.npm-global/lib/node_modules/playwright`):
load `index.html` from `file://` at 1400 px light and 390 px dark, click the case buttons, hold the
space bar, and report console errors, scroll width and render timing.

**Three things that will bite you.** The published folder is `dist/`, not the repo root, and it is committed already built — see `PUBLISHING.md` before touching `netlify.toml` or `tools/build.js`. `Leg.fromPose(pose)` must be called before every raster or the
vessels are drawn at whatever pressure was last set. And a window's `press` is MILLIMETRES of probe
sinking, while the pressure of SPEC §7 is 0–1: `press / press[1]`. Passing one where the other is
wanted produces a picture that looks almost right and is wrong by a factor of fifteen.

## What v0.2 has to build (SPEC §1 dec. 18)

0. **Keep the leg map and its probe.** `js/legui.js` already draws the limb, the bones, the vessels, the six points and the transducer at its real contact point, and mirrors with the leg; it is the point selector and should become the Explore/Acquire navigation too, not be replaced by the gastric app's torso drawing. Feed it every pose (`LegUI.setProbe`) and it stays honest for free.
1. **Adapt the gastric interface** (`app.js`, `torsoui.js`, `scene3d.js`, `profile.js`,
   `feedback.js`): two drawings derived from the model — the front of the thigh (inguinal crease,
   the six points, the sweep path) and the back of the knee; a **flat 40 mm footprint bar** rather
   than the curved face, rotation ring, tilt pad; the press gauge becomes the **compression
   control** (press-and-hold or the space bar, with the artery visibly indenting at the top). The
   leg toggle mirrors the drawing and the image. Rename storage keys to `dvtsim.*`, footer → 0.2.
   Delete `preview.js` once the interface exists.
2. **Explore:** the case buttons already in the preview (leg, thrombus site and type, echogenicity,
   occlusion, mimic, saphenous clot, habitus — no rows of sliders), the live nearest-point readout
   (`Views.nearestPose`), "Go to a point", the long-axis rotation (dec. 13), the curvilinear option
   (`Leg.CURVI`), the depth control.
3. **Acquire:** six targets (`Views.LIST`). Per point: obtain the short-axis image, then compress
   and release while the app records a clip (rest frame + maximum frame); `Views.score(id, state,
   hints, clip)` already returns `missing`, `mirrored`, `blockedWindow`, `compressHarder` and
   `restingPressure`. Feedback sentences: wrong plane, mirror image, vein not centred, compress
   harder (the artery did not indent), release the resting pressure, footprint on bone.
4. Keyboard shortcuts, help panel, sign-in, feedback form — the standing conventions.

## What v0.3 has to build — Read

Rounds of ten **clips** (SPEC dec. 15). Draw a case, render the canonical plane (or a faulted one:
footprint on bone, off the vein, too little pressure), record rest → compress → release, and
**compute the answer key from the frames** with `Views.callOnClip` — which returns the call, the
artery's indentation, the vein's residual cross-section and whether there was an echodensity. A
non-compressible call also needs a tap on the clot. Mimic items use `Views.sweepFor` (1 cm cranial,
centre, 1 cm caudal): the correct call is "compressible / not a vein" with the reason. `js/ladder.js`
holds the pixel-counted ladder for every point and variant, for the feedback numbers.

## Mistakes and near-misses this session

1. Three window height ranges were written descending, so `clampState` pinned every footprint to one
   end of its window; the femur and tibia polylines were written `[z, x, y]` where every other
   polyline in the file is `[x, y, z]`. One numeric trace found both, plus two windows aiming past
   their own vessels, before any pixel was drawn.
2. Two vessel node tables were written bottom-up. The great saphenous vein and the lateral
   perforator then silently did not exist — `sectionAt` returned null for every height. `vessel()`
   now throws on an ascending table.
3. The first reference plane was the LONG axis of the limb, because `i0 = [0,0,1]` with `rot = 0`
   puts the indicator along the limb. Every "vein" area was a long strip and the artery was out of
   plane. `i0 = [-1,0,0]`.
4. The compression control in the preview passed a 0–1 pressure where the window wanted
   millimetres, so holding the button compressed to p = 0.067 and nothing moved.
5. The label and depth-tick overlays were divided by the raster's pixel size before being multiplied
   by a scale already in pixels per millimetre, so every one landed far off the canvas.
6. The calibration objective penalised the femoral condyle behind the popliteal vessels — bone the
   learner can do nothing about — and walked point 5 off its plane by 8 mm and 10°. Clearance is
   now required only as far as the target.
7. A lumen-only compressibility rule read a fully occluded vein, which shows no black at all, as
   *compressed*. And measuring the artery's indentation on its lumen overstated it by a quarter.

## Where the budget went

About a fifth on reading the three packages and proving the engine change was safe, a fifth on the
leg model and its traces, a fifth on the views, the calibration and the pressure ladder, a fifth on
verify.js and the faults it found, and the rest on the preview page, the sheets and the documents.

## Open threads

- The ⟨tune⟩ numbers in SPEC.md await Yuriy's look at the three contact sheets.
- The popliteal screen convention (SPEC dec. 4) needs point 5 rendered both ways for him to choose.
- Point 4's robustness (22/27) and the lymph node's disappearance under full compression.
- v1.1: the timed six-point exam, the proximal calf and the gastrocnemius tear, chronic recanalised
  clot, the prone and decubitus popliteal positions.
