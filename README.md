# Renal-GU POCUS Simulator

© 2026 Yuriy Bronshteyn. All rights reserved.

Every new version: update the footer version number and 'Last updated: Month Year'.

A browser-based simulator for learning kidney and bladder point-of-care ultrasound: each kidney in long and short axis with hydronephrosis by grade, the bladder in transverse and sagittal with a Foley balloon, on a schematic adult body in which every image is computed from one model and the case you choose. Built on the protocol of Turk, Catanese, Lefler, Sparks, Bronshteyn and Bowman, *Point-of-Care Kidney and Genitourinary Ultrasound in Adults: Image Acquisition*, J. Vis. Exp. 208, e66802 (2024).

It is a teaching model, not a diagnostic device. The anatomy is schematic. The low-urine-output algorithm it teaches is a heuristic, not a diagnosis.

## This version (0.5 — Explore, phone probe)

v0.5 (Sep 2026): proprietary licence (LICENSE.txt), © headers, new footer; no change to the simulator.

Open `index.html`. Drive a curvilinear probe over the right flank, the left flank and the
suprapubic window: drag the footprint on the front view of the body to slide and rotate, drag
around the cross-section at the probe's height to move forward or back around a flank, and fan
and rock on the tilt pad; the gauge presses in above the pubis. Under the probe, in words, is
where the indicator points. The card names the nearest standard view and what it teaches; "In
this image" is measured on the picture. The right-hand column builds the case: each kidney's
hydronephrosis, length, cortex, echogenicity and extra finding; the bladder's volume, shape (the
paper's four factors), Foley balloon, contents and wall; the sex. Freeze and save the picture,
set its depth, switch the screen convention. Keys: arrows slide, Q/E rotate, W/S fan, A/D rock,
Z/X press, 1–3 windows, F freeze, [ ] depth, R reset, L labels.

**Phone probe:** 📱 in the Probe panel shows a code and a QR; open `probe.html` on a phone and it becomes the probe (tilt, twist, heel; drag to slide). The tilt pad and the readouts sit under the image.

Acquire scoring, Measure and the Read rounds are the next versions.

## The model

The FAST simulator's body (torso to the pubis, ribs, diaphragm, liver, spleen, both kidneys, bladder, uterus or prostate, bowel), with the kidney interior authored here: twelve medullary pyramids, a collecting system that dilates with the grade (black branches, then a hand with a bright rim, then one cavity that thins the cortex), the hilum with its vein, and the extras. The bladder is a rounded box whose squareness is its shape, built so that the paper's factor times its three diameters equals its counted volume; a Foley balloon of 10 mL rests on its floor with the catheter through the neck.

## Views

Six Acquire targets: right kidney long and short axis, left kidney long and short axis, bladder transverse and sagittal. Abdominal screen convention: indicator marker on the left of the screen; toward the head in the long-axis and sagittal views, anterior in the short-axis views, toward the patient's right in the transverse bladder view.

## Files

`js/` — the engine (`vec`, `anatomy`, `body`, `echo`, `tte`; shared with the cardiac, gastric and FAST simulators), the FAST organs (`gastric`, `abdomen`, `windows`), this app's `renal`, `views`, the interface (`torsoui`, `app`, `profile`, `feedback`), and the generated `canonical` and `bladder` tables. `tools/` — Node scripts that trace, count, calibrate and verify the model. `SPEC.md` — the locked decisions. `STATUS.md`, `DECISIONS.md`, `HANDOFF.md`, `CLAUDE.md` — the state of the work. The four `*-v0.1.png` contact sheets — what the model renders.

## Publishing

Static files; nothing runs at deploy time. Upload the folder's contents to the `renal-simulator`
repository on github.com; Netlify publishes **`dist/`** (`netlify.toml`), the generated folder that
`tools/build.js` writes and that is committed already built. The repo's notes, specs, tools and
contact sheets stay in the repository and never reach the live URL. See `PUBLISHING.md` — including
its account of what this does and does not protect.
