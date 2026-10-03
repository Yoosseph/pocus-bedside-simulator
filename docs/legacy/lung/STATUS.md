# v0.5 status — September 13, 2026

## Built

Six supine adult windows, three transducer geometries, continuous physical probe controls, depth/gain, animated lung artifacts and regional case presets. Explore, five-pattern Phenotypes, six-view Acquire, ten-clip Read. Freeze, labels, sampled M-mode, PNG download, local progress profiles with export and erase, contextual Netlify feedback. Responsive light/dark interface. Standalone package with no build or remote assets.

## Verification actually performed

- `tools/verify.js`: **All six views pass. 194 checks passed.** Required visible landmarks, indicator reversal, wrong side, poor gain, insufficient observation, hint cap, center rib blocking, shallow basal view rejection, small-angle tolerance, case laterality, rendered B-lines/fluid/consolidation, and visible motion versus static pneumothorax interface. Added dome direction/respiratory descent, visible bronchograms/compressed lung, and all-zone phenotype distributions.
- Reference images rendered and visually inspected; see `reference-views.png`.
- Local web preview opened in the in-app browser. Desktop layout inspected; 390 px layout inspected in light and dark themes. No horizontal overflow at 390 px or 1440 px.
- Inherited v0.1 browser coverage: Acquire tested: unoptimized initial view rejected; physical controls adjusted, full breath observed, reference R1 awarded three stars. Progress dialog correctly showed the acquired view.
- Inherited v0.1 browser coverage: complete ten-clip Read round tested, including correct/incorrect explanations, answer locking and final score.
- No browser console errors/warnings in tested flows.
- Direct `file://` browser testing was blocked by the in-app browser's URL policy. The app is designed for file opening, uses no modules or remote dependencies, but that launch path is **not browser-verified here**.
- No Netlify deployment or live feedback submission was performed. Hosted form delivery/notifications remain unverified until deployed.

## Limitations requiring review

This is a first draft, not clinically validated or approved. Basal anatomy has been rebuilt with cranial domes, separate organ contours, texture, vertebral shadows and moving pathology; it remains synthetic and needs clinician review for further shape/texture tuning. Transducer choices change geometry, not complete frequency physics. Pattern presets switch by nearest window rather than fully continuous regional disease fields. Read answers are authored and their visual signals tested, not inferred by a diagnostic classifier. Acquire checks present-frame visibility and elapsed observation; it does not save a cine loop. M-mode is a schematic sampled column without clinical timing/depth calibration. No sitting posture, 3D orbit, Doppler, fluid volume estimate, or whole-patient diagnosis.

The shared cardiac/abdominal renderer was not modified. This isolated lung renderer has not been integrated into the latest renal or DVT package.

## v0.2 browser and package checks

All five phenotype selections, enlarged L3, basal and pulse variants, confluent B-lines and separate quality outcome exercised in the browser. B-line examples open at 12 cm. No horizontal overflow at 390 or 1440 px. License copied exactly from the user-supplied file and linked from the footer. Versioned ZIP retains its matching top-level folder. No deployment performed.

## v0.3 verification

140 checks pass, adding both-side elevation, cranial inspiratory excursion, organ/dome visibility throughout the breath, rendered organ centroid movement, exact normal contralateral render, and all-zone isolation. End-expiratory and end-inspiratory images visually inspected in diaphragm-comparison.png. Browser checked both case selections, opposite-side comparison, and the Phenotypes shortcut. Original license retained unchanged.

## v0.4: adjacent rib shadows

Adjusted the physical rib cross-sections so centered sector interspaces include both cranial and caudal rib margins and posterior acoustic shadows. Basal rib spacing now uses adjacent ribs 28 mm apart. Rays hitting bone remain blocked at all deeper depths; the central interspace remains open. Geometry changes also apply when sampled with other probes. All 194 checks pass, including both rib margins at all six sector windows and at ±2 mm translations. Basal landmarks and hemidiaphragm cases remain covered. Reference images regenerated; live R1 browser view inspected without console errors. License unchanged.

## v0.5 current release

Published dist runs in the browser. Source and built verification output match line for line; 540 render pairs have zero differing pixels with equal stats/anchors. Frozen Explore full-page screenshots are byte-identical. Acquire screens visually inspected (not synchronized for full-page pixel equality). Built Acquire assessment, Read answer/advance, Phenotypes selection/enlargement, hemidiaphragm shortcut/side comparison and M-mode exercised without console errors. Existing guest progress was visible. Full audit and limits in VERIFICATION.md.

