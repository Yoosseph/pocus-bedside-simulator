# Lung Ultrasound Simulator v0.9 — draft specification

> **Note for this repository:** this is the specification of the original standalone Lung Ultrasound
> Simulator. Its clinical content is the reference for the engine in `scans/lung/js/`. Sections about
> the original app's interface, conventions, publishing and delivery do not apply to this project.

Clinical source: Pereira et al., Point-of-Care Lung Ultrasound in Adults: Image Acquisition, JoVE 193, e64722 (2023), doi:10.3791/64722. Supplied by the user. Engineering reference: deployed gastric-simulator.netlify.app version 0.2, retrieved September 13, 2026. Attached DVT handout is reference material, not an instruction to build DVT or require approval.

Additional references: user-supplied FAST v0.1, renal v0.1 and gastric v0.2 ZIPs; Key Lung POCUS Patterns.docx; supplied LICENSE.txt.

This is a reviewable revised draft. These are implementation choices, not conventions approved by Yuriy.

- Six zones R1/L1 (midclavicular, ICS 1–3), R2/L2 (anterior axillary, ICS 4–5), R3/L3 (mid/posterior axillary, ICS 5–7). Lingula is L2.
- Supine adult model. Marker cranial, displayed on screen left. No sitting redistribution in v0.3.
- Sector default, linear and curvilinear options. Depth 4–20 cm, gain. Harmonics off by design.
- Explore: continuous translation/rotation/fan/rock on an elliptical thorax; regional case distributions (each sampled window has a consistent case assignment); normal, diffuse/focal B-lines, confluent B-lines, absent sliding with pulse, suspected pneumothorax, lung point, effusion, consolidation and subcutaneous air.
- Phenotypes: five complete sampled-exam examples (normal sliding/A-lines; focal absent sliding; focal B-lines; diffuse B-lines; consolidation and/or effusion), with differentials and variants from the supplied document. Inadequate image quality is separate.
- Acquire: obtain six normal views, with surface position, physical plane/indicator direction, beam direction, and rendered visible landmarks checked. Capture requires observing motion for a respiratory cycle. Hints cap stars at two. All thresholds are draft teaching tolerances, not clinical competency standards.
- Read: ten animated pattern questions with locked acquisition and hidden case labels. Findings are interpreted at the sampled location, not as whole-patient diagnoses. No-sliding alone is not called diagnostic of pneumothorax. B-lines are not called diagnostic of cardiogenic edema.
- A/B artifacts are generated from the first acoustic interface along each ray. Bone/subcutaneous air blocks the pleural line; blocked regions do not contribute to adequacy. Base views model diaphragm, liver/spleen, spine and fluid/consolidation with the same geometry used by the image and labels.
- M-mode is a schematic sampling of the same live B-mode column. Optional, not required in scoring or offered as a standalone pneumothorax diagnosis.
- Reuse vec.js and adapt profile.js/feedback.js from gastric. A new lung-specific model/renderer avoids changing the deployed shared cardiac/abdominal engine. It is not a drop-in replacement for that engine.
- No framework, dependencies, network assets, build, or account required. Local files and Netlify static hosting supported. Local progress profiles, export/erase, light/dark themes, contextual Netlify feedback.

## Draft tolerances and limitations
Physical plane 25°, beam 35°, signed indicator 30°, translation 20 mm; two-star thresholds 12°/10 mm, three-star 6°/5 mm. Minimum visible pleural ray fraction 0.12 and landmark pixel counts 12 for diaphragm/organ/spine; gain 35–85. Four-second motion observation. These must be reviewed clinically.

Geometry is schematic, including rib spacing and organ silhouettes. The artifact renderer is a teaching approximation, not acoustic wave simulation or patient footage. No clinical validation, 3D orbit controls, Doppler, effusion volume estimation, sitting positions, or timed full-exam grading. Lung point and other findings are representative simulations; central lesions outside the sampled pleural surface are not represented.

The source has inconsistent B-line depth wording in section 3.2.1.3 (≤2 / >3), while the results define ≥3 thin B-lines or confluent B-lines as pathologic. This draft uses unambiguous 0/1/5/confluent examples and offers deeper imaging for B-line review rather than enforcing the ambiguous cut-off.

The basal model uses fixed local patient-space patches, ellipsoid organ envelopes and a cranial dome surface. It adapts FAST/renal geometric and spatial-texture approaches without importing or changing the full shared engine. Bone blocks deeper rays; fluid permits deeper visualization and posterior enhancement. Dynamic bronchograms and compressed-lung motion are illustrative approximations.

## Hemidiaphragm extension (v0.3)

Only the affected R3 or L3 patch changes. The diaphragm and organ share a 24 mm cranial resting offset plus 10 mm cranial inspiratory excursion; the opposite base retains its 6 mm caudal excursion. Values are illustrative engineering choices, not clinical thresholds. A four-second cycle has inspiration at 0–2 seconds and expiration at 2–4 seconds. The moving organ envelope, diaphragm, vessels and local air curtain remain coupled. The cue is tied to the same simulation time and freezes with the image. Reference orientation maps cranial to screen left, not screen top.

Source for motion context: Boussuges et al., Characteristics of the paralysed diaphragm studied by M-mode ultrasonography (2019), https://pubmed.ncbi.nlm.nih.gov/30325572/ . Dysfunction may show absent or weak paradoxical motion in quiet breathing and more complex motion during deep inspiration; the requested case intentionally illustrates one pattern. Center-column M-mode remains schematic and is not a dedicated diaphragm excursion measurement.

