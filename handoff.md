# Handoff — yoseph-renal

Last updated: 1 Oct 2026, end of Phase 2 (stage and body). Branch `phase-2-stage`
(on top of `phase-1-cleanup`). Waiting for Yoseph's review before Phase 3.

## Reading order for a new agent
1. `handoff.md` (this file)  2. `CLAUDE.md` (rules)  3. `SOURCES.md`  4. `SPEC.md` (clinical
reference)  5. code: `src/engine/Engine.ts`, `src/engine/body.ts` (frames!), `src/anatomy/regions.ts`,
`tools/pipeline/build_body.py`; engine side: `tools/load.js`, `js/tte.js`, `js/echo.js`,
`js/windows.js`, `js/views.js` + `js/canonical.js`, `js/renal.js`.
Old repo docs, for engine background only: `docs/legacy/` (start with `CLAUDE-original.md`).

## Where things stand
Works (seen in screenshots, `docs/shots/phase-2/`):
- Light studio stage, procedural hospital bed (lowered side rails), Foley drainage bag on the
  patient's right rail with the catheter running to the patient.
- Male body (BodyParts3D 3.0) supine on the mattress, arms folded over the chest ("mummy
  position"), skin on. Orbit camera (drag/wheel/pinch), reduced-motion aware.
- Three region hotspots on the skin (right flank = engine window `ruq`, left flank = `luq`,
  suprapubic = `pelvis`) with labels; click a hotspot / a region in the panel / keys 1-3 to fly
  in; 0/Esc/B back to the bedside. The active region keeps its ring.
- Staged loading: bed + skin first; skeleton and organ groups load on region entry (or when
  their layer is switched on). Systems panel: Skin / Skeleton / Organs (S/K/O).
- Layout: desktop, tablet (touch), 390 px phone (regions become a bottom chip bar, Systems a
  dropdown); no horizontal page scroll in any tested state.
- Engine untouched: `verify.js` all views pass (2 known warnings), `test-coach.js` 73/73,
  `engine-lock.js` unchanged.
Not yet: alignment to the engine (Phase 3), probe and image (4), dive-in (5), case presets
(6), female body (7). The Foley bag always shows a catheter and 35 % fill for now.

## Decisions (Y = Yoseph, A = agent)
- Y: new app on top of Yuriy's engine; the old UI scrapped; old repo rules don't bind.
- Y: engine loaded unchanged, in a Web Worker; coarse while moving, fine when settled; engine
  changes only after asking Yoseph.
- Y: remove what the new product doesn't need, keep the ultrasound concept; record removals
  (below).
- Y: align each 3D body to the engine with one rigid placement + uniform scale at the window
  skin; move kidney/bladder meshes still > 10 mm off; never warp the whole body; report offsets.
- Y: the patient lies in the "mummy position" = arms crossed over the chest (confirmed).
- Y: licensing decided later. handoff.md is for the next agent, updated each phase.
- A: the probe's truth is the engine window state `{window, u, v, rot, fan, rock, press}`; the
  3D probe is drawn from it (raycast on mesh skin → body frame → (u, v) → `TTE.pose`).
- A: regions = engine windows; a new region = a new window + views + an entry in regions.ts.
- A: in the dive-in, ribs, bladder, Foley balloon and catheter are drawn from engine-generated
  geometry (mesh ribs can't match the engine's rib shadows; bladder/kidney size follow the case).
- A: male source is **BodyParts3D 3.0** (STL mirror on GitHub), not 4.0: BP3D 4.x is not
  reachable (dbarchive/Zenodo blocked) and female-atlas's 4.0 export has no whole liver.
- A: bed, bag, catheter (and later the probe) are procedural — no licence-encumbered assets.
- A: frames. body RAS (manifest/GLBs) = metres, +X patient right, +Y anterior, +Z superior.
  World = (-x, y, -z) + offset: bed along Z, head at -Z, anterior up, patient's right at -X
  (`src/engine/body.ts`). BodyParts3D source = mm, +X left, -Y anterior, +Z up → RAS by 180°
  about Z. The engine's body frame is +X left, +Y anterior, +Z cranial (left-handed!): engine →
  RAS is (-x, y, z)/1000 plus the Phase-3 placement — note the reflection.
- A: region camera directions are fixed in body RAS (`regions.ts frame.dir`), from slightly
  toward the feet so the folded arms are behind the window, not in front of it.
- A: work location. The linked Windows folder is the repo; building/testing happens in a Linux
  workspace and source files are copied back (VM is 2 cores / 3 GB, no WebGL, and a Linux
  `npm install` would put Linux native binaries into the Windows `node_modules`).

## How to run
- `npm install` (on Windows, in the repo), `npm run dev` → http://localhost:5173.
- `npm test` (vitest: visibility resolver, regions), `npm run build` (tsc + vite → dist/).
- `npm run shots` (after build): ten fixed states → `.checks/shots/*.png`; fails on page or
  console errors or horizontal scroll. Needs Chromium: set `CHROMIUM=/path/to/chrome` or
  `PLAYWRIGHT_BROWSERS_PATH`. Uses reduced motion so camera moves jump (SwiftShader is slow).
  ~15-25 s per state headless without a GPU; run with `only=a,b` to batch.
- Engine: `node tools/verify.js` (expect "all views pass (2 warnings)"), `node tools/test-coach.js`,
  `node tools/engine-lock.js`. `npm run engine:verify` runs verify + lock.
- Assets (Python 3 + `pip install -r tools/pipeline/requirements.txt`, Node deps installed):
  `npm run assets:fetch` → `npm run assets:build` → `npm run assets:compress` (~20 s + ~10 s).
  Output `public/models/male/{skin,skeleton,abdomen,pelvis}.glb` + `manifest.json` (parts,
  groups, region→groups/isolate lists, skin anchors, pose report).
- The engine worker does not exist yet (Phase 4): plan = classic Worker, `importScripts` of
  `js/*.js` in `tools/load.js` DEFAULT order, served at `/engine/` by a small Vite plugin.

## Alignment numbers
None yet (Phase 3). Rough Phase-1 comparison: male kidneys 121 mm apart centre to centre vs
the engine's 150 mm; skin half-width at the right window 125 mm (mesh) vs 160 mm (engine).

## What was removed (restore with `git checkout bfdf5bf -- <path>`)
All in commit `5841406` "Remove the old app; keep the engine and its proofs".
- Old interface: `index.html` (the old one; a new Vite `index.html` exists since Phase 2),
  `styles.css`, `js/app.js`, `js/modes.js`, `js/torsoui.js`, `js/profile.js`, `js/feedback.js`,
  `js/preview.js` (unused since v0.3), `js/scene3d.js` (unused since v0.3).
- Phone probe: `probe.html`, `js/probepage.js`, `js/motion.js`, `js/link.js`, `js/qr.js`.
- Publishing: `dist/` (the obfuscated build; `dist/` is now Vite's output, git-ignored),
  `netlify.toml`, `tools/build.js`.
- Tools for the above: `tools/check.js`, `compare.js`, `shot-body.js`, `test-modes.js`,
  `test-phone.js`, `test-link.js`, `test-qr.js`, `test-motion.js`, `mini-broker.js`, `regress.js`.
- `tools/verify.js`: the "STALE PUBLISH" dist/ block — `git show 5841406 -- tools/verify.js`.
- Moved to `docs/legacy/`: old CLAUDE.md (`CLAUDE-original.md`), HANDOFF.md
  (`HANDOFF-original.md`), STATUS.md, DECISIONS.md, PUBLISHING.md, README.md,
  FAST-PASSOFF-flank-footprint.md, the four v0.1 reference PNGs.
- Dead but kept: the `RENAL_BUNDLE` branch and WebSocket/crypto context in `tools/load.js`.

## Known problems, traps
- TRAP (fixed): `"type": "module"` broke every CommonJS engine tool → `tools/package.json`
  with `"type": "commonjs"`. Don't delete it.
- TRAP (fixed): Windows checkout CRLF vs repo LF → `.gitattributes` (`* text=auto eol=lf`).
- TRAP: git in the VM has repo-local identity Yoseph <yosephsarab@gmail.com>; the VM cannot
  push — Yoseph pushes from Windows.
- TRAP: humanatlas.io, dbarchive.biosciencedbc.jp and zenodo.org are blocked from the agent's
  network; GitHub works.
- TRAP: gltf-transform's `normals()` unwelds meshes into flat shading and made the GLBs grow;
  smooth normals are written by trimesh instead (`include_normals=True`).
- TRAP: posing the skin — the BodyParts3D trunk wall under the hanging arms is full of
  creased, folded triangles. The pipeline segments the arm by the air gap per height band +
  connectivity (keeping every arm-like piece; the decimated arm splits along a seam), keeps
  the trunk below the armpit untouched, and irons the uncovered wall with feathered Laplacian
  smoothing. Residual cosmetic dents/spikes remain at both armpits and the lateral chest
  (visible in close-ups, not at the windows).
- Visual: the BodyParts3D penis hangs as in standing; the catheter is drawn onto it — fine
  from a distance, crude up close.
- Performance unknown on a real GPU (only SwiftShader seen). Scene ≈ 140k skin tris +
  ~200k skeleton/organs when loaded, one shadow-casting light.
- Phone: hotspot labels can overlap at the bedside zoom.

## Open questions for Yoseph
- Is the overall look close enough to the Human Atlas feel, or should it be lighter/cooler?
- OK that the male body is BodyParts3D 3.0 (all needed parts) rather than 4.0?

## Next, in order (Phase 3 — male alignment, after review)
1. Branch `phase-3-align`. Write `tools/align.mjs` (Node, CommonJS-free or `.mjs`) that loads
   the engine with `tools/load.js` (via createRequire) and the male manifest/GLBs, samples the
   engine skin at each window (`Body.surface(u, v, W)` over the window's u/v grid) and the mesh
   skin along the same rays, and fits one rigid transform + uniform scale (least squares on
   skin points of the three windows, weighted to the window centres).
2. Report before/after: organ centres (kidneys, bladder, liver, spleen), kidney long axes
   (angle), skin height at each window (mm along the normal). Fail any organ > 10 mm.
3. Move the kidney and bladder meshes (only those still > 10 mm off) to the engine's position
   and orientation (`Renal.kidney(side)`: c, eL/eM/eA; `Renal.bladder()`); record per-organ
   offsets in the manifest (or a sidecar `alignment.json`) — never warp the body.
4. Apply the fitted transform in `body.ts` (engine → body RAS → world), place hotspots at the
   engine's window centres (`TTE.pose(win, home).surf`) projected onto the mesh skin.
5. Vitest for the transform math; screenshots; update this file; stop for review.
