# Publishing this app — what the live site may serve

© 2026 POCUS Bedside Simulator contributors. All rights reserved. The project-wide rule was decided 13 Sep 2026 and first applied
to the POCUS Cardiac Simulator at v0.10, then to the DVT module at v0.4 and the gastric one at
v0.3; this is its application to the Renal-GU POCUS Simulator, from v0.2.

## What was exposed before v0.2

`netlify.toml` had `publish = "."`, so the whole repository went to the public URL. Anyone who
guessed a filename could read:

- **The reasoning.** `SPEC.md` — every locked clinical decision, the hydronephrosis grade sizes and
  how the collecting system is built *backwards* from them, the bladder shape-factor fitting, the
  scoring tolerances, and the ⟨tune⟩ markers that say exactly which numbers are still guesses.
  `STATUS.md` — the findings list and the "known gaps" section, which admits in plain English which
  views are compromised by rib shadow and by how much. `DECISIONS.md` — every engineering decision
  with the fault that forced it. `HANDOFF.md` — the mistakes, the near-misses and where the budget
  went. `README.md`.
- **The assistant instructions.** `CLAUDE.md`, which also describes how Yuriy works — non-technical,
  no terminal, two Macs, the GitHub account, the deployment steps.
- **The method.** The whole of `tools/`: `calibrate.js` (the calibration objective itself — the
  shadow term, the unshadowed-organ term, the weights, the seeds), `verify.js` (every ground-truth
  test and its threshold), `case.js` (how the bladder tables are counted and the squareness fitted
  to the paper's factors), `trace.js`, `tte-sheet.js`, `sheet.py`, `load.js`, and `regress.js`,
  which names the sibling apps and their folder layout.
- **The pictures.** Four contact sheets, 5.2 MB: every calibrated view, all four grades, every
  mimic and every bladder state, labelled.
- **The annotated sources.** All nineteen files in `js/` — 197 KB across the fourteen the page
  loads, of which about 22 % (45 KB, 185 whole lines) is comment. The comments are the real
  giveaway: they explain *why* each number is what it is, which the code never does.
- **Another app's source.** Five of those nineteen files — `app.js` (49 KB), `torsoui.js`,
  `scene3d.js`, `profile.js`, `feedback.js`, 89 KB in all — are the **Gastric Ultrasound
  Simulator's** complete interface, carried over with the FAST package as the starting point for
  this app's interface. This page never loads them, so publishing the renal site was publishing
  the gastric app's interface source. The build removes them for free: it bundles only what
  `index.html` actually loads, and reports what it left out on every run.

## The rule

1. `netlify.toml` publishes `dist/`. Never `.`.
2. `tools/build.js` generates `dist/`. It reads the script list out of `index.html` in real load
   order, repacks the three generated data files as base64 JSON, strips every comment, renames
   local variables and functions to short meaningless names, renames the shared namespace (whose
   name advertised the engine this grew from), concatenates the files — semicolon-separated — into
   one `js/sim.js` under a short copyright banner, and writes `dist/index.html` with that single
   script tag and every other byte of the markup verbatim.
3. `dist/` is committed **already built**. Yuriy runs no commands and `netlify.toml` has no build
   command, so nothing runs at deploy time: Netlify only serves files.
4. **Rebuild `dist/` and re-run the checks against it as the last step before zipping any
   delivery.** A stale `dist/` means the live site quietly keeps the old code — this is the main
   way the setup fails. `tools/verify.js` prints `STALE PUBLISH` if `dist/js/sim.js` is older than
   `index.html`, `styles.css`, `tools/build.js` or anything in `js/`.
5. Keep writing comments freely in the source. They never ship, so the annotated master stays as
   readable as it has always been.

`tools/build.js` has no dependencies — plain `node`, nothing to install — because a build that
cannot be run is a build that silently stops being run. (`tools/compare.js` needs Playwright; it is
the only tool here that does.)

## What the build must never do

- Change behaviour by any amount. Two checks below.
- Rename an object property or an object key. Cross-file sharing happens only through namespace
  properties, `tools/verify.js` reads the bundle by those same names, and bracket access
  (`CANON[id]`, `K.BLADDER.shapes[shape]`) reaches properties through strings.
- Change a `localStorage` key. This app has exactly one — `renalsim.theme` — and the build compares
  the list before and after and throws if it differs. A changed key loses the learner's saved theme
  (and, once sign-in arrives, their progress).
- Change **any** string literal in a hand-written file. The build compares the whole multiset
  before and after. The three generated data files are exempt, because packing folds their JSON
  into one base64 literal; their content is guaranteed instead by a key-order-aware deep-equality
  check and a base64 round-trip inside `repack()`.
- Drop or alter the hidden `view-feedback` Netlify form. The build extracts it from the source
  markup and from its own output and throws unless the two are byte-identical; if it were dropped,
  feedback would silently stop arriving.
- Rename anything reachable from a string, the markup or the stylesheet.

### The one deliberate data change

`vec.js` carries `TEE.ENGINE = { version, files, since }`. The `since` string read
*"fast-simulator-v0.1 (gastric-simulator-v0.1 engine + torso-around-the-body, pelvis, flank ribs,
…)"* — a plain-English account of this app's lineage and of what the engine gained on the way. The
build blanks that one string and reports it on every run. Nothing reads it: `verify.js` and
`regress.js` both read `ENGINE.version`, which is untouched, and the app never displays it. It is
the single exception to "no string literal changes", and the guard is written to allow exactly this
one difference and nothing else.

### Why the renaming is safe without a full scope analysis

