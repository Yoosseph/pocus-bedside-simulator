# Renal-GU POCUS Simulator

© 2026 Yuriy Bronshteyn, MD, FASE

A free, browser-based simulator for learning kidney and bladder point-of-care ultrasound: each kidney in long and short axis with hydronephrosis by grade, the bladder in transverse and sagittal with a Foley balloon, on a schematic adult body in which every image is computed from one model and the case you choose. Built on the protocol of Turk, Catanese, Lefler, Sparks, Bronshteyn and Bowman, *Point-of-Care Kidney and Genitourinary Ultrasound in Adults: Image Acquisition*, J. Vis. Exp. 208, e66802 (2024).

It is a teaching model, not a diagnostic device. The anatomy is schematic. The low-urine-output algorithm it teaches is a heuristic, not a diagnosis.

## This version (0.2 — engine preview, published build)

Open `index.html`. Choose a view (right or left kidney in long or short axis, bladder transverse or sagittal) and a case — the kidney's hydronephrosis (none, mild, moderate, severe), size, cortex, echogenicity and an extra finding (cysts, a mass, an extra-renal pelvis, a stone, dilated vessels, prominent pyramids); the bladder's volume (empty to distended), shape (the paper's four shape factors), Foley balloon, contents and wall; female or male — and the calibrated plane of that view is rendered on that case, with labels, the grading rule's answer on the picture, the kidney's rendered length and the bladder's counted volume and formula volume. The sweep buttons slide, rock and fan from the calibrated plane; "Find the bladder" runs the sweep Read will use to bring a small bladder and its balloon into the picture. Keys: 1–6 views, arrows and [ ] sweep, R resets, F finds the bladder.

The probe controls, the torso drawing, Acquire scoring, Measure and the Read rounds are the next versions.

## The model

The FAST simulator's body (torso to the pubis, ribs, diaphragm, liver, spleen, both kidneys, bladder, uterus or prostate, bowel), with the kidney interior authored here: twelve medullary pyramids, a collecting system that dilates with the grade (black branches, then a hand with a bright rim, then one cavity that thins the cortex), the hilum with its vein, and the extras. The bladder is a rounded box whose squareness is its shape, built so that the paper's factor times its three diameters equals its counted volume; a Foley balloon of 10 mL rests on its floor with the catheter through the neck.

## Views

Six Acquire targets: right kidney long and short axis, left kidney long and short axis, bladder transverse and sagittal. Abdominal screen convention: indicator marker on the left of the screen; toward the head in the long-axis and sagittal views, anterior in the short-axis views, toward the patient's right in the transverse bladder view.

## Files

`js/` — the engine (`vec`, `anatomy`, `body`, `echo`, `tte`; shared with the cardiac, gastric and FAST simulators), the FAST organs (`gastric`, `abdomen`, `windows`), this app's `renal`, `views`, `preview`, and the generated `canonical` and `bladder` tables. `tools/` — Node scripts that trace, count, calibrate and verify the model. `SPEC.md` — the locked decisions. `STATUS.md`, `DECISIONS.md`, `HANDOFF.md`, `CLAUDE.md` — the state of the work. The four `*-v0.1.png` contact sheets — what the model renders.

## Publishing

Static files; nothing runs at deploy time. Upload the folder's contents to the `renal-simulator`
repository on github.com; Netlify publishes **`dist/`** (`netlify.toml`), the generated folder that
`tools/build.js` writes and that is committed already built. The repo's notes, specs, tools and
contact sheets stay in the repository and never reach the live URL. See `PUBLISHING.md` — including
its account of what this does and does not protect.
