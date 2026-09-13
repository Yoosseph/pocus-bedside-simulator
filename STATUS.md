# Status — 13 Sep 2026 (v0.2, engine and calibrated planes, published build)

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
