# Publishing this app — what the live site may serve

© 2026 POCUS Bedside Simulator contributors. All rights reserved. The project-wide rule was decided 13 Sep 2026 and first
applied to the POCUS Cardiac Simulator at v0.10, then to the DVT module at v0.4; this is its
application to the Gastric Ultrasound Simulator, from v0.3.

## What was exposed before v0.3

`netlify.toml` had `publish = "."`, so the whole repository went to the public URL. Anyone who
guessed a filename could read:

- **The reasoning.** `SPEC.md` — every locked clinical decision, the Perlas formula and the fact
  that the model is built *backwards* from it, the full case table, the anatomy depths, and the
  six ⟨tune⟩ markers that say exactly which numbers are still guesses. `DECISIONS.md` — every
  engineering decision with the fault that forced it. `STATUS.md` — the designed-versus-rendered
  case table and the "known gaps" list, which admits in plain English which two views are not
  textbook images. `HANDOFF.md` — the mistakes and where the budget went. `README.md`.
- **The assistant instructions.** `CLAUDE.md`, which also describes how Yuriy works.
- **The method.** The whole of `tools/`: `calibrate.js` (the calibration objective itself — the
  shadow term, the fraction-missing term, the weights), `verify.js` (every ground-truth test and
  its threshold), `case.js` (how the δ ↔ area table is pixel-counted), `trace.js`,
  `tte-sheet.js`, `sheet.py`, `load.js`.
- **The pictures.** `reference-views-v0.1.png`, the contact sheet of all six calibrated views.
- **The annotated sources.** All fourteen files in `js/`, comments and all. The comments are the
  real giveaway: they explain *why* each number is what it is, which the code never does.

Unlike the DVT module, this app served no dead code — `index.html` loads all fourteen scripts.

## The rule

1. `netlify.toml` publishes `dist/`. Never `.`. From v0.4 `dist/` holds exactly six files — `index.html`, `probe.html`, `styles.css`, `LICENSE.txt`, `js/sim.js`, `js/probelink.js` — and the build refuses to finish if anything else lands there.
2. `tools/build.js` generates `dist/`. It reads the script list out of `index.html` in real load
   order, repacks the two generated data files as base64 JSON, strips every comment, renames
   local variables and functions to short meaningless names, renames the shared namespace (whose
   name advertised the engine this grew from), concatenates the files — semicolon-separated —
   into one `js/sim.js` under a short copyright banner, and writes `dist/index.html` with that
   single script tag and every other byte of the markup verbatim.
3. `dist/` is committed **already built**. Yuriy runs no commands and `netlify.toml` has no build
   command, so nothing runs at deploy time: Netlify only serves files.
4. **Rebuild `dist/` and re-run the checks against it as the last step before zipping any
   delivery.** A stale `dist/` means the live site quietly keeps the old code — this is the main
   way the setup fails. `tools/verify.js` prints `STALE PUBLISH` if `dist/js/sim.js` is older
   than `index.html`, `styles.css`, `tools/build.js` or anything in `js/`.
5. Keep writing comments freely in the source. They never ship, so the annotated master stays as
   readable as it has always been.

`tools/build.js` has no dependencies — plain `node`, nothing to install — because a build that
cannot be run is a build that silently stops being run.

## What the build must never do

- Change behaviour by any amount. Two checks below.
- Rename an object property or an object key. Cross-file sharing happens only through namespace
  properties, `tools/verify.js` reads the bundle by those same names, and bracket access
  (`state[k]`, `d.acquire[id]`) reaches properties through strings.
- Change a `localStorage` key. All four — `gastricsim.theme`, `gastricsim.convention`,
  `gastricsim.profiles.v1`, `gastricsim.current.v1` — are compared before and after, and the
  build throws if the list changes. A changed key loses every learner's saved progress.
- Drop or alter the hidden `view-feedback` Netlify form. The build extracts it from the source
  markup and from its own output and throws unless the two are byte-identical; if it were
  dropped, feedback would silently stop arriving.
- Rename anything reachable from a string, the markup or the stylesheet.

### Why the renaming is safe without a full scope analysis

