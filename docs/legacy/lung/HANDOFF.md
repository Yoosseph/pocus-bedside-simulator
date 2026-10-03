# Continuing the lung module

The user requested a first lung draft using their existing simulators, DVT build handout, and lung paper. The handout was background, not authority to impose another session's workflow or publish changes. The deployed gastric v0.2 source served as an engineering reference. The private GitHub TEE repository was inspected through the signed-in browser; no repository was modified. Reference copies remain outside this deliverable.

## Architecture

Plain browser scripts using the existing `TEE` namespace and vector helper. No modules/build/CDN. The lung model and renderer are separate from the cardiac/abdominal shared engine. Existing deployed engines were not modified or regressed; this is an isolated implementation, not proof of shared-engine compatibility.

`lung.js` stores six window centers and probe state `{theta,z,rot,fan,rock}`. A thorax is an elliptical cylinder (X patient left, Y anterior, Z cranial, mm). Pose composes rotate, fan, rock and exposes the physical indicator, inward beam, and normal. Schematic ribs are elliptical arcs. For basal windows, basal.js uses fixed local patient-space patches with ellipsoid liver/spleen envelopes; the cranial surface creates the diaphragm dome. The shared FAST/renal ellipsoid, capsule and spatial-texture approaches were adapted after inspecting all three supplied ZIPs. Skin entry, ribs, and pleural interception are sampled in the physical imaging plane. The window closest to the probe determines its regional pathology, held consistent along its rays. This is a simplified patch assignment and can switch at a nearest-window boundary.

`echo.js` ray marches sector / curvilinear / linear beams. First bone or superficial air blocks deeper tissue. First aerated-lung interface creates pleural echoes and A/B artifacts, with motion linked to respiration/cardiac phase. Fluid/consolidation permit deeper sampling. Pixel materials generate landmark counts and label anchors. Basal rendering dispatches to basal.js, with discrete vertebral ellipsoids and acoustic shadows, moving diaphragm/organ geometry, fluid enhancement, compressed lung and branching air bronchograms. All remain simplified teaching models.

`app.js` supports four modes (Explore, Phenotypes, Acquire, Read), freeze, controls, depth/gain, schematic sampled M-mode, PNG download, local profiles and feedback. Read questions use explicit pattern keys; renderer tests verify their defining visual signals. Read is an authored teaching bank, not an automatic diagnostic classifier of arbitrary images. Acquire scores current rendered landmarks plus the physical pose and four seconds of observation. It does not store a cine clip or prove the user watched it. Timed full examination and cine persistence are not implemented.

## Priorities for the next review

1. Have Yuriy review `reference-views.png` and the live motion; refine the basal diaphragm/organ/spine geometry and speckle realism from his feedback.
2. Tune probe targets, adequacy rules, and tolerances; they are engineering defaults, not approved clinical standards.
3. Consider deeper shared-engine integration. The supplied FAST and renal engine files were identical and newer than the gastric engine; v0.2 adapts selected geometry and texture approaches into its isolated basal module. It is not a complete engine transplant.
4. Replace nearest-window pathology assignment with continuous anatomical patches; expand lung-point boundary behavior across the thorax.
5. Improve frequency-dependent texture/attenuation, focal controls, and M-mode axial calibration. Currently transducer choices change geometry; they do not simulate complete frequency-dependent physics.
6. Add sitting posture only with an explicit redistribution model. Add more read cases and optionally stored cine acquisition.

User delivery preference inferred from the reference apps: a uniquely versioned zip, same-named folder inside, no commands for the user to run, version in footer. Deliverable sources are standalone and do not include the supplied copyrighted paper.

## v0.2 delivery

Phenotype data live in js/phenotypes.js. The UI renders six reduced-resolution animated reference windows and enlarges a selected window; examples use existing region assignments plus focalstill, focalpulse and combined cases. Keep inadequate imaging separate from the five patterns. Preserve LICENSE.txt byte-for-byte in future releases. All 114 geometry/render/distribution checks passed; see STATUS.md for browser coverage and limitations.

## v0.3 extension

Cases hemiR/hemiL map only the affected basal window to paradox. basal.js excursion(time,f) drives the organ envelope, diaphragm and vessels together. Preserve the opposite-side normal motion. app.js adds the phase cue and auto-positions the selected affected base; the Phenotypes shortcut opens Explore. Tests now total 140, including rendered organ motion direction and contralateral pixel equivalence.

