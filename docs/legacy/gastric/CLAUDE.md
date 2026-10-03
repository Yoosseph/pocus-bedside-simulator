# Gastric Ultrasound Simulator — context for continuing this work

© 2026 POCUS Bedside Simulator contributors. All rights reserved. Read `STATUS.md` (current state), `SPEC.md` (locked decisions and the numbers as built), `DECISIONS.md` (why) and `PUBLISHING.md` (what the live site may serve) before changing anything. `HANDOFF.md` is the build-session handoff.

## The user
Yuriy, MD, FASE — intensivist, anaesthesiologist, echocardiographer, Duke. He is the clinical authority: never teach him ultrasound; ask him to lock conventions, thresholds and what each view must contain. Explain technical matters at a high-school level, concisely; point out contradictions early. He is non-technical: no Terminal, no Node, never ask him to run a command. Two Macs used alternately — every instruction must work from either. Delivery is a zip with a unique versioned name (`gastric-simulator-vX.Y.zip`), the same-named folder inside, and the version in the footer; he uploads the folder's contents on github.com (Add file → Upload files → commit to main) and Netlify redeploys. Never reuse a zip name.

**Where the work is done decides how it ships (Yuriy, 29 Sep 2026).** In Claude Code (claude.ai/code), Claude makes the changes itself: commit on a branch, run the checks, open a pull request and merge it to `main` (Netlify redeploys) — Yuriy uploads nothing. Only in Claude Cowork does he get the versioned zip to upload on github.com.

## Ground rules
1. **No build step, no frameworks, no ES modules, no CDN.** Plain `<script>` tags exposing `window.TEE.*`; must run from `file://`.
2. **One model.** The image, the scoring, the case truth and the 3D inset all read `js/anatomy.js` + `js/body.js` + `js/gastric.js`. If a view looks wrong, fix the anatomy or the view target, never the pixels.
3. **`js/canonical.js` and `js/cases.js` are generated.** After any change to `anatomy.js`, `body.js`, `gastric.js`, `tte.js` or `views.js`: `node tools/calibrate.js` (~45 s per view), then `node tools/case.js`, then `node tools/verify.js`. Report the verify output; never report a view as fixed without rendering it (`tools/tte-sheet.js --canon` + `tools/sheet.py`) and looking.
4. **Measure before changing.** `tools/trace.js` prints the model along the stomach and down the midline ray; write or extend a trace before adjusting a shape.
5. **Ground truth defines the geometry.** A case's volume → the locked formula backwards → a target area → the distension δ from the pixel-counted table in `cases.js`. Never size the antrum by eye. `verify.js` checks every case renders within 5 % of its designed area.
6. **Scoring stays route-independent**: the learner's physical plane (`pose.Nc`) is compared with the canonical plane in body space. Shadowed pixels never count. A centre ray blocked within 40 mm fails.
7. **Every view target needs `right`/`left` terms**, or the mirrored plane is chosen arbitrarily. The stored canonical normal is the physical one (`Nc`), never the display one (the abdominal convention flips `N`).
8. **Netlify publishes `dist/`, never the repo root.** `tools/build.js` generates it and it is committed already built — nothing may run at deploy time. **Rebuild it and re-run the checks against it as the last step before zipping any delivery**; a stale `dist/` means the live site quietly keeps the old code, and that is the main way this setup fails. `verify.js` prints `STALE PUBLISH` when it spots one. Full routine and the honest limits: `PUBLISHING.md`. Keep writing comments freely — they never ship.
9. Standing conventions for Yuriy's apps: per-item feedback through Netlify Forms (`view-feedback`), light email sign-in in localStorage, footer (after the disclaimer and the credits line): "v[version] · Last updated: [Month Year] · © 2026 POCUS Bedside Simulator contributors. All rights reserved.", then the "Proprietary software. No part of this application …" notice, then "For teaching only; not medical advice and not a diagnostic device." — on both pages, teaching-tool disclaimer, light and dark mode, no horizontal scroll at 390 px, clickable controls first with keyboard shortcuts in addition.
10. **`LICENSE.txt` is the proprietary licence** (all rights reserved, Yuriy; set 29 Sep 2026). Keep it exact — `tools/build.js` copies it into `dist/`. Every hand-written source file starts with the one-line notice `© 2026 POCUS Bedside Simulator contributors. All rights reserved.` (JS/CSS `/* … */`, HTML `<!-- … -->`, Python `# …`).

