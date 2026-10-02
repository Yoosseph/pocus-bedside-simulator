# Handoff — yoseph-renal

Last updated: 2 Oct 2026: phases 1-3, Phase 7 first pass (female body), the Foley toggle, the
reset button and the modesty gown. Everything is on `main`; Yoseph works on `main` only (no
phase branches). Waiting for Yoseph's review.

## Reading order for a new agent
1. `handoff.md` (this file)  2. `CLAUDE.md` (rules)  3. `SOURCES.md`  4. `SPEC.md` (clinical
reference)  5. code: `src/engine/Engine.ts`, `src/engine/anatomy.ts` (layer shader),
`src/anatomy/layers.ts` + `regions.ts`, `src/ultrasound/{controller,engine.worker,alignment,fit,organs}.ts`,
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
- Dragging (Phase 3 pass): the probe is placed under the pointer in the pointer event itself
  (the last frame's pose carried rigidly to the new skin point), so it tracks the hand at the
  display rate; the image follows through one worker round trip per step (`drag` = locate +
  coarse frame). Any probe move aborts a running 2x/4x detail pass at once — before, a move
  waited behind the 4x pass (measured: 871 ms → 99 ms, `npm run perf:worker`). Past the
  window's edge the probe stops at the edge instead of following the pointer.
- Render cost: hidden parts are dropped in the vertex shader instead of `discard` (keeps the
  GPU's early depth test); only layers being cut compile the cut-away `discard` (define
  ANATOMY_CUT); layers draw outer → inner; the grain's fine octaves fade with pixel size;
  pixel ratio drops to ~60 % while anything moves (full + AO when still). Not measurable on
  SwiftShader (15 s/frame at 480×320, vertex-bound) — needs a real-GPU check.
- Alignment (Phase 3): ICP fit of the engine body to the mesh skin at the three windows
  (+ xiphoid/symphysis at low weight), then the kidneys and bladder moved to where the engine
  images them (rigid + uniform scale), shifted with each window's mean skin offset so the 3D
  scan plane cuts the 3D organ where the screen shows it. `npm run align` prints the report;
  it runs in `npm test` and fails over 10 mm.
- The trunk's skin is split from the arms' skin (pipeline): raycasts for the probe and the fit
  ignore the arms; hiding the near arm hides its skin too.
- Bed plastics and linen warm off-white (`#c9bda9`, `#d8ccb8`) against the cool backdrop.
- Foley kit: a show/hide row ("Equipment → Foley catheter") in the Layers panel (`?foley=1`
  opens with it on). It sets the engine case's Foley, so the balloon shows in the bladder image
  too; Reset (layers) and Reset view take it out.
  the catheter enters the urethral meatus (male: glans tip; female: from the bladder neck along
  the urethra's line to the vulva) — pipeline landmarks `meatus`, `meatusDir`.
- Modesty gown (on by default; Layers panel → Equipment → Gown): a cloth drape from the belt
  line (iliac crests) to past the feet, hanging over the mattress sides; folded down to just
  above the pubic symphysis in the suprapubic region. While it is on, the external genitalia
  and pubic hair are not drawn at all (`GENITAL` in `src/state/visibility.ts`), parts under the
  cloth are not named on hover/click, and covered region markers sit on the cloth. The Foley
  catheter runs under it. Reset and Reset view put it back on. `src/engine/drape.ts`.
  Reason (Yoseph): the app may be used by or in front of minors.
- Reset view (bottom left, H / Home): bedside camera, default layers, nothing selected.
- Female body (Phase 7, first pass; `?sex=female` or the Male/Female toggle, which restarts the
  3D engine and the ultrasound worker with `sex: 'f'` — the image shows the uterus):
  HRA united-female v1.5 (her skin, breasts, organs, heart, lungs, her vertebrae, pelvis and leg
  bones, main vessels) + BodyParts3D parts HRA lacks (all muscles, ribs, sternum, costal
  cartilages, shoulder girdle and arm bones, intervertebral disks, limb/trunk-wall vessels and
  nerves, stomach, oesophagus, adrenals) warped into her by a thin-plate spline
  (`tools/pipeline/female.mjs`). Her arms are lowered from the HRA pose to her sides (upper arm
  ~12° from vertical: her chest/hips stop it closer). 2282 parts, ~29 MB.
- Each region opens on its target view: right flank → rk-long ★★★, left → lk-long ★★★,
  suprapubic → bl-trans ★★★ (seen).
- Layout: desktop, tablet, 390 px phone; no horizontal scroll in tested states.
- Engine untouched: `verify.js` all views pass (2 known warnings), `test-coach.js` 73/73,
  `engine-lock.js` unchanged (14 files). `npm test` 12 tests (incl. alignment), `tsc` clean,
  build OK, 12 screenshot states OK (`docs/shots/phase-3/`).
Not yet: two-finger twist, engine-generated ribs/bladder in the 3D cut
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
- A: engine → RAS map: axes (-x, y, z)/1000, then one similarity. Start: Horn fit on kidney
  centres, xiphoid, symphysis; final: ICP on the windows' skin (`fit.ts`), run in the browser
  when the skin and the engine are in (the same code runs in `align.node.test.ts`).
- A (female): HRA has only 16 muscles and no ribs, sternum, shoulder/arm bones, so the brief's
  "fill her missing bones from BodyParts3D" became: fill everything HRA lacks from BodyParts3D,
  warped into her body (smooth 3D thin-plate spline through ~1000 correspondences: spine C3→
  sacrum by arc length — she has 6 lumbar vertebrae — pelvis/knee/ankle bone points, rings of
  skin points around trunk/legs/arms/head; her breasts bridged so his chest muscles go on her
  chest wall). Then every donor vertex is kept ≥3 mm under her skin (smooth push field, then
  exact). Folds checked: 1 of 24k sampled donor vertices with det J ≤ 0.05.
- A: organ moves keep the organ inside the skin (`insideShift`; inside/outside by ray parity
  through the whole skin, a shell's two surfaces counting once — the male skin is a ~2 mm
  shell and neither source's winding is consistently outward). Organs move as groups
  (`manifest.groups`: her kidney with its inner parts, her bladder's pieces).
- A: organs the engine images are moved to the engine, not the other way round: kidneys
  (centre, long axis, hilum side; scaled to the case length) and bladder (centre; scaled to
  the case volume) — `organs.ts`, applied by rewriting the part's vertices in the merged layer
  (`Anatomy.movePart`, BVH refitted). Each organ also carries its window's mean skin offset.
  The renal vessels and ureters are not moved: near the hilum they no longer meet the kidney.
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
- Female assets: `node tools/pipeline/build_atlas.mjs sex=female` (~1 min; `FEMALE_DEBUG=1`
  prints the arm pose, correspondences, residuals, folds).
- Assets (Node only now): `npm run assets:fetch` (sparse checkout of female-atlas
  `public/models` into `tools/pipeline/raw/atlas`, git-ignored) → `npm run assets:build`
  → `public/models/male/{skin,muscles,arteries,veins,nerves,organs,skeleton}.glb` (meshopt,
  ~24 MB total) + `manifest.json` (parts with layer/style/fibre/arm flags, landmarks, regions
  with targets and isolate lists).

## Alignment numbers (`npm run align`, male, default case)
- Similarity scale 0.932 (engine → body), 8 ICP rounds.
- Skin, engine vs mesh along the engine normal (mean / spread around the mean / max):
  ruq +7.0 / 4.0 / 12.9 mm, luq +8.8 / 4.2 / 13.3 mm, pelvis −4.7 / 2.3 / 8.3 mm
  (before the fit: ruq 8.5 rms, luq 18.7 rms, pelvis 6.3 rms). The mean is carried by the
  probe snapping to the skin and by the organ shift; the spread is the real shape mismatch.
- Bony landmarks after the fit: xiphoid tip 38 mm, symphysis top 45 mm (low weight on purpose;
  the bodies' proportions differ — the engine's pubis in the suprapubic image is not where
  the 3D pubis is).
- Organ moves (offset before, rotation, scale): right kidney 32 mm, 25°, 0.97; left kidney
  17 mm, 29°, 0.95; bladder 54 mm, —, 1.36 (case "full"). After: 0 mm by construction.

Female (`npm run align`): scale 1.041; skin mean/spread: ruq +6.0/7.3 mm, luq +10.1/8.3,
pelvis −4.8/5.9 (spread larger than his: her flanks are softer-shaped than the engine body);
xiphoid 38 mm, symphysis 37 mm. Organ moves: right kidney 18 mm, 22°, ×1.04; left kidney
34 mm, 17°, ×0.86; bladder 40 mm, ×1.82 (her HRA bladder is nearly empty, the case is "full").
After: 0 mm, nothing needed pushing back inside.

## What was removed (restore with `git checkout <commit> -- <path>`)
Phase 1, commit `57f91d3` "Remove the old app; keep the engine and its proofs" (restore from
`bfdf5bf`):
- Old interface: old `index.html`, `styles.css`, `js/app.js`, `js/modes.js`, `js/torsoui.js`,
  `js/profile.js`, `js/feedback.js`, `js/preview.js`, `js/scene3d.js`.
- Phone probe: `probe.html`, `js/probepage.js`, `js/motion.js`, `js/link.js`, `js/qr.js`.
- Publishing: old `dist/`, `netlify.toml`, `tools/build.js`.
- Tools for the above: `tools/check.js`, `compare.js`, `shot-body.js`, `test-modes.js`,
  `test-phone.js`, `test-link.js`, `test-qr.js`, `test-motion.js`, `mini-broker.js`, `regress.js`.
- `tools/verify.js`: the "STALE PUBLISH" dist/ block — `git show 57f91d3 -- tools/verify.js`.
- Moved to `docs/legacy/`: old CLAUDE.md, HANDOFF.md, STATUS.md, DECISIONS.md, PUBLISHING.md,
  README.md, FAST-PASSOFF-flank-footprint.md, four v0.1 reference PNGs.
Phase 3: nothing removed. `tools/perf-drag.mjs` was written and dropped before commit
(SwiftShader cannot time the 3D scene).
Phase 2 rework (restore from `3c3b88b`):
- BodyParts3D 3.0 pipeline: `tools/pipeline/build_body.py`, `compress.mjs`,
  `fetch_bodyparts3d.mjs`, `fma_ids.txt`, `requirements.txt` (Python/trimesh; posed arms folded).
- Old models `public/models/male/abdomen.glb`, `pelvis.glb` (old skin/skeleton GLBs replaced).
- `src/engine/body.ts` (old group loader + frames) and `src/engine/materials.ts`.
- Old phase-2 screenshots (the arms-crossed set).
- Dead but kept: the `RENAL_BUNDLE` branch and WebSocket/crypto context in `tools/load.js`.

## Known problems, traps
- TRAP: `tools/package.json` (`"type": "commonjs"`) keeps engine tools working. Don't delete.
- TRAP: `.gitattributes` (`* text=auto eol=lf`) — Windows CRLF otherwise marks every file.
- TRAP: the VM cannot push; Yoseph pushes from Windows. History was rewritten on 2 Oct 2026 to
  drop the Claude co-author trailers (hashes in this file are the new ones); don't add
  Co-Authored-By / Claude-Session lines to commits. humanatlas.io, dbarchive and Zenodo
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
- TRAP (fixed): `Probe.setFrame` composes the image's own pose into `scan.matrix`; anything
  that re-places the scan plane must start from that matrix (Engine keeps it in `framePose`),
  not from the bare engine → world map — that drew the fan metres away.
- TRAP: the source skin is one surface with the arms; `build_atlas.mjs` splits the arms off
  by nearest muscle. Any skin raycast must use the trunk part only (`Engine.firstSkinHit`).
- TRAP: worker messages run one at a time; a detail pass only stops for a newer `frame` or
  `drag` (frameGen). A new probe-moving request type must bump frameGen too.
- Left and right flank: the probe handle points down toward the mattress (the posterior
  axillary approach of the canonical views); the probe may dip into the mattress.
- BodyParts3D ribs don't match the engine's rib shadows (planned: engine ribs in the cut).
- Phone: hotspot labels can overlap at the bedside. Two-finger twist not done.
- Performance only seen on SwiftShader; ~2.3 M triangles. Layers load in `LOAD_ORDER`
  (skin/organs/skeleton first); consider LOD/decimation for low-end tablets.
- Untracked `Claude outputs/` folder in the repo is not ours — left alone.

- Female: donor finger/hand parts poke out of her hands (her HRA hand pose differs from his;
  the under-skin pass only reaches 4 cm). Her arm skin near the armpit is blended, not
  modelled. The donor renal/aortic vessels are dropped (hers are used); a few donor vessels
  may end short of hers. Her heart chambers are styled as heart (HRA chambers are walls).
- Female engine: `Renal.setCase({sex: 'f'})` changes the pelvis (uterus); the kidneys and the
  engine body are the same as the male's.

## Open questions for Yoseph
- Is the look now close enough to Human Atlas? Colour palette lives in `src/engine/styles.ts`.
- Peel order (skin → muscles → vessels/nerves → organs → skeleton): right for the flanks?

## Next, in order (after review)
1. Measure the scene on a real GPU (Chrome performance panel, a drag on each flank) — the
   render-side changes are unmeasured. If still heavy: per-layer LOD or decimating
   muscles (8.9 MB), and skipping layers fully hidden by the cut.
2. Female polish: hands (re-pose her hands or drop the donor hand parts), armpit skin, check
   the Foley route on her in the 3D view, female shots on tablet/phone.
3. Phase 4 leftovers: two-finger twist, engine-generated ribs in the cut, keep the probe out
   of the mattress, move the renal vessels/ureter with the kidney (or hide them near it).
4. Phase 5 dive-in, 6 case presets (call `align()`/`moveOrgans()` again on a case change —
   kidney length and bladder volume follow the case), 7 female body.
