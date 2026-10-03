# Scans — the four other simulators, stripped and fused onto our engine

Each folder here is one of Yuriy Bronshteyn's simulators (proprietary, © 2026 Yuriy Bronshteyn,
see `LICENSE.txt` at the root), stripped the way the renal repo was: the 2D interface, the
publishing setup and everything else the bedside app replaces are gone; what is left is only the
engine logic **our shared engine (`js/`, the renal engine) does not already have**, plus the
proof tools.

| scan | source (commit) | own engine files (`scans/<id>/js/`) | taken from our `js/` |
|---|---|---|---|
| gastric | gastric-simulator v0.7 (a3f084e) | anatomy, body, gastric, windows\*, views, canonical, cases | vec, echo, tte |
| cardiac | pocus-simulator v0.11 (5fb42cd) | anatomy, body, echo, tte, views, canonical | vec |
| dvt | DVT-sim v0.5 (a99c3f8) | leg, echo, tte, windows, views, canonical, ladder | vec, anatomy |
| lung | lung-POCUS v0.10 (a23615c) | lung, basal, echo (`TEE.LungEcho`), phenotypes | vec |

\* `scans/gastric/js/windows.js` is the only new file: the gastric app's epigastric window table,
copied number for number out of its own `tte.js`, registered with the shared `tte.js`'s
`setWindows()` (the shared `tte.js` keeps window tables in a per-app file; the gastric app
predates that split).

`scan.json` gives each scan's load order and which files are shared. The app loads a scan in
its own Web Worker (same rule as the renal engine: unchanged, `importScripts`, that order), so
two engines whose `body.js` differ never meet. **Our `js/` is not touched**; `tools/engine-lock.js`
now locks the scans' files too.

## How "what we don't have" was decided — measured, not guessed

For every engine file a scan shares by name with our `js/`, the scan's own `verify.js` was run
with our file in place of the scan's. A file was dropped from the scan only if the output stayed
**identical line for line** (timings aside). Results (3 Oct 2026):

| file swapped for ours | gastric | cardiac | dvt | lung |
|---|---|---|---|---|
| vec | identical | identical | identical | identical (194 checks) |
| anatomy | passes, robustness 30→18/30 — **kept own** | crashes (`A.tube`) — own | identical | — |
| body | passes, shadow % moves 1–3 points — **kept own** | 4 failures — own | not used (leg.js) | — |
| gastric | crashes (older v0.4 copy in our js/) — own | — | — | — |
| echo | identical | crashes (`A.blocking`) — own | 7 failures (no linear array in ours) — own | separate renderer |
| tte | identical, with windows.js | crashes — own (older API) | crashes (no linear array) — own | — |

So: renal's shared engine (2026-09-23.2) is the newest; DVT's engine is the shared engine of
13 Sep plus a linear-array branch; gastric runs on our echo/tte; cardiac predates the shared
engine almost entirely; lung has its own small renderer.

`node tools/scans-verify.js` re-runs every scan's `verify.js` and compares it with
`verify.reference.txt` — the **original repository's** own output, recorded before stripping.
All four match. The cardiac reference ends `1 FAILURES, 7 warnings` (SC4C) — that failure is the
original app's, inherited unchanged.

## What was removed (restore from the original repos if ever needed)

All four: `index.html`, `probe.html`, `styles.css`, `dist/`, `netlify.toml`, `robots.txt`, the
2D interface (`app.js`, `torsoui.js`, `scene3d.js`, `legui.js`, `preview.js`), profiles and
feedback (`profile.js`, `feedback.js`), the phone-as-probe pairing (`motion.js`, `link.js`,
`qr.js`, `probepage.js`), the build/release/publish tools (`build.js`, `release.js`,
`audit-publish.js`, `compare*.js`, `engine-hash.js`, `test-link.js`, `test-motion.js`,
`test-phone.js`, `mini-broker.js`, `shot-body.js`, `build-manifest.json`, lockfiles), and the
published-copy check at the end of gastric's and DVT's `verify.js`. Cardiac's stale `sim.js`,
`probe.js`, `probeui.js` (leftovers its own STATUS lists as removed) went too. DVT's
`regress.js` (it compares other apps against DVT's engine — meaningless here) was dropped.
The engine files we take from `js/` instead (see the table) were not copied.

Kept per scan: `js/` (above), `tools/` (verify, calibrate, case, trace, tte-sheet, sheet.py as
the scan had them; `load.js` rewritten to resolve own-first, then `js/`), `SPEC.md` (the
clinical reference), `LICENSE.txt` (the original's own licence, verbatim — gastric, lung and DVT:
proprietary, all rights reserved; the cardiac v0.11 one predates that and reads "a free
educational tool… please share it", still © Yuriy Bronshteyn, all rights reserved). Their README/STATUS/HANDOFF/DECISIONS/CLAUDE and contact sheets are in
`docs/legacy/<id>/` for reference only.

## Engine changes

Same rule as the renal engine: none without asking Yoseph. After an agreed change to a scan:
its `calibrate.js` (and `case.js` where it has one), `node tools/scans-verify.js <id>` — which
will then differ from the reference on purpose: record the new output as the reference only
with Yoseph's agreement — and `node tools/engine-lock.js --write`.
