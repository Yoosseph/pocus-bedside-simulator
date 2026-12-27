# Architecture

How the POCUS Bedside Simulator is put together, the conventions it relies on, and the traps
found along the way. Read this before changing the engine adapter, the alignment or the asset
pipeline.

## Overview

```
┌──────────── main thread ─────────────┐        ┌──── one Web Worker per scan ────┐
│ React panels (src/ui)                │        │ classic worker, importScripts    │
│   ▲ Zustand store (src/state)        │        │ /engine/*.js  (js/)              │
│   ▼                                  │  msgs  │ /engine/<id>/*.js (scans/<id>/js)│
│ Engine (src/engine/Engine.ts)        │◀──────▶│ the original engines, unchanged  │
│   Three.js scene: room, bed, body    │        │ frame · drag · locate · solids   │
│   layers, probe, ultrasound machine  │        │ geometry · surfaceNets           │
│ UltrasoundController (src/ultrasound)│        └──────────────────────────────────┘
└──────────────────────────────────────┘
```

- **Stack:** Vite, React 19, strict TypeScript, Zustand, Three.js. An imperative `Engine` class
  owns the whole 3D scene (the Dental Scope pattern). React renders only the panels; nothing
  re-renders React per frame.
- **The ultrasound engines** are Yuriy's simulators: the renal-GU engine in `js/` and
  four others in `scans/<id>/js/`, stripped to what the renal engine lacks (`scans/README.md`).
  They are plain browser scripts sharing a global namespace (`TEE`), loaded unchanged.
- **The probe's truth is the engine's window state** `{window, u, v, rot, fan, rock, press}`.
  The 3D probe is drawn from it (`TTE.pose` → engine frame → RAS → world), never the other way
  round. Scoring stays in the engine (physical plane, route-independent).
- **What the 3D scene shows inside the body must agree with the image.** Where meshes cannot
  agree (ribs, case-dependent bladder, balloon and kidney size, the stomach, the heart), the scene
  shows geometry generated from the engine.

## Source map

| Path | What |
|---|---|
| `src/engine/Engine.ts` | The scene: camera, render loop, layers, probe placement, regions, the cut-away, the patient turn |
| `src/engine/anatomy.ts`, `styles.ts` | Merged per-layer meshes, the tissue shader (per-part data textures), colours |
| `src/engine/{room,bed,kit,pillow,drape,usMachine,probe,windowMark}.ts` | Procedural ED room, bed, gown, ultrasound machine, probe, the scanning window on the skin |
| `src/engine/dim.ts` | The dimmed room (a little less in the light theme): scales the colours of the room, bed, machine and cloth, not the lights |
| `src/engine/{solids,scanSolids}.ts` | Geometry generated from the engines (ribs, bladder, Foley balloon, stomach, heart, lung, leg vessels) |
| `src/engine/hotspots.ts`, `perf.ts`, `bvh.worker.ts` | Region markers, the `?perf=1` overlay, BVH building off the main thread |
| `src/anatomy/layers.ts`, `regions.ts` | Layer order and peel order; regions = engine windows |
| `src/ultrasound/engine.worker.ts` | The worker that loads one engine and answers frame/drag/solids/geometry requests |
| `src/ultrasound/controller.ts` | One client per scan; coarse → settled → 2× / 4× detail, latest wins |
| `src/ultrasound/{fit,alignment,organs}.ts` | Fitting each engine body to the 3D skin, moving organs to where the engine images them |
| `src/scans/registry.ts` | The scans, built from `scans/<id>/scan.json` |
| `src/state/` | Store, visibility resolver, case presets (`cases.ts`) |
| `src/ui/` | Top bar, region dock, layers panel, ultrasound panel, case drawer, scan controls |
| `js/`, `scans/<id>/js/` | The ultrasound engines (do not edit, see below) |
| `tools/` | Engine proof tools (verify, calibrate, case, trace, test-coach, engine-lock) and app tools (shots, stability, perf) |
| `tools/pipeline/` | Builds `public/models/{male,female}/*.glb` from the source atlases |
| `middleware.ts`, `vercel.json` | Optional password gate and caching on Vercel |

## The engines are loaded unchanged

`js/*.js` (14 files) and `scans/<id>/js/*.js` are the original engines. The app never edits,
re-tunes or re-renders them differently; all integration happens in the worker adapter and the
3D scene. `node tools/engine-lock.js` checks their SHA-256 hashes against
`tools/engine.lock.json`.

- They run only in a **classic Web Worker** (`importScripts`, in the same order as
  `tools/load.js`). The worker must stay a script: no `import` / `export` in
  `engine.worker.ts` (types via `import('./types').X`). In `npm run dev` Vite serves it
  untransformed, and a stray `export {}` kills the worker silently.
- **One worker per scan.** The scans' `body.js` differ, so two scans never share a worker. Vite
  serves `js/` at `/engine/` and `scans/<id>/js` at `/engine/<id>/` and copies them into `dist/`.
  Renal starts with the app; the other scans start one by one after the renal alignment.
- Worker messages run one at a time. A detail pass only stops for a newer `frame` or `drag`
  (`frameGen`); any new probe-moving request type must bump `frameGen` too.
- `scans/<id>/verify.reference.txt` is each original app's own `verify.js` output;
  `tools/scans-verify.js` checks the stripped scan still produces it. The cardiac reference
  carries the original app's own SC4C failure.

## Frames

- **Body RAS** (manifest, GLBs): metres, +X patient right, +Y anterior, +Z superior.
- **World:** `(-x, y, -z) + offset`: the bed runs along Z, head at −Z.
- **Engine body frame:** mm, +x left, +y anterior, +z cranial (left-handed; note the reflection).
  Engine → RAS: axes `(-x, y, z) / 1000`, then one similarity transform.
