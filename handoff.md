# Handoff — yoseph-renal

Last updated: 1 Oct 2026, Phase 2 rework ("Human Atlas" body + early probe/image). Branch
`phase-2-stage` (on top of `phase-1-cleanup`). Waiting for Yoseph's review before Phase 3.

## Reading order for a new agent
1. `handoff.md` (this file)  2. `CLAUDE.md` (rules)  3. `SOURCES.md`  4. `SPEC.md` (clinical
reference)  5. code: `src/engine/Engine.ts`, `src/engine/anatomy.ts` (layer shader),
`src/anatomy/layers.ts` + `regions.ts`, `src/ultrasound/{controller,engine.worker,alignment}.ts`,
`tools/pipeline/build_atlas.mjs`; engine side: `tools/load.js`, `js/tte.js`, `js/echo.js`,
`js/windows.js`, `js/views.js` + `js/canonical.js`, `js/renal.js`.
Old repo docs, for engine background only: `docs/legacy/` (start with `CLAUDE-original.md`).

## Where things stand
Works (seen in screenshots, `docs/shots/phase-2/`):
- Studio stage (Human-Atlas lighting, ACES, RoomEnvironment, ringed platform, real contact
  shadow rendered from below and multiplied into floor/platform; GTAO when the camera is still,
  off with `?quality=low`/mobile/`?gtao=0`). ICU bed rebuilt: sectioned fabric mattress,
  column base with casters, extruded head/foot boards with a display, lowered split rails, Foley
  kit on the right rail.
