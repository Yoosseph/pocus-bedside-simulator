# Gastric Ultrasound Simulator

© 2026 POCUS Bedside Simulator contributors. All rights reserved.

Every new version: update the footer version number and 'Last updated: Month Year'.

A browser-based simulator for learning gastric point-of-care ultrasound: place a curvilinear probe on the epigastrium, find the antrum in the sagittal plane, roll the patient, measure the antrum and estimate the gastric volume. The image updates live as you slide, rotate, fan, rock and press; a 3D inset shows the plane cutting through the stomach.

It is a teaching model, not a diagnostic device. The anatomy is schematic.

## Modes

- **Explore** — every control is unlocked. Choose what the stomach holds (empty — dry or with baseline secretions —, clear fluid 0–400 mL, or a solid meal), the patient's age and weight, and the position (supine or right lateral). A live "nearest standard view" readout names the view when the plane matches. "Go to a view" animates the probe to any view; five guided moves show the classic transitions (roll the patient, rotate to transverse, slide to the IVC level, follow the antrum to the pylorus, aim too high and find the heart).
- **Acquire** — obtain the sagittal antral view supine, then right lateral, and press **Store image** to score it. Pass = patient in the right position, liver, antrum, pancreas and aorta on screen and unshadowed, gallbladder absent, plane within 25° of the standard cut and the antrum within 14 mm of it. ★★ within 12°/6 mm, ★★★ within 6°/3 mm. Hints cap the score at ★★. Scoring compares the plane in the body, so any route to the right plane passes.
- **Measure** — a random case (age and weight shown; contents unknown). Roll the patient onto the right side, obtain the sagittal antrum, **Freeze**, drag the two calipers onto the outer wall, grade the stomach with the help of the supine thumbnail, submit. The app computes the area (π·d₁·d₂/4), the volume from Perlas 2013 (27.0 + 14.6 × area − 1.28 × age) and mL/kg, then reveals the truth.

## Views

Two Acquire targets: antrum, sagittal, supine; antrum, sagittal, right lateral decubitus.
Four advanced views are recognised in Explore: pylorus at the IVC level, transverse antrum, gastric body through the left subcostal plane, pylorus and duodenal bulb. `node tools/verify.js` lists which pass the health check.

## Controls

| Motion | On screen | Keys |
|---|---|---|
| Slide | drag the probe footprint; tap a spot in the window | arrows |
| Rotate | drag the knob on the ring | Q / E |
| Fan / rock | drag the dot on the tilt pad | W / S · A / D |
| Press | drag the gauge | Z / X |
| Patient position | Supine / Right lateral | P |
| Freeze (any mode) · Save image (PNG) | Freeze / Save image on the bezel | F |
| Image depth 8–20 cm | − / + on the bezel | [ / ] |
| Store (Acquire) · Freeze & measure (Measure) | button | Space · F |
| Screen | Abdominal (indicator left) / Cardiac (right) | — |
| Phone probe | 📱 Phone probe → code + QR; open `probe.html` on a phone | — |
| Image detail | Detail: Auto / High / Max / Off on the bezel | — |

Shift = fine steps. R resets the probe. L toggles labels.

**Phone as probe.** Lay the phone flat, screen up, top edge toward the computer; the amber mark on its right edge is the probe indicator. Tilting fans, twisting rotates, heeling sideways rocks, dragging a finger on its screen slides, and its slider presses. Both devices need internet (pairing goes through a public relay and upgrades to a direct link on the same Wi-Fi); the phone needs the online https page for its motion sensors.

## Files