- **female-atlas source:** +x left, +y up, +z anterior → R = −x, A = z, S = y.
- Lateral positions (gastric RLD, cardiac LLD, DVT popliteal) turn the whole `Engine.patient`
  group; `toWorld` / `toRAS` go through the turn, `toLocal` is the supine frame.

## Alignment

Each body is aligned to each engine with one rigid placement plus a uniform scale; the body is
never warped.

1. Start: Horn fit on kidney centres, xiphoid and symphysis.
2. ICP of the engine's skin at the scan windows against the mesh skin (`fit.ts`); runs in the
   browser once the skin and the engine are loaded, and the same code runs in
   `src/ultrasound/align.node.test.ts`.
3. Organs the engine images are moved to the engine, not the other way round: kidneys (centre,
   long axis, hilum side; scaled to the case length) and bladder (centre; scaled to the case
   volume), shifted by the window's mean skin offset so the 3D scan plane cuts the 3D organ where
   the screen shows it. Moves keep the organ inside the skin. Renal vessels, adrenals and ureters
   follow near the hilum.
4. Gastric and cardiac share the renal torso surface, so they take the renal fit. Lung and DVT
   get their own ICP fit.

`npm run align` prints the report and fails over 10 mm. Typical numbers (male, default case):
scale 0.932; skin mean / spread ruq +7.0 / 4.0 mm, luq +8.8 / 4.2 mm, pelvis −4.7 / 2.3 mm.

## Rendering

- Seven layers (skin, muscles, arteries, veins, nerves, organs, skeleton), one merged mesh per
  layer, per-part colour / roughness / fibre in data textures. Skin is off by default.
- Inspecting a region peels instead of exploding: the camera flies in, the near arm hides and the
  outer layers are cut away in a sphere that follows the probe (`p` / `P` peel, `i` isolate).
- Hidden parts are dropped in the vertex shader (keeps early depth test); only layers being cut
  compile the cut-away `discard` (`ANATOMY_CUT`, warmed at load).
- Moving frames render at a lower, adaptive pixel ratio into their own MSAA target; still frames
  at full resolution with GTAO. The Performance / Quality toggle (Quality is the default) changes that trade-off.
- With the skin on and no region open, layers under the skin are not drawn at all.
- Performance has only been measured on SwiftShader (CPU timings), not on a real GPU.

## Asset pipeline

`npm run assets:fetch` sparse-checks out female-atlas's `public/models` into
`tools/pipeline/raw/` (git-ignored); `npm run assets:build` writes
`public/models/male/*.glb` + `manifest.json`; `node tools/pipeline/build_atlas.mjs sex=female`
writes the female body. The pipeline is deterministic.

- **Male:** BodyParts3D 4.0, ~2.3 M triangles, arms neutral at the sides.
- **Female:** HRA united-female v1.5, plus every BodyParts3D part HRA lacks (muscles, ribs,
  sternum, shoulder and arm bones, limb vessels and nerves…) warped into her by a thin-plate
  spline (`female.mjs`); hands placed by a rigid ICP fit (`hands.mjs`); hair and lips grown from
  her skin (`female_hair.mjs`).
- **Containment** (`contain.mjs`): every non-skin vertex outside the skin or less than 3 mm under
  it is pushed 3 mm under it by a smooth field. Must report 0 vertices outside after any rebuild;
  the build fails over 100 strays.
- The trunk skin is split from the arm skin; probe and fit raycasts use the trunk only.

## Known traps

- `tools/package.json` (`"type": "commonjs"`) keeps the engine tools working under the ES-module
  app. Don't delete it.
- `.gitattributes` forces LF; without it a Windows checkout marks every file as changed.
- Don't run `npm install` from one OS into another OS's `node_modules` (rolldown and esbuild ship
  native binaries).
- gltf-transform `normals()` unwelds meshes; normals come from the source data instead.
- The fan `CanvasTexture` must be recreated when the canvas changes size.
- `[hidden]` loses to `display: flex`; the tooltip needs `.part-tooltip[hidden] { display: none }`.
- A shader define must be tested by presence (`'X' in defines`), not by value: `''` is falsy.
- `Probe.setFrame` composes the image's own pose into `scan.matrix`; anything that re-places the
  scan plane must start from that matrix (`framePose`), not the bare engine → world map.
- three-mesh-bvh `closestPointToPoint(p, target, minThreshold, maxThreshold)`: the third argument
  is an early-out distance, not a minimum.
- `.panel` sets position / z-index / background after component rules in `app.css`; a panel that
  needs its own needs a `.panel.x` selector.
- Framing depends on the aspect ratio at fly time; the engine re-frames on resize unless the user
  moved the camera.
- Screenshots only test `dist/`; check `npm run dev` too after touching the worker.

## Known limitations and ideas

- Not yet measured on a real GPU, especially with all five engine workers running (`?perf=1`).
- The engines' 3D organs are schematic (the heart, the lung's rib rings, the DVT tapered leg).
- The flank cut-away shows the engine's rib bands (flat slats, as the engine models them).
- Female: armpit skin is blended rather than modelled; the source has no ear skin.
- Not carried over from the original apps: the Acquire / Measure scoring / Read / Phenotypes
  teaching modes, user profiles, the phone-as-probe link, the lung's M-mode, DVT artery
  pulsation.
- DVT tuning values are not yet reviewed against the original; cardiac SC4C fails the original
  app's own check (inherited).
- On phones, region labels can overlap at the bedside.

## History

The renal engine started as a standalone app; its old interface, phone probe and publishing
setup were removed when this app was built on top of it (restore from commit history if needed).
The original apps' design notes, status reports and reference images are in `docs/legacy/` for
background; their process rules no longer apply.
