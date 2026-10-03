# POCUS Cardiac Simulator — context for continuing this work

© 2026 Yuriy Bronshteyn, MD, FASE. Read `STATUS.md` (current state) and `SPEC.md` (locked decisions) before changing anything. `HANDOFF-2.md` is the anatomy-session handoff and still describes the engine accurately.

## The user
Yuriy Bronshteyn, MD, FASE — intensivist, anaesthesiologist, echocardiographer, Duke. He is the clinical authority: never teach him echo; ask him to lock conventions. Explain technical matters at a high-school level, concisely; point out contradictions early. He is non-technical: no Terminal, no Node, never ask him to run a command. Two Macs used alternately — every instruction must work from either. Delivery is a zip with a unique versioned name (`pocus-simulator-vX.Y.zip`), the same-named folder inside, and the version in the footer; he uploads the folder's contents on github.com (Add file → Upload files → commit to main) and Netlify redeploys.

## Ground rules
1. **No build step, no frameworks, no ES modules, no CDN.** Plain `<script>` tags exposing `window.TEE.*`; must run from `file://`.
2. **One heart model.** The echo image, the scoring and the 3D inset all read `js/anatomy.js` + `js/body.js`. If a view looks wrong, fix the anatomy or the view target, never the pixels.
3. **`js/canonical.js` is generated.** After any change to `anatomy.js`, `body.js`, `tte.js` or `views.js`: `node tools/calibrate.js` (batches of 4–5 views; ~60 s each) then `node tools/verify.js`. Report the verify output; never report a view as fixed without rendering it (`tools/tte-sheet.js --canon` + `tools/sheet.py`) and looking.
4. **Measure before changing.** Write the numeric trace first (areas, blocked depth, shadow fraction, plane angle). The previous sessions lost most of their budget adjusting shapes by eye.
5. **Scoring stays route-independent** within a window: the learner's physical plane (`pose.Nc`) is compared with the canonical plane in heart space. Shadowed pixels never count.
6. **Every view target needs `right`/`left` terms**, or the mirrored plane is chosen arbitrarily.
7. Standing conventions for Yuriy's apps: per-item feedback through Netlify Forms (`view-feedback`), light email sign-in in localStorage, footer credit "Created by Yuriy Bronshteyn, MD, FASE, with co-creators Dr. Sundar Krishnan and Dr. Omar Al-Qudsi" + © 2026 + version, teaching-tool disclaimer, light and dark mode, no horizontal scroll at 390 px, clickable controls first with keyboard shortcuts in addition.

## Publishing — read before every delivery
The repo root is the annotated master and **must never be published**. `netlify.toml`
publishes `dist/` only; `node tools/build.js` generates it (bundle + minify + mangle locals
+ CANON to base64 + global renamed TEE→PCS) and it is **committed already built** — Netlify
runs no commands. Rebuild `dist/` and run `POCUS_BUNDLE=dist/js/sim.js node tools/verify.js`
(must match plain verify line for line) as the LAST step before zipping. Never set
`publish = "."`. Full rationale: claude/PUBLISHING.md in the project.

## Architecture
- **Frames.** Body frame: +X patient left, +Y anterior, +Z cranial, mm, origin at the mitral annulus centre; the heart is fixed in it. The torso is authored in a torso frame = body + (dx, dy); rolling the patient shifts the torso, not the heart (`Body.setPosition`, driven by `TTE.positionFor(window)` with an optional global override `TTE.setPosition`).
- **Probe.** `tte.js`: state `{u, v, rot, fan, rock, press}` per window; order rotate → fan → rock; `pose()` returns `{tip, n, L, N, Nc, i, t}`. `L`/`N` follow the screen convention (cardiology = indicator screen right; EM flips); `Nc` and `i` are physical and are what scoring uses.
- **Image.** `echo.js` rasterises a 90° sector; a pre-pass marks everything behind bone or air as SHADOW, which is counted so `blockedFraction()` works.
- **Views.** `views.js`: 6 basic + 12 advanced. `Views.health(id)` renders the canonical state and checks every required structure is visible (≥30 % of its wanted area; valves ≥0.08 cm²), no excluded structure >1.5 cm², and that the state scores 3★ against itself. `Views.shown(v)`: basic always, advanced only when healthy — hidden views are never named in Explore. `Views.WANT` is shared with `tools/calibrate.js`.
- **Interface.** `torsoui.js` draws the chest from `Body.P` (ribs, sternum, costal margin are the model's own formulas), the window boxes from `TTE.WINDOWS`, the footprint + rotation ring, the tilt pad (x = rock, y = fan) and the press gauge; `app.js` wires modes. `scene3d.js` draws the heart mesh, a chest wireframe, the probe and the textured sector, and provides the heart silhouette for the chest drawing.
- **High-detail pass (v0.11).** After the probe settles, `app.js` re-renders at 2× then 4× pixel density in timeslices via `Echo.rasterBegin/rasterRows/rasterRefineRows/shadeRows`; display-only — scoring rasters in `views.js` stay at 1.2 mm/px. Bezel **Detail** control (auto/2/4/off, `pocussim.detail`).
- **Phone as probe (v0.11).** `probe.html` + `probepage.js` on the phone; `motion.js` decomposes the phone's orientation (relative to a zeroed grip) into rotate → fan → rock in the sim's own order; `link.js` pairs via public MQTT-over-WebSocket brokers (hand-rolled client) and upgrades to a WebRTC data channel, relay as fallback; `qr.js` draws the pairing QR. Desktop side wired in `app.js` (Phone probe button); frames use the normal `app.set` path, so scoring is untouched. Angles land on the window's home state; window switches re-zero the phone.

## Tools (Node, in `tools/`)
`verify.js` (run always), `calibrate.js`, `tte-sheet.js` + `sheet.py` (contact sheet of any states or all canonical views), `load.js` (loads the browser scripts into Node; `POCUS_BUNDLE=dist/js/sim.js` loads the built bundle instead), `build.js` (generates `dist/` — see Publishing), `test-motion.js` (phone-angle decomposition vs `tte.js`), `test-link.js` + `mini-broker.js` (offline pairing-layer check).

## What is next
See `STATUS.md` → "Known problems, in order". Anatomy phase first item: add a shadow/centre-ray term to the calibration objective before recalibrating anything.
