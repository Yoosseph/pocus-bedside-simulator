# Handoff: Gastric Ultrasound Simulator — build session (v0.1), updated for v0.4

Prepared 12 Sep 2026 by the Claude instance that built v0.1, for the next instance; the v0.4 section at the end was added 22 Sep 2026. Read `CLAUDE.md`, `STATUS.md`, `SPEC.md`, `DECISIONS.md`, then this.

## How to use this package

**Yuriy:** start a new session with code execution (Cowork), attach the newest `gastric-simulator-vX.Y.zip`, and say: *"Unzip this, read HANDOFF.md completely, then tell me what you plan to do before you touch anything."*

**Claude, reading order:** `CLAUDE.md`, `STATUS.md`, `SPEC.md`; then `js/gastric.js`, `js/echo.js`, `js/tte.js`, `js/views.js`, `tools/calibrate.js`, `tools/case.js`, `tools/verify.js`; then `js/app.js`. Run `node tools/verify.js` first — it must end with "all views pass".

## The loop that keeps this app honest

```
edit anatomy / gastric / tte / views
node tools/trace.js                 # numbers before pictures
node tools/calibrate.js             # ~45 s per view, all six
node tools/case.js                  # the δ ↔ area table for the two Acquire planes
node tools/verify.js                # must end with "all views pass"
node tools/tte-sheet.js s.json --canon && python3 tools/sheet.py s.json s.png 3   # look
node tools/tte-sheet.js c.json --cases && python3 tools/sheet.py c.json c.png 7   # look
node tools/build.js                 # regenerate dist/ — ALWAYS the last step before zipping
node tools/verify.js                # must not say STALE PUBLISH
GASTRIC_BUNDLE=dist/js/sim.js node tools/verify.js   # must match the line above
node tools/compare.js               # master vs dist/ in a browser (needs Playwright)
node tools/test-motion.js           # v0.4: phone motion decomposition against this app's tte.js
node tools/test-link.js             # v0.4: pairing layer + QR + code alphabet, offline via tools/mini-broker.js
node tools/test-phone.js            # v0.4: pairing end to end on the BUILT pages in Chromium (needs Playwright)
```
Then the browser: Cowork has Chromium + Playwright. A harness like the one used this session loads `index.html` from `file://`, changes the case, rolls the patient, stores an Acquire image, freezes and submits a Measure case, and reports console errors, scroll width and render timing at 1400 px light and 390 px dark. It found the Measure truth bug (DECISIONS.md) that no Node test would have.

## Mistakes and near-misses this session

1. The first calibration stored the display normal; every view scored as "mirrored". Store `Nc`.
2. `Body.classify` had a one-pixel skin artefact at the torso ellipse's centre (the radial-depth formula is singular there) — it would have put a bright dot 118 mm deep in the middle of every abdominal image. Caught by the midline trace, not by looking.
3. The solid-content verify check failed until it was rendered with blocking off: solid content's air layer shadows the posterior wall by design, so its shadowed area can never match the designed area.
4. `TTE.setPosition()` did not set the body's position until the next `pose()`; a raster of a stored pose used the last position drawn. Now it does, with a regression test.
5. Performance: the heart-part loop tested the right-sided rule (an ellipsoid test) before the cheap bounding-sphere test, on every pixel. Reordering halved the abdominal render cost.

## Where the budget went

About a third on the engine (Phase A), a third on the interface, and the rest on measuring, calibration, verification and screenshots. The anatomy was right on the first trace apart from the liver's left lobe (moved 6 mm caudally) and the view targets calibrated first time except the gastric-body view (window widened to the left).

## Open threads

- The ⟨tune⟩ numbers in SPEC.md await Yuriy's look at the contact sheets.
- Retroperitoneal depths (STATUS.md gap 2) if he wants a slimmer patient.
- Grade mode (v1.1), thick fluid, free tracing, fundus view: later versions.
- WebAssembly protection of the model, as planned for the cardiac app.

## v0.4 — phone as probe and the sharper image (22 Sep 2026)

Both were ported from the POCUS cardiac app's handoff and are locked by Yuriy's field tests there; the port's own decisions are in `DECISIONS.md` (22 Sep). Things the next session must not undo:

- `js/motion.js`, `js/probepage.js`, `js/link.js` (except the `gsim1/` topic prefix) and `js/qr.js` are copies of the POCUS v0.20 files. Do not "clean up" the two sign flips in `probepage.js` or move them into `motion.js`; do not touch `qr.js` without re-running the cv2 round-trip.
- The flat start is rot ≈ −90° (indicator to the patient's left), a transverse cut, on purpose. Position changes do not re-zero the phone.
- `Echo.raster()`/`shade()` must stay byte-identical: the HD path is `rasterBegin/rasterRows/rasterRefineRows/shadeRows` and nothing in scoring, calibration, the Measure truth or the frozen image may call it.
- Delivery checks: everything in `CLAUDE.md`'s routine, plus `test-motion.js`, `test-link.js` and `test-phone.js` (the last needs Playwright; it serves `dist/` over http, starts the offline broker, pairs a desktop tab with a phone tab and drives synthetic `DeviceOrientationEvent`s).

## v0.5 (22 Sep 2026) — Yuriy's review items

Pylorus at the IVC level (model + view), smooth liver gastric bed (`body.js` `liverNotch`), the `hitTube` unclamped-first rule (affects every tube's tapers — recalibrated), Freeze in any mode + Save image PNG (`saveImage` in app.js), depth 8–20 cm with [ ]. Details in `DECISIONS.md` (v0.5) and `STATUS.md`. Not yet confirmed by Yuriy: whether the liver sweep looks right in the oblique planes he was exploring — if he wants it different, `liverNotch` is the only knob (corner, radii, fillY, fade).

## v0.6 (23 Sep 2026) — Dr. Perlas's review

Floor 4.5 cm², 'secretions' content state (small anechoic centre; body stays collapsed), pylorus ~2 cm², 'empty' cases with 0–20 mL of secretions (Grade 1, RLD only), `seed` states on `ant-trans`/`body-lsc`, IVC-level view landmark at x ≈ −42 excluding ANTRUM. Details in `DECISIONS.md` (v0.6). If the floor or the pylorus size is tuned again: recalibrate ALL views, then `case.js`, then look at both contact sheets — the floor moves the grid calibrator's starting basin.

## The one trap in this repo

Netlify serves `dist/`, which is committed already built. Edit anything published — a stylesheet
rule, a word in the footer — and `dist/` is instantly stale, and the live site keeps the old
code without complaining. `node tools/build.js` is the last thing you do before zipping, every
time, and `node tools/verify.js` prints `STALE PUBLISH` if you forget. `PUBLISHING.md` has the
rule, the safety argument behind the renaming, and an honest account of what a determined reader
can still recover.
