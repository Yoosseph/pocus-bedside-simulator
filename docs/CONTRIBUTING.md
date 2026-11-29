# Contributing

Thanks for wanting to help. Bug reports, clinical corrections, new cases, performance work and
interface improvements are all welcome.

## Before you start

- **Clinical content** (anatomy, views, cases, thresholds) comes from the ultrasound engines and
  [`renal-spec.md`](renal-spec.md) and `scans/*/SPEC.md`. If something looks clinically wrong, open an issue first and cite a source; changes
  there are reviewed by Yuriy Bronshteyn.
- **Bigger changes:** open an issue describing the idea before writing a lot of code, so we can
  agree on the approach.
- By contributing you agree that your contribution is licensed under the project's licence,
  AGPL-3.0-or-later.

## Setup

```sh
npm install
npm run dev     # http://localhost:5173
```

Node.js 22+. Read [`ARCHITECTURE.md`](ARCHITECTURE.md) first.

## Rules of the codebase

### The ultrasound engines are not edited

`js/*.js` and `scans/<id>/js/*.js` are the original engines and are loaded unchanged.
`node tools/engine-lock.js` must pass. If a feature really needs an engine change, open an issue
explaining what and why before writing it. After an agreed engine change:

```sh
node tools/case.js px=1
node tools/calibrate.js
node tools/verify.js          # include its output in the pull request
npm run scans:verify          # for a scan: must match scans/<id>/verify.reference.txt
node tools/engine-lock.js --write
```

A scan's reference output is only re-recorded when the change is meant to alter it.

### Anatomy and assets

- Layers, not an exploded view. Restyle in `src/engine/styles.ts`; layer order in
  `src/anatomy/layers.ts`.
- Nothing pokes through the skin: after any model rebuild the containment pass
  (`tools/pipeline/contain.mjs`) must report 0 vertices outside. Equipment (catheter) stays on
  the skin and under the gown.
- Abdominal screen convention: indicator marker on screen left (cardiac: right).
- Log every external repository, asset and code snippet, with its licence, in [`SOURCES.md`](SOURCES.md).
  Only use assets whose licence allows redistribution under the AGPL (CC0, CC BY, MIT, etc.).

### Code

- Strict TypeScript. React only for panels: nothing re-renders React per frame; per-frame work
  belongs in the `Engine`.
- The Three.js thread never waits on an engine worker.
- Keep line endings LF (`.gitattributes` handles it).

## Checks before a pull request

```sh
npm run typecheck
npm test                 # includes the alignment test (fails over 10 mm)
npm run engine:verify    # if you touched js/ or tools/
npm run scans:verify     # if you touched scans/
npm run build
```

For visual or interaction changes, also check:

- desktop, tablet and a 390 px wide phone: nothing breaks, no horizontal scroll;
- touch input (one-finger probe drag, two-finger twist);
- `npm run dev` as well as the built app (the worker behaves differently in dev);
- attach before / after screenshots to the pull request (`npm run shots` produces fixed states).

Don't claim a performance gain you have not measured on a real GPU; headless Chromium uses
SwiftShader, which cannot time the 3D scene.

## Pull requests

- Small, focused commits with descriptive messages.
- Describe what changed and how you checked it.
- One topic per pull request.

## Reporting bugs

Use the bug report template. Include the browser, the device, the GPU if you know it, the URL
(with its `?` options) and the steps to reproduce. A screenshot or a short screen recording
helps a lot.