## Architecture
- **Frames.** Body frame: +X patient left, +Y anterior, +Z cranial, mm, origin at the mitral annulus centre; the torso midline is x = −12. The torso never moves in this app; in right lateral decubitus the stomach shifts (`Gastric.K.RLD_SHIFT`) and its contents redistribute.
- **Probe.** `tte.js`: one window, state `{u, v, rot, fan, rock, press}`; order rotate → fan → rock; `pose()` returns `{tip, apex, R, fov, n, L, N, Nc, i, t}`. Curvilinear: `apex` is R = 60 mm behind the tip. `L`/`N` follow the screen convention (abdominal = indicator left, the default); `Nc` and `i` are physical. `TTE.setPosition()` sets the body's position immediately, not only at the next `pose()` (Measure renders a stored pose after showing the other position).
- **Image.** `echo.js` rasterises the wedge between radius R and R + depth in apex coordinates; a pre-pass (`Anatomy.blocking`) marks everything behind bone or gas as SHADOW, which is counted so `blockedFraction()` works. Structure areas fold `<sid>_W` walls into `<sid>`, so a hollow organ's area is its outer area.
- **Case.** `gastric.js`: `setCase({contents, volume|size, age, weight, bubbles})`, `targets()` (areas, grade, floor), `deltaFor(area, position)` from `TEE.CASES`; `classify()` renders the stomach at the current position's distension. Solid content carries an air layer that shadows the posterior wall by design.
- **Views.** `views.js`: 2 basic + 4 advanced, each with a `position` and a reference case; `Views.withRef(v, fn)` runs fn under them. `health(id)` renders the canonical state and checks every required structure is visible (≥30 % of its wanted area), no excluded structure >1.5 cm², and that the state scores 3★ against itself. Advanced views are hidden unless healthy.
- **Interface.** `torsoui.js` draws the abdomen from `Body.P` and the organ silhouettes from `Scene3D`; `app.js` wires Explore (case controls, nearest view, guided moves), Acquire and Measure (freeze, calipers in raster mm, grade, truth from a blocking-off raster of the frozen pose). `scene3d.js` draws the organs, the wedge textured with the live image, and the probe.
- **Sharper image (v0.4).** After the settled 1× render, `app.js` re-renders at 2× then 4× in ~12 ms timeslices through `Echo.rasterBegin/rasterRows/rasterRefineRows/shadeRows`; the synchronous `Echo.raster()`/`shade()` are unchanged and byte-identical to v0.3, and nothing that scores or measures uses the HD path. `Detail` on the bezel (Auto/High/Max/Off, key `gastricsim.detail`).
- **Phone as probe (v0.4).** `probe.html` + `js/motion.js` (orientation → rot/fan/rock), `js/link.js` (MQTT-over-WSS rendezvous, topic prefix `gsim1/`, WebRTC upgrade), `js/qr.js`, `js/probepage.js`; the desktop side is the "phone as probe" block in `app.js`. Frames go through `app.set` like the keyboard. Motion mapping and the flat-aligned start are locked by Yuriy's POCUS field tests — copy, never re-derive (DECISIONS.md, 22 Sep).

## Tools (Node, in `tools/`)
`build.js` (generates `dist/` — both bundles and both pages; no dependencies), `verify.js` (run always; `GASTRIC_BUNDLE=dist/js/sim.js node tools/verify.js` runs the same checks against the published bundle), `compare.js` (browser-level master-versus-`dist/` comparison; needs Playwright), `test-motion.js`, `test-link.js` + `mini-broker.js` (offline phone-probe checks), `test-phone.js` (pairing end to end on the built pages; needs Playwright), `calibrate.js`, `case.js`, `trace.js`, `tte-sheet.js` + `sheet.py`, `load.js` (loads the browser scripts into Node in the same order as `index.html`, or the single bundle when `GASTRIC_BUNDLE` is set).

## The delivery routine, in order
```
node tools/calibrate.js && node tools/case.js     # only if the model changed
node tools/build.js                               # ALWAYS — regenerates dist/
node tools/verify.js                              # must end "all views pass" and not "STALE PUBLISH"
GASTRIC_BUNDLE=dist/js/sim.js node tools/verify.js   # must match the line above, line for line
node tools/compare.js                             # must end "all N comparisons identical"
node tools/test-motion.js && node tools/test-link.js && node tools/test-phone.js   # v0.4: all must pass
```
then bump the footer version in `index.html` and `probe.html`, **rebuild** (the footer change makes `dist/` stale), and zip.

Every new version: update the footer version number and 'Last updated: Month Year'.

## What is next
See `STATUS.md` → "Known gaps, in order".