| File | What it is |
|---|---|
| `index.html`, `styles.css` | page and layout |
| `js/anatomy.js` | the heart and great vessels (the aorta and IVC continue into the abdomen) |
| `js/body.js` | torso, wall layers, ribs, spine (lumbar lordosis), diaphragm, liver (two lobes) |
| `js/gastric.js` | stomach with contents, pancreas, SMA, celiac, splenic vein, gallbladder, colon, duodenum; the case model (formula → area → distension) |
| `js/echo.js` | renders the imaging plane as a shadowed curvilinear wedge |
| `js/tte.js` | probe pose for the epigastric window; patient position; screen convention |
| `js/views.js` | view definitions, scoring, health check |
| `js/canonical.js` | **generated** — reference probe state per view |
| `js/cases.js` | **generated** — antral distension ↔ rendered area table |
| `js/scene3d.js` | 3D inset and the organ silhouettes used by the abdomen drawing |
| `js/torsoui.js` | the abdomen / probe control, tilt pad, press gauge, keyboard |
| `js/profile.js` | email sign-in, progress in localStorage |
| `js/feedback.js` | per-view comments via Netlify Forms |
| `js/app.js` | modes and wiring, the sharper-image pass, the desktop side of the phone probe |
| `probe.html`, `js/probepage.js` | the phone page and its controller |
| `js/motion.js` | phone orientation → probe angles |
| `js/link.js` | pairing: MQTT-over-WebSocket relay + WebRTC direct channel |
| `js/qr.js` | QR code for the pairing screen |
| `tools/` | the build and the developer checks (Node) — never published |
| `dist/` | **what Netlify serves**: `index.html`, `probe.html`, `styles.css`, `js/sim.js`, `js/probelink.js`, `LICENSE.txt`. Generated by `tools/build.js` and committed already built. See `PUBLISHING.md`. |

## Publishing (one-time setup)

The site serves `dist/` only — the specs, notes, tools and annotated sources stay in the
repository and off the public URL. `dist/` is committed already built, so nothing runs at deploy
time. `PUBLISHING.md` explains the rule and its limits.

1. github.com → New repository → name `gastric-simulator`, **Private** → Create.
2. Add file → Upload files → drag the **contents** of the `gastric-simulator-vX.Y` folder (not the folder itself) → Commit changes.
3. app.netlify.com → Add new project → Import an existing project → GitHub → `gastric-simulator` → build command empty, publish directory `dist` → Deploy. (`netlify.toml` already says this; the dialog should show it pre-filled.)
4. Netlify → the site → Forms → `view-feedback` → Settings and usage → Form notifications → Add notification → Email notification → your address.

Later versions: repository → Add file → Upload files → drag the new folder's contents → Commit. Netlify redeploys in about a minute.

## Developer notes

```
node tools/build.js                     # regenerates dist/ — the published folder. Run before every delivery.
node tools/verify.js                    # health, self-score, robustness, case model, feedback quantities, speed
GASTRIC_BUNDLE=dist/js/sim.js node tools/verify.js   # the same checks against the published bundle
node tools/compare.js                   # master vs dist/ in a real browser, pixel for pixel (needs Playwright)
node tools/test-motion.js               # phone motion decomposition against tte.js
node tools/test-link.js                 # pairing layer + QR, offline (starts tools/mini-broker.js)
node tools/test-phone.js                # pairing end to end on the built pages in Chromium (needs Playwright)
node tools/calibrate.js [viewId ...]    # re-derives js/canonical.js (~45 s per view)
node tools/case.js                      # re-derives js/cases.js (run after calibrating the two antral views)
node tools/trace.js [vol=100 age=40 contents=fluid pos=supine]   # numeric trace of the model, before rendering anything
node tools/tte-sheet.js out.json --canon && python3 tools/sheet.py out.json out.png 3   # contact sheet of every view
node tools/tte-sheet.js out.json --cases && python3 tools/sheet.py out.json out.png 7   # the two Acquire views across the case spread
```

After any change to `anatomy.js`, `body.js`, `gastric.js`, `tte.js` or `views.js`: calibrate, then `case.js`, then `verify.js`, then render the sheet and look. After any change to anything published — including a one-word edit to `index.html` — run `build.js` again, or the live site keeps the old code. `verify.js` ends with "all views pass" only when every basic view's reference image is recognisable and every case renders at its designed area.
