# Handoff — yoseph-renal

Last updated: 10 Oct 2026 (night, Yoseph asleep): **review pass on realism and probe handling**
(see "10 Oct review pass" below): an emergency-department room replaces the white studio, an
ultrasound machine stands by the bed with the probe's cable running to it and the live image on
its monitor, the bed has its fittings, the female body has the male's hair parts, tissue looks
wetter and sharper, the probe has a grip and the scanning window is drawn on the skin. Before
that (3–4 Oct): the four other simulators fused in as scans (see "The scans"). Everything is on
`main`; Yoseph works on `main` only. Not yet measured on a real GPU. Yoseph and Yuriy will
review the final version.

## 11 Oct: Standard / High quality toggle (bottom left, next to Reset view)
- `store.quality` ('standard' | 'high'), remembered in localStorage (`bedside.quality`);
  `?quality=high` forces High. `actions.setQuality`. UI: `QualityToggle` in `src/ui/App.tsx`,
  both buttons in `.view-bar` (phone: icon + "Std / HQ").
- Standard = unchanged (moving 3D frames at the adaptive lower pixel ratio, no AO; coarse
  ultrasound image while the probe moves).
- High: the 3D loop draws moving frames like still ones (full pixel ratio, AO every frame if
  AO is on) (`Engine.loop`); the ultrasound asks for a new Quality `'live'` while moving =
  the settled raster without the detail ladder (`controller.moveQ`, worker `frame()` and
  `drag()` take it; returned as 'live' so settled-only side effects don't fire). The settled
  image + 2×/4× still follow on stop. Engine files untouched (engine-lock passes).
- Tested (SwiftShader, `?quality=low` so AO off): orbit draws 'moving' in Standard, 'still' in
  High; probe moves give coarse vs live frames; survives reload; 390 px fine; no console errors.
  Not timed on a real GPU.

## 10 Oct review pass (reviewer: mouse "funky, glitchy, slow, too restricting"; Yoseph's list)
- **Probe grip** (`src/engine/probe.ts`): a teal ribbed sleeve on the handle shows where to
  hold; its glow (back-face shell) brightens on hover and while held (`Probe.setGrip`). An
  invisible capsule round head + handle is in `probe.grab`, so a press a few mm off the plastic
  still takes it; the mattress dent uses `probe.solid` (not the capsule). Taking the probe keeps
  the pointer's screen offset from the contact point for the whole drag (`Engine.grabOffset`):
  before, grabbing the handle snapped the probe to the skin point under the pointer (cm jumps
  from oblique views — likely the "glitchy when you hold it").
- **Scanning window on the skin** (`src/engine/windowMark.ts`, `Engine.updateWindowMark`): the
  active window's whole (u, v) range sampled on the engine's skin (worker `geometry`, 15×15; the
  worker now returns each sample's grid index `i`), cast onto the mesh skin, drawn as a faint
  cyan fill and border in the patient frame (rolls with the patient). The border turns amber
  while a drag is clamped at the edge (`onDrag(clamped)`). Rebuilt on region / window / scan /
  DVT leg change and after each scan's alignment.
- **Room** (`src/engine/room.ts`, helpers `src/engine/kit.ts`): ED bay 6.6 × 6.35 m, 2.85 m
  ceiling: vinyl floor (takes the contact shadow), mint wainscot + crash rail, tiled ceiling with
  4 LED panels, headwall (gas outlets, sockets, nurse call, O2 flowmeter, suction, sharps,
  gloves, sanitiser, clock), vitals monitor on an arm, curtain track + half-drawn curtain, crash
  cart with defibrillator, counter with sink and cupboards, folded exam light. Everything static
  is merged per material (`Batch`), walls face inward only (an orbit outside sees through them),
  nothing in it casts real-time shadows. `camera.maxDistance` 9 → 6.5 (the phone's portrait framing needs ~5 m). Removed: the Human Atlas
  studio (platform + rings, `stage.ts` before this commit).
- **Ultrasound machine** (`src/engine/usMachine.ts`): procedural, brand-neutral cart on the
  patient's left at chest level (`Engine` constructor: `place(1.0, -0.5, -1.2)`): base +
  casters, tower (vents, printer, 3 probe ports), console (trackball, Freeze, knobs, 8 TGC
  sliders, keyboard, touch screen), parked phased and linear probes with cables to their ports,
  gel bottle, monitor on an arm showing the **live image** (`setImage` from `onFrame`). The
  active probe's cable runs from port 1 to the probe's stub end (`Probe.cableEnd`), lying over
  skin/gown where it crosses the bed (`Engine.cableSurface`), sagging between bed and cart;
  rebuilt when the probe moves ≥ 2 mm. No region open: the probe sits in the left holder.
  Downloaded models were checked first (Yoseph: use one if more realistic): the free ones are
  personal-use or paid licences, so procedural.
- **Bed** (`bedDetails()` in `src/engine/bed.ts`): mattress seam + handles, rail latches and
  control pads, brake/steer pedals, CPR release, backrest angle scale, bag hooks, under-deck
  tray, IV pole with saline bag (patient's left head corner), chart holder.
- **Female hair and lips** (`tools/pipeline/female_hair.mjs`, idempotent; rewrites
  `public/models/female/skin.glb` + `manifest.json`): head hair, eyebrows, pubic hair and the
  lips (style `lip`) grown from her skin (refined triangles offset along the normal, signed
  thickness so the edge dips into the skin, ears kept out by an ellipsoid). Same names/FMA
  ids/styles as the male parts (Hair of head, Eyebrow, Pubic hair, Lip), so colour, the gown
  rule (GENITAL hides pubic hair) and the containment exemption apply. Short hair like the
  male's: a long-hair version (spread on the pillow) was tried and dropped (Yoseph: "keep it
  the same hair as the male"; it is in commit 81d743b). skin.glb 1.79 → 1.97 MB. Re-runs
  dispose the replaced accessors (before, they piled up in the file).
- **Pillow** (`src/engine/pillow.ts`, built in `Engine.buildDrape` once the skin's BVH is in, in
  the body's frame): the back of the head is 6–7 cm above the sheet on both bodies; the pillow's
  top stands 2.5 cm above it and gives way under the head, hair, neck and shoulders (cast up
  from below; only what sinks > 4 mm presses it), edges round down to the sheet. Its numbers
  The probe cable lies over it.
- Male `External ear` (FJ2811) was styled `eye` (grey-white pinna): now `skin` in the manifest
  and in `build_atlas.mjs` `styleOf`.
- **Tissue** (`src/engine/anatomy.ts` `TISSUE`, `styles.ts`): MeshPhysicalMaterial with a thin
  wet clearcoat per layer, per-part shade variation (not on skin: seams), low-frequency mottling,
  stronger silhouette edge on muscle; muscle grain 0.7; hair has grain. Not measured on a GPU:
  clearcoat costs a little per fragment.
- **Camera/drag feel** (earlier the same day): interpolated + smoothed skin normal while
  dragging, drag continues off the trunk skin, mouse grabs within 2.5 cm (touch 7 cm),
  rotateSpeed 1, damping by frame time, minDistance 0.12 m.
- Tests: the screenshot servers answer `/_vercel/*` (Analytics) with an empty script.
- **Hotspot badges** (`hotspots.ts`, `app.css`): the full-name pills on every marker had to be
  stacked (eleven markers, the chest ones a few cm apart) and the stack reshuffled as the view
  turned (Yoseph: "they keep bouncing around"; an eased fixed-order stack still moved too much).
  Now each marker carries a 24 px round badge with its number (legs: RL / LL), centred on it;
  the name opens out on hover (badge, ring, or the region's row in the dock). Badges closer than
  24 px are eased apart pairwise along the line between them (continuous, no sorting). Orbit
  probe (41 small steps): largest badge move per step 3 px (the pills: 52 px flips).
- **Skin covers what is under it** (`Engine.applyVisibility`): with the skin on and no region
  open, the layers under it are not drawn at all (only eyes, teeth, lips, hair and the pinna,
  which show through openings). Fixes Yoseph's "muscles leaking out of the female body" (the
  serratus anterior showing through at her armpits, where the lowered arm's skin overlaps the
  chest skin — a re-push of the muscle in the pipeline was tried and dropped: the trunk and arm
  skins overlap there, so no in/out test is reliable) and halves the triangles drawn in that
  view (5.0 M → 2.5 M per frame on SwiftShader's count). In a region the cut-away needs them:
  they are drawn as before.
- **Lag pass** (10 Oct, measured on SwiftShader — CPU timings only, frame rate not measurable):
  draw calls at the bedside 306 → 127 (the bed merged per material, `kit.ts mergeStatic`); no
  `transmission` materials left (the catheter and the gel bottle had it: three.js then renders
  the whole scene a second time every frame); moving frames at 75 % of the pixel ratio (also on
  1× screens) with 2× MSAA, adapting down to 0.5 when the machine falls under ~45 fps and back up
  over ~75 (`Engine.adaptMoving`); GTAO samples 16+16 → 12+8 (the hitch when the camera stops);
  hovering over nothing no longer forces a full redraw on every mouse move (`setTooltip`); hover
  picks against the machine use a BVH (pointer move 4–5 ms → 1.8 ms).
- **Vite warnings**: `vite.config.ts` uses `import.meta.url` instead of `__dirname` (the native
  config loader's warning) and turns off Rolldown's `[PLUGIN_TIMINGS]` build note
  (`build.rolldownOptions.checks.bundlerTimings`).

## Product brief (what we are building — from Yoseph's original brief)
A new app built on Yuriy Bronshteyn's renal-GU POCUS ultrasound engine (`js/`, proprietary,
see `LICENSE.txt`; this is a private fork and Yuriy knows and agrees — don't publish the
engine). The product:
- A 3D adult patient lying supine on a hospital bed in a light, Human-Atlas-style studio
  (since 10 Oct: an emergency-department bay, Yoseph's request).
- Three scanning regions: right flank, left flank, suprapubic. Choosing one ("dive-in")
  focuses the camera, isolates/peels the anatomy there and puts a probe on the skin.
- The probe drives the engine: drag on the skin to slide, wheel/twist to rotate, a tilt pad,
  keyboard shortcuts; indicator ridge on the probe. The 2D ultrasound image is docked beside
  the 3D view (phone: bottom sheet). Coarse frames while moving, fine when still.
- The engine is loaded UNCHANGED in a Web Worker; `coach.js` and the proof tools (load,
  verify, calibrate, case, trace, test-coach) stay. Engine changes only after asking Yoseph.
- Case presets plus an "Edit case" drawer (kidney size/cortex/hydro, bladder volume/shape,
  Foley…), male/female toggle.
- Each body aligned to the engine: one rigid placement + uniform scale, organs > 10 mm off are
  moved to the engine, the whole body is never warped; offsets reported (`npm run align`).
- Stack: Vite, React, strict TypeScript, Zustand, an imperative Three.js engine class
  (the Dental Scope pattern: React only for panels, nothing re-renders React per frame).
- Every external source logged in `SOURCES.md` (data licences are CC BY 4.0: attribution
  required; licensing is otherwise to be settled later by Yoseph).
- Desktop and tablet first, nothing broken at 390 px, touch tested. Never claim something
  works without running or seeing it (screenshots, tests).
- Scans (Yoseph, 3 Oct): "strip the 4 repos down to the logic that doesn't exist in our
  combined anatomy, just like we did with renal, then fuse it in … what we have now is good, we
  DON'T change that, we just integrate more scans on top of it." Done: renal untouched; gastric,
  cardiac, lung, DVT added as scans (regions, engines, cases) on the same patient.
- Phases: 1 survey/cleanup ✓, 2 stage and body ✓, 3 alignment ✓, 4 probe and image ✓,
  5 dive-in with the engine's ribs/bladder/balloon in the 3D cut ✓, 6 case presets + Edit case
  drawer ✓, 7 female body ✓ (armpit left), deploy to Vercel (prepared, see How to run).
- Yoseph's working style: be direct, skip hand-holding, disagree when he is wrong.

## The scans (3–4 Oct) — gastric, cardiac, lung, DVT
Source zips (Yoseph): gastric-simulator v0.7 (a3f084e), pocus-simulator (cardiac) v0.11
(5fb42cd), lung-POCUS v0.10 (a23615c), DVT-sim v0.5 (a99c3f8). All proprietary (Yuriy).
- **Stripped, measured** (`scans/README.md`): every engine file a scan shares by name with
  `js/` was swapped for ours and the scan's own `verify.js` re-run; a file was dropped only if
  the output stayed identical. Result: gastric runs on our vec/echo/tte (+ `windows.js`, its
  epigastric table copied out of its old tte.js); DVT on our vec/anatomy; cardiac and lung only
  on our vec. `node tools/scans-verify.js`: all four identical to the original apps' output
  (`scans/<id>/verify.reference.txt`; cardiac's includes its own SC4C failure). The lock
  (`tools/engine-lock.js`) covers `scans/*/js` too. `js/` is byte-for-byte unchanged.
- **One worker per scan** (`src/ultrasound/engine.worker.ts` takes the scan id and file list
  from `src/scans/registry.ts` ← `scans/<id>/scan.json`; Vite serves `scans/<id>/js` at
  `/engine/<id>/`). Their `body.js` differ, so they never share a worker. Renal starts with the
  app; the others start one by one after the renal alignment (`Engine.startScans`).
  `UltrasoundController` keeps a client per scan; the probe drives the active one (`store.scan`).
- **Alignment**: gastric and cardiac have *the same torso surface* as renal (checked: identical
  `Body.surface`), so they take the renal fit as is (their window skin is only measured:
  epigastric 1.2 mm mean; parasternal 9.2, apical −1.8, subcostal 2.5 mm). The lung's chest
  (an ellipse centred 12 mm off the torso frame) and the DVT legs are fitted the same way as the
  renal torso (ICP on their windows' skin): lung scale 1.12, skin rms 7.6/10.6 mm (R/L);
  DVT scale 0.91, groin rms 15, thigh 25–29, popliteal 9–10 mm (`engine.scanReport`).
  The scan's engine geometry rides with the scan plane's snap to the mesh skin.
- **Regions** (`src/anatomy/regions.ts`): epigastric (4); parasternal, apical, subcostal (5–7);
  right/left chest (8, 9); right/left leg. Markers come from each engine's start footprint
  (the manifest's anchors stay for renal). The dock has scan tabs; the body shows the dock
  scan's markers only. The "All" tab (Yoseph, 4 Oct) shows every scan's regions at once, grouped
  per scan, and every marker on the body (labels stacked so they don't cover each other); while
  a region is open with All, the dock keeps only that scan's group. The app opens on All
  (Yoseph, 4 Oct; `store.dockScan`). The dock is a column on the right (Yoseph, 4 Oct: "move it
  to the right … stack it above each other"; was a bar at the bottom): Bedside, the scan filter
  as a 3×2 pill grid (chosen one solid accent; regions keep the dark pill), then each scan's
  regions stacked in a tinted card under its name. Inspecting: it sits left of the ultrasound
  panel. Tablet: 200 px, no key hints. Phone (≤ 680 px): still the bottom bar (CSS grid over the
  same markup). Seen: desktop, tablet, phone, bedside and inspecting.
- Site name: "Temporary Placeholder Name" (Yoseph, 4 Oct: no name decided yet): `index.html`
  title, top-bar brand, Basic-auth realm, README. The brand subtitle reads "All scans · pick a
  region" on All.
- **Positions**: gastric RLD and cardiac LLD (parasternal/apical, as authored) turn the 3D
  patient 55° on the bed (`Engine.patient` group, pivot on the down-side flank; the raised arm
  hidden; markers hidden while turned); the DVT popliteal window turns the patient 80° with the
  scanned leg up (the 3D knee cannot bend). Frames: `toWorld`/`toRAS` go through the turn,
  `toLocal` is the supine frame things inside the patient group are built in.
- **Engine geometry in 3D** (`src/engine/scanSolids.ts`): gastric stomach/pancreas/gallbladder
  and the cardiac heart + great vessels are surface nets of the engine's own classifier
  (worker `surfaceNets`, 3 mm grid; the mesh stomach/heart are hidden in those regions);
  the lung's ribs, lung, liver/spleen, fluid, consolidation (inside the cut only, the mesh
  ribs replaced there); DVT vessels and thrombus from `Leg.sectionAt`, rebuilt at each settled
  press (they flatten when compressed).
- **Probe**: curvilinear, phased (cardiac, lung sector) or linear (DVT, lung linear) head and
  scan fan; the screen draws sector, curvilinear and rectangular images and puts the marker
  right for cardiology (cardiac), left otherwise.
- **Scan controls** (`src/ui/ScanControls.tsx`): gastric position + contents + Measure (freeze,
  four clicks = d₁, d₂ → area π·d₁·d₂/4 → Perlas volume; the engine's antral area shown for
  comparison); cardiac position (per window / left lateral / supine); lung probe, gain, case;
  DVT compression slider and the call (`Views.callOnClip` against the same plane at rest:
  rest / inadequate / compressible / NON-COMPRESSIBLE). Case drawer per scan with presets.
- **Gown**: for a leg's scan it is folded back off that leg from the groin down (pelvis and
  the other leg covered, `Drape.build(..., open)`).
- Seen (SwiftShader, `.checks/scans-flows.mjs`): every region opens on its view at ★★★
  (ant-sag-sup, ant-sag-rld, PLAX, A4C, SC4C, IVC-LAX, R1, L1, R3, p1 both legs, p5) — `tools/scans-flows.mjs`;
  RLD antrum 8.5 cm² for 100 mL at 40 y (the gastric app's table: 8.51); DVT normal at full
  press → compressible (artery 10 %, vein 11 %), CFV clot → non-compressible + echodensity.
- Not done from the original apps: Acquire/Read/Phenotypes modes, profiles, the phone probe
  (removed, as with renal), the lung's M-mode, the DVT artery pulsation (phase fixed at 0).

## Reading order for a new agent
1. `handoff.md` (this file)  2. `CLAUDE.md` (rules)  3. `SOURCES.md`  4. `SPEC.md` (clinical
reference)  5. code: `src/engine/Engine.ts`, `src/engine/anatomy.ts` (layer shader),
`src/anatomy/layers.ts` + `regions.ts`, `src/ultrasound/{controller,engine.worker,alignment,fit,organs}.ts`,
`tools/pipeline/build_atlas.mjs` + `contain.mjs` + `female.mjs`/`hands.mjs`, `src/engine/solids.ts`,
`src/state/cases.ts` + `src/ui/CaseDrawer.tsx`, `middleware.ts`; engine side: `tools/load.js`, `js/tte.js`, `js/echo.js`,
`js/windows.js`, `js/views.js` + `js/canonical.js`, `js/renal.js`.
Old repo docs, for engine background only: `docs/legacy/` (start with `CLAUDE-original.md`).

## Where things stand
Works (seen in screenshots: `docs/shots/phase-3/`, `phase-7/` (female), `gown/`, `steps-2-6/`):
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
- Mouse feel (10 Oct, after review "funky, glitchy, slow, too restricting"): skin hits use the
  interpolated vertex normal (face normals tilted the probe in steps per triangle) and the drag
  normal is smoothed (lerp 0.45 per move); off the trunk skin the drag drops onto the skin from
  the last tangent plane instead of freezing; a mouse grabs the probe or skin within 2.5 cm
  (touch keeps 7 cm), so dragging beside it orbits; camera rotateSpeed 1 (was 0.7), damping
  scaled by frame time (0.2 at 60 fps; was 0.085 per frame), minDistance 0.12 m (was 0.25).
  SwiftShader drag test (right flank, 40 mouse steps): max tilt per step 4° (old 15°); a 45 px
  side drag now orbits (old: grabbed the probe). Feel not checked on a real GPU yet. The window
  edge clamp (engine u/v range) is unchanged and is still the main "restricting" stop.
- Render cost: hidden parts are dropped in the vertex shader instead of `discard` (keeps the
  GPU's early depth test); only layers being cut compile the cut-away `discard` (define
  ANATOMY_CUT); layers draw outer → inner; the grain's fine octaves fade with pixel size;
  moving frames are drawn at ~60 % of the pixel ratio into their own target and scaled onto
  the canvas (full + AO when still). Not measurable on SwiftShader (15 s/frame at 480×320,
  vertex-bound) — needs a real-GPU check.
- Lag fixes (3 Oct, Yoseph: "fix it without losing any quality"; found by reading the code,
  behaviour checked on SwiftShader with `.checks/perf-check.mjs`, not timed):
  1. Store changes the 3D scene doesn't use (`indicator`, `nearest`, `inImage`, `loading`,
     `usReady`… — `UI_ONLY` in Engine.ts) no longer redraw it. Before, every settled image set
     them and knocked the scene to its moving resolution, then redid the AO frame.
  2. A detail pass (same probe pose, sharper fan texture) redraws in still quality instead of
     counting as movement (`placeProbe`: `posed`).
  3. The canvas is never resized for the moving resolution: `Pipeline` has a third composer
     (RenderPass + OutputPass into a half-float MSAA target at `dpr.moving`). Before,
     `setPixelRatio` reallocated the drawing buffer at every start and stop of movement.
  4. The contact shadow (a full extra pass over the body) is redrawn only once things are
     still, and the mattress dent marks it dirty only when the dent changes.
  5. The cut-away shader variant is compiled at load (`Anatomy.warmCutShaders`, proxies kept
     alive so the programs stay cached) for the canvas and the composer targets: entering a
     region or peeling adds no program (checked).
  6. Pickers (BVHs) of the non-skin layers are built in a worker (`bvh.worker.ts`,
     `bvhBuilder.ts`), indirect so the index is never reordered or re-uploaded; a layer
     rewritten during the build is refitted (`LayerEntry.version`). Skin stays synchronous at
     load (alignment needs it). Test: `src/engine/bvh.test.ts`.
  7. Organ moves upload only the moved parts' ranges (`addUpdateRange`) and recompute
     bounds / refit once per layer per batch (microtask) instead of per part.
  `?perf=1` overlay (`src/engine/perf.ts`): frame interval, worst of 5 s, frames drawn per kind
  (moving/still/ao/shadow), long tasks, shader programs; slow frames (> 50 ms) and new shader
  programs are logged to the console with what the engine did.
  Not changed (visual, pre-existing): a hover-highlight redraw while still is drawn without AO,
  so AO drops out until the next movement.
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
  too; Reset (layers) and Reset view put it back to the current preset's Foley (no preset: out). The catheter enters the urethral meatus (male: glans tip; female: from the bladder neck along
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
- Everything inside the skin (pipeline, `tools/pipeline/contain.mjs`, both bodies): every vertex
  of a non-skin part outside the skin or < 3 mm under it is pushed 3 mm under it, as a smooth
  field (σ 1 cm) so vessels and muscle sheets move whole, then exactly. Male before: 2971
  vertices outside in 61 parts (great saphenous veins, iliotibial tracts, platysma, nasal
  cartilages…), female 99; after: 0. The male skin is a 2 mm closed shell: "outer" faces are
  those that see out (≥ 3 of 26 rays escape). Above the chin the orbit/nasal cavity/skull base
  (`DEEP_HEAD`) are left alone (the skin is open there). The ears are cartilage only in the
  source (no ear skin) — they show white with the skin on.
- Female hands (`tools/pipeline/hands.mjs`): the donor's hands are placed by one rigid motion
  (scaled by arm lengths) fitted by ICP to her hand skin, blended into the spline across the
  wrist (rms 7.7 / 9.1 mm). Before, the spline fanned his fingers out of her hands. Only the
  donor's ARM parts take the hand's motion (bug fixed 2 Oct evening: his thighs, legs and feet
  also lie "past the wrist" along the forearm's axis and were thrown under the bed).
- Pipeline guards (contain.mjs): "strays" = vertices > 5 cm outside the body (ray parity); the
  build fails over 100 (the hand bug gave 52 349; now male 41, female 3, deep parity noise).
  A triangle pass pushes corners of triangles whose middles still cross the skin (armpits);
  left crossing: male 71, female 35 triangles, all where the arm skin presses the chest wall.
  Outer skin faces are found from either side of the face (the male feet have inward normals).
- Near plane: 6 % of the viewing distance (camera.ts), so a 16-bit depth buffer keeps the
  layers apart. SwiftShader still shows pixel specks of muscle through the female skin at the
  bedside distance (watertight skin, geometry clean; not seen on Yoseph's GPU) — check there.
- Foley catheter (3D): routed over the skin along the front of the right thigh (crest fitted by
  a line), over its outer side onto the mattress, then to the bag; kept under the gown (3.5 mm
  tube, `FoleyKit.under`). Checked: 0 centreline samples inside the skin (except where it enters
  the meatus), 0 through the gown (`.checks/tube.mjs`-style check, see How to run).
- Reset view / Bedside now close the cut-away (bug: the `ANATOMY_CUT` define was `''` and tested
  by value, so it was never removed and the inspected window stayed open). Shot state
  `reset-after-region-desktop` fails if any layer keeps the cut.
- Phase 4: two-finger twist (hold the probe with one finger, turn with a second; screen
  clockwise = clockwise; the engine's `rot` turns the indicator the other way about the beam,
  measured). The mattress dents under the probe (dense sheet top displaced in the vertex shader,
  the boxes under it cut away; `DENT` in bed.ts) — only when the probe goes below the sheet. The
  renal vessels, adrenals and ureters follow the moved kidney near the hilum (fading over 6 cm,
  `Engine.followOrgans`); the ureters' lower ends follow the bladder.
- Phase 5, the engine's own solids (worker `solids`, `src/engine/solids.ts`): on a flank, the
  engine's rib bands (every sample checked against `Body.foreground` = RIB) inside the cut-away
  sphere, the mesh ribs of that side hidden there (`Anatomy.setReplaced`, state texel w). In the
  suprapubic window the engine's bladder (case shape and volume, see-through wall), the Foley
  balloon and shaft, and the catheter on to the meatus; the mesh bladder is hidden there.
- Phase 6, cases: Case button (top bar) → drawer with 24 presets (`src/state/cases.ts`: normal,
  hydro grades, CKD, mimics/cysts/mass/stone, the low-urine-output bladder+Foley states, bladder
  contents/wall/shapes) and the Edit case tabs (each kidney: hydro, length, cortex, echo, extra;
  bladder: volume slider + presets, shape, Foley, contents, wall). `store.patientCase` +
  `store.foley` → `Engine.pushCase` (coalesced) → `Renal.setCase`; the image, kidney size and
  the engine bladder follow; the case survives the Male/Female switch. `?case=<id>`.
  Reset / Reset view put the Foley back to the current preset's (no preset: out).
- Vercel: `vercel.json` + `middleware.ts`. Public by default; with `SITE_PASSWORD` set, HTTP
  Basic auth on every request (3 Oct: no password → open, was 503). Static files cached
  `public`. Vercel Web Analytics: `<Analytics />` from `@vercel/analytics` in `App.tsx`
  (Vercel's PR #1, 10 Oct; replaced my script tag); needs Analytics enabled in the project.
- Layout: desktop, tablet, 390 px phone; no horizontal scroll in tested states.
- Engine untouched: `verify.js` all views pass (2 known warnings), `test-coach.js` 73/73,
  `engine-lock.js` unchanged (14 files + the scans' 24). `npm test` 22 tests (incl. the
  alignment test for both bodies and the scans' regions against their engines), `tsc` clean,
  build OK, 46 screenshot states OK (4 Oct, `npm run shots`, 12 of them the scans'); the renal
  states pixel-compared with the run before the scans: identical except the dock's new scan
  row (and the "Live" dot's pulse). `npm run scans:verify`: all four scans same as their apps.
- Stability pass (4 Oct, Yoseph: "no new functions until what we have is stable"):
  1. Male/Female switch released nothing on the GPU and kept the old engine in memory: a
     `prefers-reduced-motion` listener held it, and so did three.js' module-level DFG LUT
     texture (shared by every renderer; its 'dispose' listener held the old renderer → canvas
     → engine; found with a heap snapshot). `Engine.dispose` now removes the listener, disposes
     every geometry/material/texture incl. the program's own uniforms (`disposeScene`), the
     composers and contact shadow, then `renderer.forceContextLoss()`.
  2. WebGL context loss: the toast says so, nothing is drawn while lost, and on restore three.js
     re-uploads, the shadow is redone and the scene redraws (`onContextLost/Restored`).
  3. A scan engine that does not start (any scan, incl. renal) shows its error while that scan
     is active (toast + "Not running" in the panel); another scan's region clears it
     (`UltrasoundController.fail`, per-scan `failed`). Before: console only, "Starting…" forever.
  Checked by `npm run stability` (`tools/stability.mjs`, built app, SwiftShader): all pass; the
  build before the fix fails "old context released" and "old engine garbage-collected".
Not yet: measured on a real GPU; deployed; her armpit skin (blended by the arm lowering).

## Decisions (Y = Yoseph, A = agent)
- Y (3 Oct): fuse the four other simulators in as scans on top of what we have; strip each like
  renal; don't change what we have. Yoseph and Yuriy review the final version.
- A: "what we don't have" decided by measurement (scans/README.md), not by guessing; a scan keeps
  its own copy of a shared-name file when ours changes its verify output. No engine file edited.
- A: gastric and cardiac share the renal torso fit (identical torso surface); lung and DVT get
  their own fit.
- A: lateral positions turn the whole patient group; the popliteal window too (no knee bend).
- A: the 3D organ the scan images (stomach, heart) comes from the engine's classifier; the mesh
  organ is hidden in that region (as the mesh bladder in the suprapubic window).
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
- Y (2 Oct): Reset view must give the whole body back; everything (muscles, vessels, the
  catheter) stays inside the skin. Proceed with steps 2-6; the GPU measurement later.
- A: containment is done in the pipeline (rebuilt models), not at runtime: a smooth push
  field, 3 mm under the outer skin; the head's deep structures are exempt (open skin).
- A: in the cut-away the engine's rib bands replace the mesh ribs (inside the sphere only); in
  the suprapubic window the engine's bladder replaces the mesh bladder (whole, see-through).
- A: the patient case lives in the app store (`patientCase`, plus `foley`), not only in the
  worker, so it survives the sex switch and the UI can show it; presets are data in cases.ts.
- Y (3 Oct): the site is a public demo, no password, no obfuscation; not open source for now.
  The engine stays proprietary under LICENSE.txt — copies are a licence matter to report, not
  something the site prevents. Yuriy's permissions are Yoseph's business: don't ask about them.
  (Superseded: the password-protected, fails-closed deploy.) The domain is Yoseph's.
- A: so far the repo lived on Yoseph's Windows machine while the agent built/tested in a
  separate Linux workspace (no GPU there: screenshots use SwiftShader). Don't `npm install`
  from one OS into another OS's `node_modules` (native rolldown/esbuild binaries).

## How to run
Prerequisites: Node 22+, git. The built models (`public/models/{male,female}/`, ~53 MB) are
committed, so the app runs without the asset pipeline.
- `npm install`, `npm run dev` → http://localhost:5173 (`?sex=female`, `?foley=1` work too). `?quality=low` disables AO
  and heavy passes; `?gtao=0` just AO.
- `npm test` (vitest: visibility resolver, alignment math, worker BVH, the scans' regions vs
  their engines), `npm run build`.
- Scans: `npm run scans:verify` (each scan's own verify.js vs its original output + the lock);
  a scan's tools run from its folder: `node scans/gastric/tools/calibrate.js` etc.
  Headless flows through the scans (after build): `node tools/scans-flows.mjs [only=a,b]
  [vp=phone]` → `.checks/flows/*.png` and one line of state per flow; `npm run shots` has a
  `scan-*` state per scan too.
- `?perf=1`: the performance overlay (see Render cost → Lag fixes).
- Pipeline containment report: `node tools/pipeline/build_atlas.mjs [sex=female] out=/tmp/x`
  prints "skin: … outer", "before/after: … vertices outside the skin" (`contain=0` skips it,
  `CONTAIN_DEBUG=1` lists the head's offenders). The manifest records `contain`.
- Deploy: see README "Deploy (Vercel)": import the repo and deploy (public); `SITE_PASSWORD`
  (+ optional `SITE_USER`) and a redeploy put it behind a login. Keep the GitHub repo private.
- `npm run stability` (after build): a scan engine that fails to load, WebGL context loss and
  restore, the old engine freed after a Male/Female switch (`only=scanfail,ctxloss,sexswitch`,
  `dist=` another build; ~10 min on SwiftShader).
- `npm run shots` (after build): 12 states grouped per viewport → `.checks/shots/*.png`; fails on
  page/console errors or horizontal scroll. Needs Chromium (`CHROMIUM=` or
  `PLAYWRIGHT_BROWSERS_PATH`); `SHOT_QUERY` adds URL params; `only=a,b` to batch. Headless
  SwiftShader: the full body takes 25-100 s to load; the script waits for `engine.lastRender`
  to go quiet. Run long batches with a generous timeout.
- Engine: `node tools/verify.js`, `node tools/test-coach.js`, `node tools/engine-lock.js`.
- Female assets (after `npm run assets:fetch`, same source checkout):
  `node tools/pipeline/build_atlas.mjs sex=female` (~1 min; `FEMALE_DEBUG=1` prints the arm
  pose, correspondences, residuals, folds). The pipeline is deterministic: rebuilding the male
  reproduces the committed GLBs byte for byte.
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
2 Oct (steps 2-6): nothing removed. Replaced: the Foley route straight down between the thighs
(`FoleyKit.connect` in `src/engine/bed.ts`, restore from `ea02a65`).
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
- TRAP: work on `main` only; commits carry the committer's own name, no Co-Authored-By /
  Claude-Session lines. History was rewritten on 2 Oct 2026 to drop such trailers (hashes in
  this file are the new ones) — anyone with an older clone must `git fetch` and
  `git reset --hard origin/main`. The asset sources are on GitHub (female-atlas);
  humanatlas.io, dbarchive and Zenodo were not reachable from the previous agent's network.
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
- BodyParts3D ribs don't match the engine's rib shadows: in the flank cut-away the engine's rib
  bands are shown instead (flat 10 × 10 mm bands, as the engine models them).
- TRAP: three-mesh-bvh `closestPointToPoint(p, target, minThreshold, maxThreshold)`: the third
  argument is an early-out distance, not a minimum.
- TRAP: a shader define must be tested by presence (`'X' in defines`), not value: `''` is falsy.
- TRAP: `.panel` sets position/z-index/background after the component rules in app.css; a panel
  that needs its own needs a `.panel.x` selector (the case drawer).
- Male bladder after the organ move: pushed 6 mm to stay inside the skin (was so before too).
- Phone: hotspot labels can overlap at the bedside.
- Performance only seen on SwiftShader; ~2.3 M triangles. Layers load in `LOAD_ORDER`
  (skin/organs/skeleton first); consider LOD/decimation for low-end tablets.
- Female: her arm skin near the armpit is blended, not modelled. Her hands now hold the
  donor's hand anatomy by a rigid fit; finger poses still differ a little (rms ~8 mm), the
  containment pass keeps them under her skin. The donor renal/aortic vessels are dropped (hers are used); a few donor vessels
  may end short of hers. Her heart chambers are styled as heart (HRA chambers are walls).
- Female engine: `Renal.setCase({sex: 'f'})` changes the pelvis (uterus); the kidneys and the
  engine body are the same as the male's.

## Open questions for Yoseph
- Is the look now close enough to Human Atlas? Colour palette lives in `src/engine/styles.ts`.
- Peel order (skin → muscles → vessels/nerves → organs → skeleton): right for the flanks?
- The engine's rib bands in the cut look like flat slats (that is the engine's model): keep, or
  show the mesh ribs and only tint the ones the beam hits?
- Presets: which ones does a teacher want first (order/names in `src/state/cases.ts`)?

## Next, in order (scans)
1. Yoseph + Yuriy review the scans: the 3D organ shapes come from the schematic engines (the
   heart, the lung's straight rib rings, the DVT tapered leg) — keep, or tune toward the mesh?
2. DVT: Yuriy's ⟨tune⟩ numbers are still unreviewed in his own repo; the popliteal screen
   convention is open there (its STATUS gap 2).
3. Cardiac: SC4C fails the original app's own health check (inherited); fix belongs in his repo,
   then re-strip (copy the changed files into scans/cardiac/js, re-record the reference).
4. The teaching modes of the originals (Acquire / Measure scoring / Read / Phenotypes) on top.
5. Measure the 3D scene on a real GPU with all five engines started (five workers).

## Next, in order
0. (10 Oct pass) Yoseph: try the probe and the camera on a real GPU and judge the room's cost
   (`?perf=1`); look at the female hair (head, brows, pubic — generated, may want tuning in
   `tools/pipeline/female_hair.mjs`) and the machine's place (`Engine` constructor,
   `machine.place`). Open: should the window mark hide once the probe is well inside it?
1. Measure the scene on a real GPU with `?perf=1` (and the Chrome performance panel): a drag
   on each flank, stop, peel, case change — the lag fixes are unmeasured. Then decide on AO
   (bake per-vertex AO in the pipeline instead of GTAO, if the AO frame is the hitch). If heavy: per-layer LOD or decimating muscles (8.9 MB),
   skipping layers fully hidden by the cut.
2. Check the public Vercel deploy after the push (no login, 200 on `/`).
3. Female armpit skin; ears with the skin on (no ear skin in the source).
4. Teaching on top of the cases: Acquire/Measure/Read (SPEC §1 decision 13) — the case drawer
   and the engine's scoring are in place.