## v0.6 — September 22, 2026: phone as probe, progressive image detail

Ported from the cardiac POCUS module (v0.11–v0.20). No clinical, anatomical or scoring change.

- `tools/verify.js`: **All six views pass. 194 checks passed.** — identical output before and after, source and built bundle.
- `tools/compare-engines.js ../lung-POCUS-main` (v0.5 engine vs v0.6): 930 image pairs (six home states + twelve tilted/rotated/slid states × 15 cases × probes × two respiratory phases + 30 phenotype tiles) — 0 differing pixels, statistics and anchors identical.
- `tools/compare-render.js`: 540 source/built pairs identical. `tools/audit-publish.js`: 6 public files; strings, storage keys, properties and strict mode preserved in both bundles.
- `tools/test-motion.js`: decomposition round-trip 5e-14°, lung.js triad match 4e-14° over 1200 states, device-axis signs. `tools/test-link.js`: relay end to end via the offline broker, failover, 2000 codes.
- Browser (headless Chromium, built pages): boots from http and file:// with zero console errors; live 2× frame lands in Auto (≈100 ms here), frozen ladder reaches 4× (≈210 ms); Detail cycles Auto→High→Max→Off and persists; source and dist engine hashes identical at 1×/2×/4×; pairing end to end through the local broker: code + QR, flat-aligned start (fan 0, rock 0, rot = −90° at R1), β+20° → fan −20, α+25° → rock −25, γ+15° → rot −15, relay→direct WebRTC upgrade without re-zero, drag-pad slide (+theta, +z), window switch reaching the phone and re-centring, Zero, Read mode lock, unlink; 390 px light/dark with the pairing dialog open: no horizontal overflow; QR round-trip exact with an independent decoder (versions 1, 3, 6, 8, 10).
- Visual: Off vs Max crops compared — the pleural line and near-field reverberations are thinner and cleaner, rib-shadow edges crisp, speckle finer (crop saved in the session).
- Limits: rides free public MQTT brokers (if all three are down pairing says so, nothing else breaks); both devices need internet; the phone needs the hosted https site for motion sensors; cross-network links without a direct path stay on relay latency. Nothing personal transits. Live 2×/4× frame rate depends on the machine; Auto falls back per window when a live frame exceeds 100 ms. Not yet field-tested by Yuriy on this module.

## v0.7 — September 22, 2026: footprint rotation sense

Field test of v0.6 (Yuriy): fan good, slide good, rotation backwards, initial indicator on the body map should point to the patient's left at R1/R2/L1/L2. Root cause: the body-map and local-map footprints were drawn mirrored relative to the model (`rotate(rot)` where the model's negative rot is clockwise from the front); the 3D orientation panel and the image were already right. Fixed the two footprint transforms and swapped the two rotate-button labels. Motion mapping, model and scoring unchanged: verify 194 checks identical; compare-engines (v0.5 → v0.7) 930 pairs identical; browser: at R1 after linking the footprint's amber dot sits to the screen-right (patient-left) of the footprint centre, and the local-window footprint agrees.

## v0.8 — September 22, 2026: basal start marker turned 180°

Per Yuriy's v0.7 field report (L3 start must point to the patient's anterior on screen, R3 to the posterior). Only `rotFlat()` in app.js changed (patient-right projection at R3/L3). verify 194 identical; compare-engines 930 identical; browser: after linking, R3 and L3 footprint dots now sit to the screen-right of the footprint centre, R1 unchanged (screen-right, patient-left).

## v0.9 — September 23, 2026: indicator direction on the body map

Basal starts confirmed with Yuriy (R3 → anterior, L3 → posterior, as FAST). The body map now draws the indicator's projection (with the collapsed-projection guard), the ⊙/⊗ end-on glyph, and `indicator → …` words under the probe at every window; the readout under the 3D panel uses the same function. New check `tools/shot-body.js` (28 screenshots per page, 56 assertions per page, source and built): passes; made to fail on purpose — 56 disagreements with the sense flipped, 2 clipped labels with the clamp removed. Everything else unchanged and green: verify 194 identical, compare-engines 930 identical (not one image pixel moved), compare-render 540, audit, motion, link, pairing browser suite, 390 px no overflow.

## v0.10 — September 29, 2026

v0.10 (Sep 2026): proprietary licence (LICENSE.txt), © headers, new footer; no change to the simulator.
