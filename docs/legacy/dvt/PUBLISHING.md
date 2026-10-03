# Publishing this app — what the live site may serve

© 2026 POCUS Bedside Simulator contributors. All rights reserved. The project-wide rule was decided 13 Sep 2026 and first
applied to the POCUS Cardiac Simulator at v0.10; this is its application to the DVT module,
from v0.4.

## What was exposed before v0.4

`netlify.toml` had `publish = "."`, so the whole repository went to the public URL. Anyone who
guessed a filename could read:

- **The reasoning.** `SPEC.md` (every locked clinical convention and threshold, with the ⟨tune⟩
  markers showing exactly which numbers are still guesses), `STATUS.md`, `HANDOFF.md`,
  `DECISIONS.md` (every engineering decision and the faults behind it), `README.md`.
- **The assistant instructions.** `CLAUDE.md`, which also describes how Yuriy works.
- **The method.** `tools/calibrate.js` (the calibration objective), `tools/verify.js` (every
  ground-truth test and its threshold), `tools/case.js`, `tools/trace.js`, `tools/tte-sheet.js`,
  `tools/sheet.py`, `tools/load.js`, and `tools/regress.js` — which names the four sibling apps.
- **The pictures.** `reference-points-v0.1.png`, `cases-v0.1.png`, `pressure-ladder-v0.1.png`.
- **Code this app does not even run.** `js/body.js` (the whole FAST torso model) and
  `js/app.js`, `js/torsoui.js`, `js/scene3d.js`, `js/profile.js`, `js/feedback.js` (the gastric
  app's entire interface). None are loaded by `index.html`; all were being served.
- **The annotated sources**, whose comments explain every clinical decision in plain English —
  far more revealing than the code itself, which only shows *what* it does, never *why*.
- `styles.css`, which `index.html` does not reference, and the stale `netlify.toml` header
  comment, which still said "Renal-GU POCUS Simulator".

## The rule

1. `netlify.toml` publishes `dist/`. Never `.`.
2. `tools/build.js` generates `dist/`. It reads the script list out of `index.html` in real load
   order, strips every comment, renames local variables and functions to short meaningless
   names, renames the shared namespace (whose name advertised the engine this grew from), packs
   the generated tables to base64, concatenates the files — semicolon-separated — into one
   `js/sim.js` under a short copyright banner, and writes `dist/index.html` with that single
   script tag and every other byte of the markup verbatim. It also copies `LICENSE.txt` into
   `dist/` byte for byte and checks the copy is identical. `dist/` holds exactly three files:
   `index.html`, `js/sim.js` and `LICENSE.txt`.
3. `dist/` is committed **already built**. Yuriy runs no commands and `netlify.toml` has no
   build command, so Netlify only serves files.
4. **Rebuild `dist/` and re-run the checks against it as the last step before zipping any
   delivery.** A stale `dist/` means the live site quietly keeps the old code — this is the main
   way the setup fails. `tools/verify.js` now prints `STALE PUBLISH` if `dist/` is older than
   any source it is built from.
5. Keep writing comments freely in the source. They never ship.

`tools/build.js` has no dependencies — plain `node`, nothing to install — because a build that
cannot be run is a build that silently stops being run.

## What the build must never do

- Change behaviour by any amount. Two checks below.
- Rename an object property or a key. Cross-file sharing happens only through namespace
  properties, and `tools/verify.js` reads the bundle by those same names.
- Change a `localStorage` key. (This app stores nothing yet; `dvtsim.*` arrives with sign-in.)
- Drop a hidden Netlify feedback form from the markup. (This app has none yet; the form arrives
  with the Phase B interface. `build.js` copies the markup verbatim apart from the script tags,
  so a form will survive, but check it after adding one.)
- Rename anything that appears inside a string literal or in `index.html`. `build.js` collects
  every word from every string and from the markup and refuses to rename any of them.

## Verification, every time

```
node tools/build.js
node tools/verify.js  >  a.txt
DVT_BUNDLE=dist/js/sim.js node tools/verify.js  >  b.txt      # must match a.txt line for line,
                                                              # ignoring the two raster timings
```
then load `index.html` and `dist/index.html` in headless Chromium, drive the same states, and
compare the canvas and the leg map byte for byte.

At v0.4: 106 verify lines identical; four states (default; point 4 with a bright occlusive clot,
pressed; the right leg at point 5 with a Baker's cyst; point 2 in long axis, slid 30 mm, deep
habitus) byte-identical in both the ultrasound canvas and the leg map; no console errors in
either; `dist/` loads clean from `file://`.

## The honest limit

**This is a speed bump, not protection.** The code runs in the reader's browser, so it can be
recovered by anyone determined.

What the build removes outright, because it is simply not served any more: every design note and
spec, the assistant instructions, the whole of `tools/`, the contact sheets, the unused FAST
torso and gastric interface, and every comment. That is the rationale, the conventions, the
method and the record of what was tried and rejected — the part that is genuinely hard to
reconstruct.

What remains recoverable by a reader who works at it:

- **The algorithms.** Mangled and comment-free, but complete and running.
- **The numbers.** 433 of 957 local names were renamed; the rest are names the build could not
  prove safe to touch, chiefly because they double as object keys. Every namespace property
  keeps its name by rule, so `K.COLLAPSE = 0.6`, `K.ADEQUATE = 0.7` and `K.ART_INDENT = 0.1`
  are all readable in the published bundle, as are the vessel node tables.
- **The calibrated states and the pressure ladder.** Base64 is packing, not encryption — one
  `atob` in a console recovers them as JSON.
- **Two lineage words.** `'cardiac'` and `'abdominal'` survive as the screen-convention values
  because the code compares against them at runtime; renaming them would change behaviour.
  Property names such as `TTE` survive for the same reason.

Two things matter more than the build, and both are already true: the GitHub repo is private,
and `LICENSE.txt` reserves all rights.
