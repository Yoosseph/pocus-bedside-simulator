# Handoff — yoseph-renal

Last updated: 1 Oct 2026, end of Phase 1 (survey, plan, cleanup). Branch `phase-1-cleanup`.

## Reading order for a new agent
1. `handoff.md` (this file)  2. `CLAUDE.md` (rules)  3. `SOURCES.md`  4. `SPEC.md` (clinical
reference)  5. code: `tools/load.js` (how the engine loads), `js/tte.js` (window state → pose),
`js/echo.js` (raster and shading), `js/windows.js` (the three windows), `js/views.js` +
`js/canonical.js` (the six views), `js/renal.js` (case model).
Old repo docs, for engine background only: `docs/legacy/` (start with `CLAUDE-original.md`).

## Where things stand
- Phase 1 done: survey, plan, cleanup. No new app code yet.
- What exists: the engine (`js/`, 14 files, unchanged), its proof tools (`tools/`), `SPEC.md`,
  `LICENSE.txt` (Yuriy's), new `CLAUDE.md`, `SOURCES.md`, this file.
- Engine checks pass: `verify.js` all views pass with 2 known warnings (an 80 mm kidney has a
  pole in rib shadow at the canonical long-axis states — a logged engine limitation, SPEC §4);
  `test-coach.js` 73/73; `engine-lock.js` engine unchanged.
- Not built yet: everything in the app (Phases 2–7).
- Waiting for Yoseph's review before Phase 2.

## The product (Yoseph's brief, condensed)
3D adult body supine on a hospital bed on a light studio floor (Human Atlas look), Foley catheter
and drainage bag on the rail showing the case's Foley state. Orbit; pick a region (right flank,
left flank, suprapubic); camera flies in, skin turns translucent in a patch around the window,
probe stays on the skin. Isolate button, Real-view toggle. Probe: drag to slide (raycast on skin),
wheel/twist to rotate, tilt pad for fan/rock, keyboard for all. Live ultrasound image in a 2D
panel beside the 3D view, indicator dot matching the probe's ridge. Cut plane through the organs
coloured from the engine's tissue map. Named clinical presets + "Edit case" drawer with every
engine parameter. Male (BodyParts3D 4.0) and female (HRA united-female v1.5) with one global
toggle that also sets the engine's case sex. Stack: Vite, React, strict TS, Zustand, imperative
Three.js engine (Dental Scope architecture). Deploy to Vercel at the end. Phone probe out of
scope. Acquire, Measure, Read come after the milestone.

