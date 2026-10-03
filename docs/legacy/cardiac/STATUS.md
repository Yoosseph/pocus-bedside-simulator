# Status — 21 Sep 2026 (v0.11)

## v0.11 — reviewer feedback: image sharpness + phone as probe

Driven by outside review (proficient in coding and cardiac/multi-organ POCUS): the image
looked pixelated, and without a probe in hand the skills don't transfer. Nothing in the
anatomy, the calibration or the scoring changed: `node tools/verify.js` still reports
**13/18 shown, 1 failure (SC4C), 7 warnings**, and the source and built app render
pixel-identically in headless Chromium.

### Sharper image (progressive high-detail pass)

- The settled image is re-rendered at **2×** and then **4×** pixel density in ~12 ms
  timeslices (`echo.js` rasterBegin/rasterRows/shadeRows; driven from `app.js`), so the page
  never freezes; probe movement cancels the pass and the coarse-while-moving behaviour is
  unchanged. The 4× pass refines from the finished 2× raster — only pixels whose 3×3 coarse
  neighbourhood disagrees are re-classified — measured 0.009 % of pixels differing >8 grey
  levels from a full 4× render, at roughly a third of the cost (`rasterRefineRows`).
- **Detail** control on the bezel: Auto (default; climbs to 4× only when the 2× pass took
  <500 ms) · High = 2× · Max = 4× · Off. Saved in `pocussim.detail`.
- Display-only by construction: the scoring rasters in `views.js` stay at 1.2 mm/pixel.
  The HD shader uses grid-sampled speckle noise + a pow lookup (max 7/255 difference vs the
  exact shader, verified); the exact `shade()` path is untouched and byte-identical to v0.10.

### Phone as probe (`probe.html` + `js/motion.js`, `js/link.js`, `js/qr.js`, `js/probepage.js`)

- **Phone probe** button (Probe panel) shows a 5-character code and a QR (own generator,
  `js/qr.js`, byte mode EC-L v1–10, round-trip-validated against an independent decoder).
  The phone opens `probe.html`, enters the code; the two meet on a public MQTT-over-WebSocket
  broker (tiny hand-rolled client in `link.js`; brokers tried in order: emqx, hivemq,
  mosquitto), stream probe frames via the broker at once, and upgrade transparently to a
  direct WebRTC data channel (STUN only). Channel drop falls back to relay; peer loss after
  15 s returns to waiting.
- Motion mapping: phone held upright like a probe (screen plane = imaging plane). The
  relative rotation from the zeroed grip is decomposed **in the simulator's own order
  rotate → fan → rock** (`motion.js`); `tools/test-motion.js` checks the decomposition
  against `tte.js`'s composition to <1e-13°. Angles land on the window's home state, so
  phone-upright = the window's start; thumb-drag on the phone slides (u, v); a slider
  presses (subcostal); Zero on the phone (and every window switch) re-references the grip.
- Frames go through the same `TTE.clampState`/`app.set` path as the keyboard — scoring
  cannot tell the difference. Works from the offline copy on the desktop side too; the
  phone side needs the hosted (https) site for motion sensors. Nothing personal transits.
- Honest limits: pairing rides free public brokers (if all three are down, pairing says so
  and nothing else breaks); no TURN server, so if a direct channel can't form the link runs
  on relay latency; iOS asks for motion permission on the link button's gesture.

### Publishing state repaired (again)

The repo as received for this session had **`netlify.toml` publishing the repo root** — the
private docs and annotated sources were live, the exact exposure claude/PUBLISHING.md says
v0.10 fixed — and `tools/build.js` plus `dist/` were absent (root also held a stale v0.10
`js/sim.js` bundle and TEE leftovers `probe.js`/`probeui.js`/`sheet-canon.js`, all removed
from the delivery). `build.js` was rewritten: bundles + minifies + mangles locals (bun or
esbuild; property names and localStorage keys never touched), packs CANON to base64, renames
the global TEE → PCS, rewrites the two HTML pages, and **fails the build if anything
unexpected lands in dist/ or the Netlify form is missing**. `netlify.toml` publishes `dist/`.
`POCUS_BUNDLE=dist/js/sim.js node tools/verify.js` matches plain verify line for line.

### New checks (all green, none change verify.js's output)

`tools/test-motion.js` (decomposition vs tte.js), `tools/test-link.js` (+`mini-broker.js`:
offline MQTT relay end-to-end, broker failover, code alphabet), and a browser harness this
session ran in headless Chromium: boot from `file://` and http with zero console errors,
HD pass completes (2× and 4×), pairing end-to-end on source AND dist pages with a synthetic
phone (WebRTC went direct), slide/press/window-follow, 390 px layout without horizontal
scroll, dark mode.

---

# Status — 11 Sep 2026 (v0.9)

## v0.9 — aorta outside the liver