## v0.4: adjacent rib shadows

Adjusted the physical rib cross-sections so centered sector interspaces include both cranial and caudal rib margins and posterior acoustic shadows. Basal rib spacing now uses adjacent ribs 28 mm apart. Rays hitting bone remain blocked at all deeper depths; the central interspace remains open. Geometry changes also apply when sampled with other probes. All 194 checks pass, including both rib margins at all six sector windows and at ±2 mm translations. Basal landmarks and hemidiaphragm cases remain covered. Reference images regenerated; live R1 browser view inspected without console errors. License unchanged.

## Publishing in v0.5

No clinical or interaction change. Version metadata is bumped. The app initializer gains only a non-browser guard so the full generated bundle can be loaded by Node verification. Browser execution is unchanged. See README.md and VERIFICATION.md for the generated publishing boundary and mandatory release procedure.

## v0.6: phone as probe and progressive image detail

No clinical, anatomical or scoring change. Two display/input features from the cardiac POCUS module (v0.11–v0.20, field-approved 21–22 Sep 2026):

- **Phone as probe.** A 5-character code + QR on the desktop pairs a phone (probe.html) over public MQTT-over-WebSocket brokers with a WebRTC direct upgrade. The phone's orientation is decomposed into rotate → fan → rock exactly as lung.js composes them (tools/test-motion.js proves the two agree to 1e-13°); frames land on the probe state and pass through the same clamp path as the keyboard. Conventions: phone starts FLAT, screen up, top edge toward the screen; its right edge is the indicator; on link, Zero and every window switch the sim probe snaps to fan 0, rock 0 and the indicator turned to patient-left projected on the skin (rot −90° at R1/R2/L1/L2, +90° at R3/L3). Slide: a finger drag on the phone, converted at 2.15 mm per degree of thorax surface angle and 1 mm per mm cranially. No press control exists in this module. Frames are ignored in Read mode and while a non-phone dialog is open. Hand tremor under 1° (with no slide) is not applied, so the Acquire observation clock is not reset by holding the phone still.
- **Image detail.** The default-scale frame (440×360, 240 rays, unchanged) is drawn while anything changes; 250 ms after the last change frames are rebuilt at 2× and 4× pixel/ray/sample density in ≤12 ms time slices. Live frames keep animating at the rate the sharper frames complete; Auto keeps the sharpest factor whose live frame finishes within 100 ms (measured per window/probe/depth for the session) and always tries 2× then 4× on a frozen image (4× only if 2× took under 500 ms). High = 2× always, Max = 4× always, Off = default only. Persisted under `lungsim.detail`. Scores, Acquire assessment and `TEE.App.snapshot()` always use a default-scale render; the higher-density frames are display only and tools/compare-engines.js proves the default-scale output is byte-identical to v0.5.

## v0.7: body-map footprint drawn in the model's rotation sense

Yuriy's first field test of the phone (22 Sep 2026): fanning and sliding correct, rotation reversed, and at R1/R2/L1/L2 the indicator on the body map should start toward the patient's left (scanner's right) like the phone's amber edge. The 3D model already did both correctly (rot −90° at those windows = indicator to patient-left; negative rot = clockwise seen from the front, the same sense the cardiac module uses); only the SVG footprints on the body map and the local window drew `rotate(rot)`, i.e. mirrored. They now draw `rotate(−rot)` and the ± rotate buttons' labels are swapped to match. No model, motion-mapping or scoring change; the phone's motion mapping is untouched.

## v0.8: basal start marker

Yuriy's test of v0.7 with the phone: at L3 the initial marker on screen must point toward the patient's anterior and at R3 toward the patient's posterior (a right-hander then rotates counter-clockwise from the start). The phone's flat start at R3/L3 is therefore turned 180° from v0.7 — back to how v0.6 showed it on the body map — while R1/R2/L1/L2 keep the v0.7 start (marker to the patient's left). In the model this is the skin projection of patient-right at the basal windows (rot −90° at both) and patient-left elsewhere. Phone motion mapping, model, scoring unchanged.

## v0.9: the indicator's direction, in words, on the body map

The body map is a coronal (front) view. At R3/L3 — and largely at R2/L2 — the flat-phone indicator points through that page (anterior at R3, posterior at L3; 92 % out of the page), so v0.6–v0.8 drew a footprint angle the projection does not have, and the v0.8 basal "flip" was made on the strength of that drawing. Resolved with Yuriy on 23 Sep 2026: the basal flat starts stay as in v0.8 — **R3 indicator → anterior, L3 → posterior**, matching the FAST simulator and giving every window the same +90° counter-clockwise turn to the indicator-cranial view. The drawing now (1) turns the footprint to the indicator's in-page part only when there is enough of it, (2) replaces the amber dot with ⊙ (toward you, anterior) / ⊗ (away, posterior) when the indicator mostly leaves the page, and (3) writes `indicator → …` under the probe at every window, with a second line naming the through-page direction when it applies. One function, `indicatorSay(i)`, produces the wording for the map and for the readout under the 3D panel; `tools/shot-body.js` checks 56 state/theme/width combinations. Model, motion mapping, scoring and image unchanged.