## v0.4 rib refinement

lung.js rib ellipses now use depth center 14 mm, depth radius 6 mm and cranio-caudal radius 7 mm. basal.js matches that cross-section with centers at local u ±14 mm. These are engineering defaults tuned to the user’s sector interspace feedback. cranialRibRays/caudalRibRays count the two screen halves (anatomical names assume canonical marker orientation). Tests verify both margins at all reference windows and small translations, while retaining the central aperture.

## v0.5 publishing boundary (mandatory)

The readable master remains at the repository root; Netlify now publishes dist/ only. tools/build.js uses pinned Terser with compression and property mangling disabled, and an Acorn-checked namespace rename. tools/audit-publish.js verifies all quoted strings and properties plus the form and license. Build dependencies live under tools/ to avoid root dependency detection. tools/release.js is the required maintainer-only release path. Commit the generated folder already built. No deploy-time generation. Read VERIFICATION.md for actual test coverage and direct-file/hosted-feedback limitations.

## v0.6 phone as probe + progressive detail (22 Sep 2026)

Both features were ported from the cardiac POCUS module's field-approved v0.20 (see `claude/PHONE-PROBE-DETAIL-HANDOFF.md` and `claude/LUNG-DECISIONS.md` in the project). They are display and input only: the 194-check verify baseline, the built-bundle verify, and a 930-case byte comparison against the v0.5 engine (`tools/compare-engines.js`) are all unchanged.

**Renderer.** `echo.js` and `basal.js` are split into `begin(state,…,opt) → r.rays_(b0,b1) → r.rows_(y0,y1) → r.end_()`; `render()` runs all four and is byte-identical at the default scale. `opt.scale` (2 or 4) multiplies W, H, ray count and samples per ray. The pixel→(ray,sample) map is cached per probe/depth/size (`lut()`), which also made the default 1× render noticeably faster with identical output. Speckle is keyed on ray/sample index, so it gets finer at higher scale — intended.

**app.js HD block.** `hdTick()` replaces the old per-tick `draw()`: unsettled or Off → `draw()` (default scale, synchronous, as before); settled → `hdStart(F)` slices rays then rows in ≤12 ms `setTimeout(0)` steps and `present()`s the frame; live frames chain back-to-back; frozen frames ladder 2×→4×. `sync()` derives an image key (state, case, probe, depth, gain, mode, zone, clip) and calls `unsettle()` when it changes — that is the single cancellation point, so any future state mutation that goes through `sync()` is covered automatically. Scoring (`store`), `snapshot()` and the store-time stats render at the default scale explicitly; `frame` is the *displayed* frame and may be 2×/4× (label anchors scale by `frame.W`; the organ-label rule scales by `frame.scale²`). The M-mode column samples `off.width/2`.

**Phone.** `js/motion.js`, `js/link.js`, `js/qr.js`, `js/probepage.js`, `probe.html` are the POCUS files verbatim except: topic prefix `lung1/`, the probe page's title/credit/icon. Host side in app.js: `rotFlat()` recomputed from the current theta/z on every frame (the indicator tracks patient-left as the probe slides), `phoneRebase()` on link/Zero/window switch, `phoneSendWin()` called from `sync()` when `selected` changes, frames dropped in Read mode, 1° tremor deadband (no slide) so the Acquire observation clock is not reset by a still hand, slide = du/2.15 → theta, dv → z. lung.js composes rotate→fan→rock identically to tte.js (test-motion.js test 2), so no host-side sign changes exist and the two probepage.js sign flips carry over unchanged.

**Build.** `tools/build.js` bundles 11 app scripts → `dist/js/sim.js` and motion+link+probepage → `dist/js/probelink.js`, rewrites both pages, allow-lists six files. Terser could not be installed in the delivery container (npm registry blocked), so the build falls back to Bun's identifier+whitespace minifier (never syntax), restores one whole-bundle `"use strict"`, and the manifest records the minifier. `audit-publish.js` proves strings/properties/directives survived for both bundles. `compare-render.js`/`compare-engines.js` now hash renders in child processes (`engine-hash.js`) — vm contexts made every render ~15× slower.

**Next.** Field test with Yuriy: confirm the flat start feels right at the basal windows (R3/L3 snap to rot +90°, the projection of patient-left there wraps posteriorly), and whether Auto's 100 ms live budget is the right feel on his Mac. Live 2× at the basal windows costs ~4× an anterior window; Auto will stay at 1× there on slower machines.