A name is renamed only if it is **declared** somewhere (`var` / `let` / `const`, a function name,
a parameter, a `catch` binding) **and** is never used as a property or an object key anywhere in
the bundle. Such a name is necessarily a local, and a local cannot be reached by name from a
string or from the markup: there is no `eval`, no `with`, and every file is in strict mode. The
new names are drawn from a shape (`_0_`, `_a_`, `_1f_`, … since v0.4; `link.js` uses the old `_x` shape for its private members) that occurs nowhere in the source, which
is checked, so a renamed name can never collide with a kept one — the one way a scope-free
rename could break. The namespace itself is the single deliberate exception, allowed only after
the build proves the name appears in no string, no markup and no CSS.

At v0.3: **432 of 1286 identifiers renamed**, 853 kept (properties, keys, globals, reserved
words, and anything named in the markup or a string). 178 KB of source across fourteen files
became a 138 KB bundle.

At v0.4: **554 of 1546 identifiers renamed**, 991 kept, across both bundles analysed together
(`js/sim.js` from seventeen files, `js/probelink.js` from three). `dist/` is exactly six files,
enforced by an allow-list at the end of the build.

## Verification, every time

```
node tools/build.js
node tools/verify.js                                > a.txt
GASTRIC_BUNDLE=dist/js/sim.js node tools/verify.js  > b.txt
```
`b.txt` must match `a.txt` line for line, ignoring the two raster-timing lines (which vary run to
run) and the `dist/ is current` line (master-only). `GASTRIC_BUNDLE` makes `tools/load.js` run
the single published bundle instead of the nine master engine files, inside a no-op DOM, so
every check in `verify.js` is run against the code the public actually gets.

Then `node tools/compare.js` — needs Playwright, unlike everything else — opens `index.html` and
`dist/index.html` side by side from `file://`, drives both through the same fifteen states across
all three modes, and compares the ultrasound canvas, the 3D inset, the abdomen drawing, the
readouts and the teaching text, plus four click-through interactions and two full-page
screenshots.

At v0.3: **25 of 25 verify lines identical**, both runs exit 0; **96 of 96 browser comparisons
identical**, including the light 1400 px and dark 390 px full-page screenshots byte for byte; no
console errors in either copy; `dist/index.html` loads clean from `file://`.

The one thing that legitimately differs between two page loads is the Measure mode's randomly
generated case — its age and weight, and the formula readout derived from them. `compare.js`
compares the frozen image, the thumbnail of the other position and the caliper geometry, all of
which are deterministic, and leaves the random case alone.

## The honest limit

**This is a speed bump, not protection.** The code runs in the reader's browser, so it can be
recovered by anyone determined.

What the build removes outright, because it is simply not served any more: every design note and
spec, the decision log, the handoff, the assistant instructions, the whole of `tools/`, the
contact sheet, and every comment. That is the rationale, the conventions, the calibration method
and the record of what was tried and rejected — the part that is genuinely hard to reconstruct,
and the part worth the most.

What remains recoverable by a reader who works at it:

- **The algorithms.** Mangled and comment-free, but complete and running.
- **Two thirds of the names.** 853 of 1286 identifiers keep their names, because they double as
  object keys and renaming them would break cross-file sharing. So `K.FLOOR = 3.0`,
  `K.GRADE_CSA = 10`, `K.SUP_FRAC`, `K.RISK = 1.5` and `FORMULA: {a: 27.0, b: 14.6, c: 1.28}` are
  all readable in the published bundle, as are the view ids, the required-structure lists and the
  tolerance table.
- **The calibrated states and the δ ↔ area table.** Base64 is packing, not encryption — one
  `atob` in a console recovers both as JSON.
- **Some lineage.** The Perlas formula is named in the footer disclaimer and in the help text by
  design, so the clinical basis was never secret. `'cardiac'` and `'abdominal'` survive as the
  screen-convention values because the code compares against them at runtime, and property names
  such as `TTE`, `Echo` and `Gastric` survive by rule — so a careful reader can still tell this
  grew out of an echo engine.

Two things matter more than the build, and both are already true: the GitHub repo is private, and
`LICENSE.txt` reserves all rights.