- Male body from BodyParts3D 4.0 (via female-atlas's processed copy), ~2.3 M triangles in 7
  layers: skin, muscles, arteries, veins, nerves, organs, skeleton. Arms neutral at the sides
  ("soldier" position — source pose). **Skin is off by default**; toggle per layer in the Layers
  panel. One merged mesh per layer, per-part colour/roughness/fibre in data textures, tissue
  shader (fibre grain, edge darkening, highlight, darker back faces).
- Inspection = peel, not explode. Entering a region flies the camera in, hides the near arm and
  cuts the outer layers away in a sphere that follows the probe. `p`/`P` peel/restore one more
  layer (depth 0-4), `i` isolate the region's parts. Hover tooltip + click-select of any part.
- Probe + image (early Phase 4): procedural curvilinear probe with indicator ridge, snapped to
  the skin, textured scan-plane fan. The engine runs unchanged in a classic Web Worker
  (`importScripts` of `/engine/*.js`; Vite plugin serves `js/` in dev and copies it to
  `dist/engine/`). Coarse frames while moving, settled, then 2x (and 4x if 2x < 500 ms);
  latest-wins. Dark ultrasound panel (452 px, phone bottom sheet) drawn the way the original app
  drew it: sector, depth scale, indicator dot, labels, nearest view + stars, freeze.
  Controls: drag the probe on the skin, wheel over probe = rotate, tilt pad (fan/rock), rotate
  knob, press slider; keys arrows / Q E / W S / A D / Z X / [ ] / F or space / R.
- Each region opens on its target view: right flank → rk-long ★★★, left → lk-long ★★★,
  suprapubic → bl-trans ★★★ (seen).
- Layout: desktop, tablet, 390 px phone; no horizontal scroll in tested states.
- Engine untouched: `verify.js` all views pass (2 known warnings), `test-coach.js` 73/73,
  `engine-lock.js` unchanged (14 files). `npm test` 11 tests, `tsc` clean, build OK.
Not yet: real alignment (Phase 3), two-finger twist, engine-generated ribs/bladder in the 3D cut
(Phase 4/5), case presets + Edit case + Foley state (6), female body (7), Vercel deploy.

## Decisions (Y = Yoseph, A = agent)
- Y: new app on top of Yuriy's engine; old UI scrapped; old repo rules don't bind.
- Y: engine loaded unchanged, in a Web Worker; coarse while moving, fine when settled; engine
  changes only after asking Yoseph.
- Y: remove what the new product doesn't need, keep the ultrasound concept; record removals.
- Y: align each body to the engine with one rigid placement + uniform scale; move kidney/bladder
  meshes still > 10 mm off; never warp the whole body; report offsets.
- Y (rework, superseding "mummy"): arms flat at the sides, neutral. Anatomy as detailed as Human
  Atlas. Default no skin, skin toggle. Remove layer by layer, no exploded view. Inspecting a
  region goes into the original renal ultrasound view. Better bed and graphics (Human Atlas +
  Dental Scope as references).
- Y: licensing later. handoff.md is for the next agent, updated each phase.
- A: male source switched from BodyParts3D 3.0 STLs to **BodyParts3D 4.0 as processed in
  JFFTokki/female-atlas** (`public/models/atlas.json` + `body-*.bin`): far more parts (muscles,
  vessels, nerves), already in a neutral supine-ready pose. Liver = its "Hepatovenous segment"
  parts. No lungs in that export.
- A: the probe's truth is the engine window state `{window, u, v, rot, fan, rock, press}`; the 3D
  probe is drawn from `TTE.pose` and mapped engine → RAS → world.
- A: rough engine → RAS map (until Phase 3): axes (-x, y, z)/1000, then a Horn quaternion
  similarity fit on kidney centres, xiphoid tip, symphysis top (`src/ultrasound/alignment.ts`).
- A: regions = engine windows (right flank `ruq`, left flank `luq`, suprapubic `pelvis`).
- A: in the dive-in, ribs, bladder, Foley balloon and catheter will come from engine-generated
  geometry (mesh ribs can't match the engine's rib shadows; sizes follow the case).
- A: frames. body RAS (manifest/GLBs) = metres, +X patient right, +Y anterior, +Z superior.
  World = (-x, y, -z) + offset: bed along Z, head at -Z. female-atlas source: +x left, +y up,
  +z anterior → R = -x, A = z, S = y. Engine body frame: mm, +x left, +y anterior, +z cranial
  (left-handed — note the reflection).
- A: work location. The linked Windows folder is the repo; builds, tests and screenshots run in
  a Linux workspace and source files are copied back (no WebGL in the VM, and a Linux
  `npm install` would put Linux native binaries into the Windows `node_modules`).

## How to run
- `npm install` (on Windows), `npm run dev` → http://localhost:5173. `?quality=low` disables AO
  and heavy passes; `?gtao=0` just AO.
- `npm test` (vitest: visibility resolver, alignment math), `npm run build`.
- `npm run shots` (after build): 12 states grouped per viewport → `.checks/shots/*.png`; fails on
  page/console errors or horizontal scroll. Needs Chromium (`CHROMIUM=` or
  `PLAYWRIGHT_BROWSERS_PATH`); `SHOT_QUERY` adds URL params; `only=a,b` to batch. Headless
  SwiftShader: the full body takes 25-100 s to load; the script waits for `engine.lastRender`
  to go quiet. Run long batches with a generous timeout.
- Engine: `node tools/verify.js`, `node tools/test-coach.js`, `node tools/engine-lock.js`.
- Assets (Node only now): `npm run assets:fetch` (sparse checkout of female-atlas
  `public/models` into `tools/pipeline/raw/atlas`, git-ignored) → `npm run assets:build`
  → `public/models/male/{skin,muscles,arteries,veins,nerves,organs,skeleton}.glb` (meshopt,
  ~24 MB total) + `manifest.json` (parts with layer/style/fibre/arm flags, landmarks, regions
  with targets and isolate lists).

## Alignment numbers (rough, pre-Phase-3)
Similarity fit scale 0.994. Residuals: kidney right 36 mm, kidney left 26 mm, xiphoid tip 41 mm,
symphysis top 33 mm. All over the 10 mm bar — Phase 3 must fix this (fit on skin at the windows,
then move kidneys/bladder).

## What was removed (restore with `git checkout <commit> -- <path>`)
Phase 1, commit `5841406` "Remove the old app; keep the engine and its proofs" (restore from
`bfdf5bf`):
- Old interface: old `index.html`, `styles.css`, `js/app.js`, `js/modes.js`, `js/torsoui.js`,
  `js/profile.js`, `js/feedback.js`, `js/preview.js`, `js/scene3d.js`.
- Phone probe: `probe.html`, `js/probepage.js`, `js/motion.js`, `js/link.js`, `js/qr.js`.
- Publishing: old `dist/`, `netlify.toml`, `tools/build.js`.
- Tools for the above: `tools/check.js`, `compare.js`, `shot-body.js`, `test-modes.js`,
  `test-phone.js`, `test-link.js`, `test-qr.js`, `test-motion.js`, `mini-broker.js`, `regress.js`.
- `tools/verify.js`: the "STALE PUBLISH" dist/ block — `git show 5841406 -- tools/verify.js`.
- Moved to `docs/legacy/`: old CLAUDE.md, HANDOFF.md, STATUS.md, DECISIONS.md, PUBLISHING.md,
  README.md, FAST-PASSOFF-flank-footprint.md, four v0.1 reference PNGs.
Phase 2 rework (restore from `cb7a827`):
- BodyParts3D 3.0 pipeline: `tools/pipeline/build_body.py`, `compress.mjs`,
  `fetch_bodyparts3d.mjs`, `fma_ids.txt`, `requirements.txt` (Python/trimesh; posed arms folded).
- Old models `public/models/male/abdomen.glb`, `pelvis.glb` (old skin/skeleton GLBs replaced).
- `src/engine/body.ts` (old group loader + frames) and `src/engine/materials.ts`.
- Old phase-2 screenshots (the arms-crossed set).
- Dead but kept: the `RENAL_BUNDLE` branch and WebSocket/crypto context in `tools/load.js`.

## Known problems, traps
- TRAP: `tools/package.json` (`"type": "commonjs"`) keeps engine tools working. Don't delete.
- TRAP: `.gitattributes` (`* text=auto eol=lf`) — Windows CRLF otherwise marks every file.
- TRAP: the VM cannot push; Yoseph pushes from Windows. humanatlas.io, dbarchive and Zenodo
  are blocked from the agent's network; GitHub works.
- TRAP: gltf-transform `normals()` unwelds meshes — normals come from the source data instead.
- TRAP (fixed): the engine worker must stay a *script*, not a module — no `import`/`export`
  in `engine.worker.ts` (types via `import('./types').X`). In `npm run dev` Vite serves it
  untransformed-to-iife, and a stray `export {}` killed the classic worker ("Starting…" forever,
  blank image). Screenshots only test `dist/`, so also check dev after touching the worker.
- TRAP (fixed): the fan CanvasTexture is recreated when the canvas changes size, otherwise
  GL_INVALID_VALUE on upload.
- TRAP: `[hidden]` loses to `display:flex` — the tooltip needs `.part-tooltip[hidden]{display:none}`.
- TRAP: contact shadow — a transparent plane vanished in the composer path; the shadow is now
  sampled in the floor shader with uv `vec2(x/w + 0.5, 0.5 - z/h)` (z mirrored).
- TRAP: framing depends on aspect at fly time; the engine re-frames on resize unless the user
  moved the camera.
- Alignment rough (above): the probe sits on the mesh skin but the image comes from the engine
  body, so the 3D cut and the image can disagree by ~3 cm.
- Left flank: the probe/fan can dip into the mattress.
- BodyParts3D ribs don't match the engine's rib shadows (planned: engine ribs in the cut).
- Phone: hotspot labels can overlap at the bedside. Two-finger twist not done.
- Performance only seen on SwiftShader; ~2.3 M triangles. Layers load in `LOAD_ORDER`
  (skin/organs/skeleton first); consider LOD/decimation for low-end tablets.
- Untracked `Claude outputs/` folder in the repo is not ours — left alone.

## Open questions for Yoseph
- Is the look now close enough to Human Atlas? Colour palette lives in `src/engine/styles.ts`.
- Peel order (skin → muscles → vessels/nerves → organs → skeleton): right for the flanks?

## Next, in order (Phase 3 — male alignment, after review)
1. Branch `phase-3-align`. `tools/align.mjs`: load the engine via `tools/load.js`, sample engine
   skin at each window grid (`Body.surface(u, v, W)`), cast the same rays on the mesh skin, fit
   rigid + uniform scale (weighted to window centres), keep landmark terms.
2. Report before/after: kidney/bladder/liver/spleen centres, kidney long-axis angles, skin
   height per window. Fail any organ > 10 mm.
3. Move kidney and bladder meshes still > 10 mm off to `Renal.kidney(side)` / `Renal.bladder()`
   pose; write `public/models/male/alignment.json`; never warp the body.
4. Replace the landmark fit in `alignment.ts` with the result; vitest; screenshots; update this
   file; stop for review. Then Phase 4 leftovers (twist, engine ribs in the cut, mattress clamp).