A name is renamed only if it is **declared** somewhere (`var`, a function name, a parameter, a
`catch` binding) **and** is never used as a property or an object key anywhere in the bundle **and**
never appears inside any string, the markup or the stylesheet. Such a name is necessarily a local,
and a local cannot be reached by name from outside: this codebase has no `eval`, no `with`, no
`new Function` (asserted — the only matches were inside comments) and every file is an IIFE in
strict mode. The new names are drawn from a shape (`_0`, `_a`, `_1f`, …) checked to occur nowhere in
the source, so a renamed name can never collide with a kept one — the one way a scope-free rename
could break. The namespace is the single deliberate exception, allowed only after the build proves
that name appears in no string, no markup and no CSS.

The source has exactly one regex literal (`/input|textarea|select/i`, in the keyboard handler). A
`/` is the one genuinely ambiguous character for a tokenizer, so the build compiles every token it
read as a regex and reports the count, and refuses if one does not compile.

At v0.2: **415 of 1384 identifiers renamed**, 969 kept (properties, keys, globals, reserved words,
and anything named in the markup or a string). 193 KB of source across fourteen files became a
135 KB bundle.

At v0.3 (the interface): **542 of 1822 identifiers renamed**, 1280 kept; 280 KB of source across
seventeen files → a 194 KB bundle; six regex literals (the interface adds five), each compiled;
localStorage keys `renalsim.theme`, `.detail`, `.convention`, `.profiles.v1`, `.current.v1`, all
unchanged by the build. The gastric app's interface copies are no longer in `js/` at all.

## Verification, every time

```
node tools/build.js
node tools/verify.js                                > a.txt
RENAL_BUNDLE=dist/js/sim.js node tools/verify.js    > b.txt
```
`b.txt` must match `a.txt` line for line, ignoring the two raster-timing lines (which vary run to
run) and the `dist/ is current` line (master-only). `RENAL_BUNDLE` makes `tools/load.js` run the
single published bundle instead of the master files, with **no DOM at all** (since v0.3, as in
FAST): the two interface files that touch the page begin with `if (!G.document) return;`, so in
Node they do nothing. (v0.2 needed a no-op DOM proxy because `preview.js` wired itself up
unconditionally; it is gone.) It discovers the renamed namespace rather than assuming it. Every check in `verify.js` is therefore applied to the code the public actually gets.

Then `node tools/compare.js` opens `index.html` and `dist/index.html` side by side from `file://`,
drives both through the same sixty-four states — every view, every grade, every extra finding,
every bladder volume, shape, Foley, contents, wall and sex, the sweep buttons, the bladder-finding
sweep and eight keyboard shortcuts — and after each compares the ultrasound canvas as a PNG, the
readout text and which buttons are pressed, at 1400 px light and 390 px dark.

At v0.2: **81 of 81 verify lines identical**, both runs exit 0; **130 of 130 browser comparisons
identical**, including both full-page screenshots byte for byte (553,157 and 217,499 bytes); no
console errors in either copy; `dist/index.html` loads clean from `file://`.

Nothing in this app is random: the speckle is a deterministic hash of the world coordinate, and the
preview has no generated case. Every comparison is therefore exact, with nothing excused.

At v0.3 `tools/compare.js` was rewritten from FAST v0.8's for the new page: 38 states (every view,
every case button clicked, the left kidney's buttons, cardiac convention, labels off, depth) each
comparing the ultrasound canvas, both body drawings' SVG, the readouts, the nearest-view card, the
image line, the pressed buttons and the case line; six interactions (the 2× and 4× high-detail
pass, freeze, two guided moves, help, the keyboard); full pages at 1400 px light and 390 px dark
with no horizontal scroll. **318 of 318 comparisons identical**, no console errors. `tools/check.js`
runs build, both verifies (compared line for line), regress, compare and shot-body in order.

## The honest limit

**This is a speed bump, not protection.** The code runs in the reader's browser, so it can be
recovered by anyone determined.

What the build removes outright, because it is simply not served any more: every design note and
spec, the decision log, the handoff, the assistant instructions, the whole of `tools/`, the four
contact sheets, the gastric app's interface, and every comment. That is the rationale, the
conventions, the calibration method and the record of what was tried and rejected — the part that
is genuinely hard to reconstruct, and the part worth the most.

What remains recoverable by a reader who works at it:

- **The algorithms.** Mangled and comment-free, but complete and running.
- **Seven tenths of the names.** 969 of 1384 identifiers keep their names, because they double as
  object keys and renaming them would break cross-file sharing. So `K.GRADE` with its
  `{ap: 26, major: 7, minor: 7, cupFrac: 0.7, cortexMin: 4}`, `K.BLADDER.shapes` with the four
  paper factors, `RULE.severeFat`, the view ids, the required-structure lists and the tolerance
  table are all readable in the published bundle.
- **The calibrated states and the counted tables.** Base64 is packing, not encryption — one `atob`
  in a console recovers all three as JSON.
- **Some lineage.** Property names such as `TTE`, `Echo`, `Gastric` and `Abdomen` survive by rule,
  and the window ids `ruq` and `luq` are FAST's, so a careful reader can still tell this grew out
  of an echo engine and a trauma app. The clinical basis was never secret: the app names its
  source protocol in the help text by design.

Two things matter more than the build, and both are already true: the GitHub repo is private, and
`LICENSE.txt` reserves all rights.

## v0.4 — the second page

`probe.html` (the phone-as-probe page) is published too: `build.js` reads its script list
(`motion`, `link`, `probepage`), bundles it into `dist/js/probelink.js` from the SAME rename pass
as `js/sim.js` (a name the two share is renamed identically), and writes `dist/probe.html` with
one script tag and every other byte verbatim. At v0.4: 628 of 2030 identifiers renamed; 317 KB
of source → a 216 KB main bundle; eleven regex literals, each compiled. `tools/test-phone.js`
serves `dist/` over http with the offline mini broker and pairs the two built pages.

