# DVT Compression Ultrasound Simulator

A browser-based simulator for the proximal lower-extremity compression ultrasound exam:
the three-zone, six-point protocol, the femoral-vein sweep, and the one physical action that
makes the diagnosis — pressing until the vein collapses or does not.

Built on the point-of-care ultrasound protocol of Theophanous, Chow, Convissar, Haskins, Jones,
Kalagara and Bronshteyn, *Point-of-Care Ultrasound Screening for Proximal Lower Extremity Deep
Venous Thrombosis*, J. Vis. Exp. 192, e64601 (2023).

**Teaching tool only — not for clinical decisions.**

## What v0.1 is

The engine and a preview page. Open `index.html` — no build step, no server, no network. Tap one of
the six numbered points on the leg (or press 1–6), pick a leg and a case, then press and hold the
bar (or the space bar): the vein flattens, the artery indents, and the app tells you what the image
shows and whether you pressed hard enough. Explore, Acquire and Read arrive in later versions.

The probe on the leg map shows where you are scanning: it slides with the slider, turns for the long
axis and sinks as you press. The leg map is generated from the same model as the ultrasound images — the limb outline, the femur,
the vessels and the six points are all read out of `js/leg.js` — so it can never drift out of step
with what the probe actually finds.

Everything the picture shows is computed from one anatomical model of the leg — a tapered limb
with its femur, muscles and fat, and a venous tree whose cross-section is a function of the
pressure under the probe. Nothing is drawn by hand.

## Files

- `index.html`, `styles.css`, `js/` — the app. Plain HTML, CSS and JavaScript; runs from `file://`.
- `js/vec.js`, `anatomy.js`, `body.js`, `echo.js`, `tte.js` — the shared POCUS engine (`TEE.ENGINE`
  2026-09-13.1). `body.js` is not loaded by this app; `leg.js` replaces it.
- `js/leg.js` — the leg, the vessels and the compression. `js/windows.js`, `js/views.js` — the probe
  windows and the six points. `js/legui.js` — the clickable leg map and the probe on it, drawn
  from the model itself.
  `js/canonical.js`, `js/ladder.js` — generated; do not edit.
- `dist/` — **what the live site serves**: `index.html`, one generated `js/sim.js` and a byte-identical copy of
  `LICENSE.txt`. Committed
  already built by `tools/build.js`; nothing runs at deploy time. See `PUBLISHING.md`.
- `tools/` — Node scripts for building `dist/`, tracing, calibrating, verifying and rendering
  contact sheets. Not published.
- `reference-points-v0.1.png`, `cases-v0.1.png`, `pressure-ladder-v0.1.png` — the contact sheets.
- `SPEC.md`, `STATUS.md`, `DECISIONS.md`, `HANDOFF.md`, `CLAUDE.md`, `PUBLISHING.md` — the locked
  spec, the current state, why, how to continue, and what the public site may serve. Not published.

Every new version: update the footer version number and 'Last updated: Month Year'.

© 2026 Yuriy Bronshteyn. All rights reserved.