Yuriy noticed the upper abdominal aorta running inside the liver. Measured: between z −60 and −120 up to half the aortic circumference was bordered by liver, because the liver ellipsoid's posterior surface near the midline reached the aortic wall. Fix in `body.js`: a clearance tube (vessel wall + 8 mm) along the descending aorta below the arch is carved out of the liver and rendered as a new material, retroperitoneal fat (`MAT.RFAT`, brighter than liver or soft tissue), so the vessel lies visibly in its own bed. Liver now touches the aortic wall at 0 of 240 sampled points. Liver, IVC and aorta areas at every reference state are unchanged; verify.js result unchanged (13/18 shown, SC4C the one known failure). Side effect to review: the descending aorta behind the left atrium in PLAX also has a slightly brighter rim. `reference-all-18-views.png` regenerated.

## What v0.8 was

The first version that runs in a browser. **Explore** and **Acquire** are built to the locked spec (`SPEC.md`); nothing in the anatomy or the calibration was changed. Deliverable: `pocus-simulator-v0.8.zip`, footer "version 0.8".

- Six basic views are Acquire targets: PLAX, PSAX-mid, A4C, SC4C, IVC LAX, IVC SAX.
- Seven advanced views are recognised in Explore: PS RV outflow, PSAX-apical, A5C, A2C, A3C, SC SAX mid, SC SAX apical.
- Five advanced views are **hidden** until their reference images pass the health check: PS RV inflow, PSAX-AoV, PSAX-basal, SC RV in–out, SC SAX basal. Hidden means Explore never names them, so a learner is never told they have reached a view whose reference image is itself wrong.

`node tools/verify.js` reports: 13/18 views shown; **1 known failure — SC4C**: its reference image shows 0.19 cm² of right atrium (4 % of the wanted area). Yuriy has seen this view and accepted it for now ("round rather than oval LV, nothing egregious"); it is first on the anatomy list.

## Interface

- Chest drawing derived from the model's own numbers (ribs, sternum, costal margin, window boxes, heart silhouette). Drag the footprint to slide, drag the ring knob to rotate, tilt pad for fan/rock, press gauge in the subcostal window, dashed arrow shows where the beam is aimed.
- Window selector; patient-position toggle (each window opens in its clinical position); Cardiology/EM screen toggle (scoring unaffected, per `pose.Nc`).
- Acquire feedback distinguishes wrong plane, mirror image, wrong window, "right plane, blocked window" and "footprint on a rib".
- Keyboard: arrows slide, Q/E rotate, W/S fan, A/D rock, Z/X press, 1/2/3 window, R reset, L labels, Shift fine.
- Light/dark, 390 px layout without horizontal scroll, sign-in/progress/export/erase, Netlify feedback form, footer + disclaimer — all as in the other apps.
- Tested headless in Chromium: no console errors; ~45 ms per frame while dragging.

## Engine changes in this version (no anatomy, no recalibration)

- `echo.js` **bug fix**: shadow pixels were never counted, so the shadow fraction was always 0 and "blocked window" could never be reported. Now counted.
- `views.js`: shared wanted-area table; `health()` / `shown()`; hidden views skipped by the nearest-view search; scoring uses the physical plane normal so EM orientation does not break it.
- `tte.js`: pose exposes `Nc` (physical normal), `i` (indicator) and the patient position; global position override.
- `tools/verify.js` rewritten for TTE (was still the TEE version). `README.md`, `CLAUDE.md` rewritten. TEE-only files removed (`probe.js`, `probeui.js`, `sheet-canon.js`).

## Known problems, in order (anatomy phase)

1. **Shadow is not in the calibration objective.** With shadow now measurable: at their reference states the centre ray is blocked by bone at 8.5 mm (PSAX-AoV), 7.5 mm (A2C), 13.5 mm (PS RV inflow), 28.5 mm (PSAX-apical); 35–93 % of every sector is shadow. The objective only penalises missing required structures, so it parks footprints on ribs when the required structures still peek out at the sides. Add a "centre ray clear to ≥60 mm" (or shadow-fraction) term first. This is probably why PSAX-AoV shows 0.1 cm² of aortic valve: the valve is central, in the rib's shadow.
2. **SC4C**: target has no apex point (A4C's does), so the plane can swing about the mitral–tricuspid line and cut the LV obliquely — the "basketball" LV. One-line fix, one recalibration. RA area also needs to rise from 0.19 cm².
3. **Missing valves are nearly free** in the objective (wanted 0.5 cm² → max cost 0.75 vs 1.2 per degree² of plane error). Penalise the fraction missing. Expected to repair PSAX-basal and SC SAX basal (both MV = 0).
4. **Subcostal family**: six of seven views calibrated at the corner of the footprint box (u ≈ −40, v = −68); `press` stuck at its seed (22 of 42) in all seven. Measure (widen box, sweep press, test whether the PSAX-AoV plane is reachable from below) before re-aiming. SC RV in–out is meant to be the PSAX-AoV plane from below.
5. **PS RV inflow**: rebuild from scratch per `HANDOFF-2.md` §3 (anchor TV + RA, require RA/RV/TV/IVC/CS, exclude outflow + left heart, no more `away` terms).
6. After each anatomy change: recalibrate all 18 in batches, run verify, render the sheet, look, then report.

Not planned for this phase: WebAssembly protection (after the anatomy settles; needs a compiler), Identify (v1.1).