**Pre-existing inconsistency found while testing the phone (fixed in v0.7 after Yuriy's field report — kept here as the record).** The body-map and local-map footprints use SVG `rotate(state.rot)`, and the ± buttons label rot −5 "counterclockwise", but in the model a negative rot turns the indicator clockwise as seen from the front of the patient: at R1, rot −90 gives indicator = +X = patient-left (screen-right on the drawing, and that is how the 3D orientation panel draws it), while the footprint's amber dot swings to screen-left. So the footprint and the orientation panel turn in opposite directions for the same rot. With a phone in hand the learner will notice: the 3D panel follows the phone, the footprint mirrors it. Likely fix is `rotate(-rot)` on both footprints plus swapping the two aria-labels; it is a one-line display change, but it must not be confused with the phone's locked rotation sign.

## v0.7 (22 Sep 2026) — after Yuriy's first field test

Report: fan good, slide OK, rotation backwards, initial indicator should point to patient-left on screen at R1/R2/L1/L2. All three consistent with the footprint mirror above, so the ONLY change is `rotate(-state.rot)` on `#footprint` and `#localProbe` plus swapped aria-labels on the rotate ± buttons. The phone mapping (host `rot = rotFlat + m.rot`, probepage.js flips) is untouched: the cardiac module's rotFlat values (parasternal −121°) show its model uses the same sense (negative = clockwise from the front) and its rotation passed field tests with no flip. If Yuriy still reports rotation backwards on v0.7, the next single change is `state.rot = wrap180(rotFlat() - m.rot)` in the phone frame handler — nothing else.

## v0.8 (22 Sep 2026) — Yuriy's second field test (v0.7)

Report: at R3/L3 the initial marker was "flipped" — L3 must point to the patient's anterior on screen, R3 to the posterior, so right-handers rotate counter-clockwise from the start. v0.7's footprint fix had turned the basal markers 180° relative to v0.6's appearance, and v0.6's basal appearance is what he wants. Change: `rotFlat()` projects patient-RIGHT onto the skin at the basal windows (`L.nearest(state).id.endsWith('3')`), patient-left elsewhere → rot −90° at all six homes. Note for future sessions: in the model's own axes the L3 start now points posterior-dominant and R3 anterior-dominant; Yuriy's "anterior/posterior" is what the body-map drawing shows him (the R3/L3 dots sit at the flank edge of an anterior-view drawing, and he reads the marker toward the midline at R3 as posterior). Do not "correct" this back from the model's labels — it is his call on screen, and he tests every version.

## v0.9 (23 Sep 2026) — indicator words on the body map (from claude/LUNG-INDICATOR-HANDOFF.md)

Measured first: at the v0.8 flat starts the model indicator is [−0.38, +0.92, 0] at R3 and [−0.38, −0.92, 0] at L3 (92 % through the coronal page, and the in-page 38 % points to the patient's RIGHT), while the body map drew a dot to the patient's left from the rotation angle alone — FAST's v0.7 fault class, option (a). The v0.8 basal flip had been made on that meaningless dot. Put to Yuriy with the numbers and FAST's own flank decisions (RUQ anterior / LUQ posterior for the same right-hander reason): he chose **match FAST** — R3 → anterior, L3 → posterior, i.e. the v0.8 model stands; only the drawing was wrong. The lung DECISIONS entry that said "L3 anterior / R3 posterior" is superseded.

Implementation (app.js `drawIndicator`, `indicatorSay`, `placeLabel`; index.html `#indDot #indOut #indLbl #indNote #indReadout`; styles.css `#bodyMap .ind-*`): ported from FAST `js/torsoui.js`. Screen angle = atan2(i_x, i_z) (0 = cranial, + = clockwise on the page), guarded by `lastAng`; edge-on when |i_y| > in-page length; labels in the SVG root (never rotate), clamped by `getComputedTextLength` with an 8-unit margin, y capped at the viewBox. The local "slide within the window" map still uses `rotate(−rot)`: it looks at the skin from outside, where the rotation angle is the truth. `T.App` now exposes `indicatorSay`, `phoneRebase`, `set`, `select` for the harness. `tools/shot-body.js` runs in `release.js` on the source page and on `dist/index.html`; `.checks/` is excluded from the zip. R2/L2 flat starts are also edge-on (82 %) and get the glyph + second line — correct, and worth telling Yuriy.