Phases (stop after each for Yoseph's review): 1 survey+plan ✅ · 2 stage, bed, Foley bag, male
body, orbit camera, region hotspots with fly-to · 3 male alignment with measurements · 4 probe
and live image · 5 dive-in (translucent window, Isolate, Real view, engine-tissue cut) · 6 case
presets and Edit case drawer · 7 female body (load, fill gaps, align, global toggle).
Milestone: all six views reachable from the bedside, with the dive-in, for both sexes.

## Decisions
Yoseph's:
- New app on top of Yuriy's engine; the old UI is scrapped entirely; old repo rules don't bind.
- Engine loaded unchanged in a Web Worker; coarse while moving, fine when settled. Engine
  changes only after asking Yoseph.
- Remove everything not needed for the new product, keep the ultrasound concept and its
  functionality; record removals here (see "What was removed").
- Align each 3D body to the engine with one rigid placement + uniform scale matched at the skin
  of the windows; move kidney/bladder meshes still > 10 mm off; never warp the whole body;
  report offsets before/after.
- Arms: the body lies in a "mummy position". Agent's reading: arms crossed over the chest, clear
  of both flanks (confirm with Yoseph if in doubt — the alternative reading, arms straight at the
  sides, would block the flank windows).
- Licensing: decided later; don't spend effort on it now.
- handoff.md: written for the next agent, updated at the end of each phase.
Agent's (Yoseph said "do as you see fit"):
- The probe's source of truth is the engine window state `{window, u, v, rot, fan, rock,
  press}`. Dragging: raycast on mesh skin → body frame → solve (u, v) on the region's window →
  clamp → `TTE.pose`; the 3D probe is drawn on the mesh skin along the engine's beam. Why: scoring,
  the calibrated canonical states and SPEC's rules keep working; the image always starts at the
  engine's own skin; a sex switch keeps (window, state) and only changes the body transform.
- Regions = the engine's windows (`ruq`, `luq`, `pelvis`); a new region = a new window + views.
- In the dive-in, ribs, bladder, Foley balloon and catheter are drawn from geometry generated
  from the engine (contouring `Anatomy.classify` / `Renal.bladder()`), because BodyParts3D ribs
  cannot match the engine's ribs (the image's rib shadows would contradict them) and the bladder
  and kidney sizes change with the case. Kidney meshes: BodyParts3D fitted to the engine's
  kidney frame and scaled along the long axis to the case length (per-organ, not a body warp).
- `js/` and `tools/` stay where they are (tools resolve `../js`); a small Vite plugin will serve
  and copy `js/*.js` for the worker.
- Kept beyond Yoseph's keep-list: `tools/aorta.js` (engine anatomy rule), `tools/tte-sheet.js` +
  `tools/sheet.py` (render the reference contact sheets). Deleted `tools/regress.js` (compares
  with sibling apps that are not here).
- Bed, Foley bag and probe procedural in Three.js (licence-clean downloadable models need a
  Sketchfab login; the probe face must match the engine's R 60 mm / 65° anyway).

## Engine facts the app depends on (measured in Phase 1)
- Load order: vec, anatomy, body, gastric, abdomen, echo, tte, windows, renal, bladder, views,
  canonical, fluid, coach. No DOM anywhere; each file attaches to `window` or `globalThis`, so
  `importScripts` in a classic worker works.
- Body frame: mm, +X patient left, +Y anterior, +Z cranial, origin mitral annulus; midline x −12;
  xiphoid z −62; body ends at the pubis z −412. The engine's skin is an elliptic cylinder: half
  width 160 mm, half depth 118 mm tapering to 90 between z −220 and −380, round at the back.
- Windows (`js/windows.js`): `ruq` right flank (phi0 −90°, u −55..40 arc mm, v −270..−150),
  `luq` left flank (phi0 115°, u −40..40, v −250..−130), `pelvis` suprapubic (u = x −62..38,
  v = z −395..−330, press 0..40). Probe curvilinear R 60 mm, fov 65°.
- `TTE.pose(win, state)` → `{tip, apex, n, L, N, Nc, i, t, ...}` or null off the torso.
  Image: `Echo.raster(pose, depthMM, px, {bins, step})` + `Echo.shade(r)`. App scheme: coarse
  px = D/130 (bins 91, step 1.6); settled px = max(0.5, D/300) (bins 161, step 1); detail 2x then
  4x via `rasterBegin` / `rasterRows` / `rasterRefineRows` / `shadeRows` (keepBins, noiseGrid F),
  4x only if 2x took < 500 ms. Labels `Echo.labels(r, 0.8)`, outline `Echo.outline(r, 40)`,
  indicator dot on screen left (abdominal). Depth scale: ticks each cm from the skin (R).
  The original drawing code is in `bfdf5bf:js/app.js` lines 42–175 if needed for reference.
- Timings (2-core Linux VM, Node 22, raster + shade): coarse 80–120 ms, settled ~290 ms, 2x
  ~1.0 s, 4x ~2.0 s; a 150×150 `Anatomy.classify` grid for the cut plane ~25 ms.
- Engine organ positions: right kidney centre (−98, −58, −175), left (52, −68, −160), long axis
  right (0.36, −0.15, 0.92); bladder centre (−12, 18, −368) for the default full case. Default
  case sex is 'f'.
- Six views and canonical states: `SPEC.md` §4 / `js/canonical.js` (`TEE.CANON`).

## Anatomy data (Phase 1 survey)
- Male BodyParts3D 4.0 has everything needed: skin, ribs, sternum, costal cartilages,
  vertebrae, hip bones, sacrum, liver, spleen, kidneys, bladder, prostate, seminal vesicles,
  bowel, abdominal aorta, IVC, diaphragm, psoas. Its arms hang at the sides (skin 667 mm wide) —
  must be posed for the mummy position (arms over the chest).
- Female HRA v1.5 (read from female-atlas's catalogue): has skin (arms already away from the
  body), C1–T12, L1–**L6** (six lumbar vertebrae — a variant), sacrum, coccyx, hip bones,
  femurs, liver, spleen, kidneys, bladder, uterus, ovaries, bowel, rectum, aorta, IVC. Missing:
  ribs, sternum, costal cartilages, diaphragm, psoas, stomach, lungs (hila only). Fill from
  BodyParts3D fitted to her T1–T12 and mark as derived.
- Rough sizes (bounding boxes, metres Y-up, from female-atlas catalogues): male kidneys ~121 mm
  apart centre to centre vs the engine's 150 mm — alignment in Phase 3 will quantify.

## How to run (now)
- `node tools/verify.js` — every engine check (~25 s). Expect "all views pass (2 warnings)".
- `node tools/test-coach.js` — Acquire/Measure text and arithmetic (73 checks).
- `node tools/engine-lock.js` — fails if any `js/` file changed (LF-normalised hashes).
- `node tools/trace.js part=kidney side=right` / `part=bladder` — numeric traces (all parts take
  minutes). `node tools/aorta.js win=ruq` — the aorta-beside-the-spine rule (slow grid).
- `node tools/calibrate.js`, `node tools/case.js px=1` — regenerate `canonical.js` / `bladder.js`
  (only after an agreed engine change).
- No app, dev server or alignment test yet (Phase 2/3).

## What was removed (restore with `git checkout bfdf5bf -- <path>`)
All in commit `5841406` "Remove the old app; keep the engine and its proofs".
- Old interface: `index.html`, `styles.css`, `js/app.js`, `js/modes.js`, `js/torsoui.js`,
  `js/profile.js`, `js/feedback.js`, `js/preview.js` (unused since v0.3), `js/scene3d.js`
  (unused since v0.3).
- Phone probe: `probe.html`, `js/probepage.js`, `js/motion.js`, `js/link.js`, `js/qr.js`.
- Publishing: `dist/` (the obfuscated build), `netlify.toml`, `tools/build.js`.
- Tools for the above: `tools/check.js`, `compare.js`, `shot-body.js`, `test-modes.js`,
  `test-phone.js`, `test-link.js`, `test-qr.js`, `test-motion.js`, `mini-broker.js`,
  `tools/regress.js`.
- `tools/verify.js`: the "STALE PUBLISH" dist/ freshness block (end of file) — removed lines are
  in `git show 5841406 -- tools/verify.js`.
- Moved, not deleted, to `docs/legacy/`: CLAUDE.md → `CLAUDE-original.md`, HANDOFF.md →
  `HANDOFF-original.md`, STATUS.md, DECISIONS.md, PUBLISHING.md, README.md,
  FAST-PASSOFF-flank-footprint.md, and the four v0.1 reference PNGs.
- Still present but now dead: the `RENAL_BUNDLE` branch and the WebSocket/crypto context in
  `tools/load.js` (served the deleted build and phone tests). Harmless; left untouched.

## Known problems, risks, traps
- TRAP: line endings. The Windows checkout is CRLF and the repo LF; from the Linux VM every file
  looked modified. Fixed with `.gitattributes` (`* text=auto eol=lf`) in `fb13487`. Never commit
  without checking `git status` is sane; engine-lock hashes LF-normalised text.
- TRAP: git identity in the VM was unset; set repo-local to Yoseph <yosephsarab@gmail.com>.
  The VM cannot push (no GitHub credentials); Yoseph pushes from Windows.
- TRAP: humanatlas.io (HRA CDN and lod) is blocked from both the VM and the cloud container;
  GitHub works. Use female-atlas's processed female data, or ask Yoseph to download the source
  GLB on Windows: https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.5/assets/3d-vh-f-united.glb
- The linked VM is small (2 cores, 3 GB RAM): heavy asset processing and Playwright WebGL may
  be better in the cloud container (Chromium preinstalled there). Test in Phase 2.
- RISK: the engine's skin is round at the back; a real supine body is flat on the mattress. The
  left window (phi0 115°, posterior axillary line) will clip into the bed; plan: let the mattress
  dip visually under the probe, accept the skin gap, measure it in Phase 3.
- RISK: engine ribs ≠ anatomical ribs (decision above: engine-generated ribs in the dive-in).
- RISK: a public deploy serves Yuriy's engine as readable source; the old build obfuscated it.
  Decide before Vercel (minify the worker bundle and/or password-protect). Licensing deferred.

## Open questions for Yoseph
- Confirm "mummy position" = arms crossed over the chest.

## Next, in order (Phase 2 — after Yoseph's review)
1. Branch `phase-2-stage`. Scaffold Vite + React + strict TS + Zustand + Three.js, copying the
   structure of Dental Scope (`src/engine`, `src/state`, `src/ui`), with a Vite plugin serving
   `js/*.js` at `/engine/` (dev) and copying it into the build.
2. Studio stage (light floor, soft lighting), procedural hospital bed, Foley bag on the rail.
3. Male body: fetch BodyParts3D (Dental Scope's `tools/pipeline/fetch_bodyparts3d.mjs`), convert
   only what the engine models to compressed GLB (meshopt), pose the arms (mummy), lay supine on
   the bed. Stage loading: bed + skin first, region organs on selection.
4. Orbit camera, three region hotspots (right flank, left flank, suprapubic) with fly-to.
5. Playwright screenshots of fixed camera states (check WebGL works in the VM; else cloud).
6. Update SOURCES.md and this file; stop for review.
