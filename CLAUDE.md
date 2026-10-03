# yoseph-renal — rules for agents

A 3D bedside ultrasound trainer: an adult body supine on a hospital bed in a light studio; the
learner picks a scan (renal, gastric, cardiac, lung, DVT) and a region, the camera dives in, and a
probe on the skin drives that scan's ultrasound engine — Yuriy Bronshteyn's renal-GU engine, or
one of his other four simulators stripped to what the renal engine lacks (`scans/`). Private
fork; Yuriy knows and agrees.

Read first: `handoff.md` (current state, what to do next), then this file, `SOURCES.md`, `SPEC.md`.

## The engine is sacred
- `js/*.js` (14 files: vec, anatomy, body, gastric, abdomen, echo, tte, windows, renal, bladder,
  views, canonical, fluid, coach) is Yuriy's engine. Load it unchanged; never edit, re-tune or
  re-render it differently. `node tools/engine-lock.js` must pass. If a feature truly needs an
  engine change, stop and ask Yoseph first, with what and why.
- After an agreed engine change: `node tools/case.js px=1`, `node tools/calibrate.js`,
  `node tools/verify.js` (report its output), then `node tools/engine-lock.js --write`.
- The same holds for the scans' engines, `scans/<id>/js/*.js` (and the shared files they take
  from `js/`, listed in `scans/<id>/scan.json`). `node tools/scans-verify.js` must report every
  scan identical to its original app's output (`scans/<id>/verify.reference.txt`); the cardiac
  reference carries the original app's own SC4C failure. How the scans were stripped and what was
  removed: `scans/README.md`. Each scan runs in its own worker; never load two scans' files into
  one worker (their `body.js` differ).
- The engine runs only in a Web Worker (classic worker, `importScripts`, same order as
  `tools/load.js` DEFAULT). The Three.js thread never waits on it. Coarse while moving, settled
  when still, then 2x/4x detail. One thin typed adapter talks to `TEE.*`.
- The probe's truth is the engine window state `{window, u, v, rot, fan, rock, press}`; the 3D
  probe is drawn from it. Scoring stays in the engine (physical plane `Nc`, route-independent).
- What the 3D scene shows inside the body must agree with the image. Where meshes cannot agree
  (ribs, case-dependent bladder/balloon/kidney size), show geometry generated from the engine.

## Stack
Vite, React, strict TypeScript, Zustand, Three.js engine class that owns the scene (Dental Scope
architecture). React only for panels; nothing re-renders React per frame.

## Anatomy rules (Yoseph, rework)
- Human-Atlas level of detail; layers, not an exploded view. Skin off by default.
- Inspection peels layers over the window and lands in the original renal ultrasound view.
- Arms neutral at the sides. Restyle in `src/engine/styles.ts`, layer order in `src/anatomy/layers.ts`.
- Nothing pokes through the skin: the pipeline's containment pass (`tools/pipeline/contain.mjs`)
  must report 0 vertices outside after any model rebuild; equipment (catheter) stays on the skin
  and under the gown.

## Clinical rules
`SPEC.md` is the clinical reference (views, screen convention, case parameters, the
low-urine-output algorithm). Abdominal screen convention: indicator marker on screen left.

## Working rules
- Commit straight to `main` (no phase branches), small commits, LF line endings (`.gitattributes`).
- Commits are Yoseph's: no Co-Authored-By or Claude-Session lines.
- `tools/package.json` keeps the engine tools CommonJS under the ES-module app; don't remove it.
- Never `npm install` from the Linux VM into this Windows folder: native packages (rolldown,
  esbuild) would be the Linux builds. Build, test and screenshot in a separate Linux workspace
  (or on Windows), then bring the source files back.
- Never claim something works without running or seeing it: Playwright screenshots, the
  alignment test (`npm run align`; organ offsets in mm, fail over 10 mm), verify.js when the
  engine is touched. SwiftShader cannot time the 3D scene: say so instead of quoting fps.
- Desktop and tablet first; nothing breaks at 390 px; touch input tested.
- Log every external repo, asset and snippet in `SOURCES.md`.
- Keep `handoff.md` current at the end of every phase and before any long pause; rewrite stale
  sections rather than appending. Record anything removed so it can be restored.
- Old repo docs are in `docs/legacy/` for reference only; their rules do not bind this fork.
