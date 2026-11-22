# Gastric Ultrasound Simulator — locked spec

> **Note for this repository:** this is the specification of the original standalone Gastric Ultrasound
> Simulator. Its clinical content is the reference for the engine in `scans/gastric/js/`. Sections about
> the original app's interface, conventions, publishing and delivery do not apply to this project.

© 2026 POCUS Bedside Simulator contributors · locked 11 Sep 2026, updated 12 Sep 2026 with what v0.1 built · built on the POCUS Cardiac Simulator engine (pocus-simulator-v0.8)

Numbers marked ⟨tune⟩ are placeholders Yuriy has not fixed yet. They are set from the first contact sheet and are never changed silently. Everything else is locked; changing it needs his word and a new entry in DECISIONS.md.

## 1. Locked decisions

| # | Decision | Setting |
|---|---|---|
| 1 | Probe | Low-frequency curvilinear (2–5 MHz), radius of curvature 60 mm, field of view 65°, depth 8–20 cm from v0.5 (10–18 before; default 15). The image is a wedge of a ring between radius R and R + depth, measured from a virtual apex 60 mm behind the footprint; the block scan starts at the skin. The point-apex 90° sector stays as an option (same code, radius → 0). |
| 2 | Screen convention | **Abdominal (radiology): indicator marker on screen left.** The indicator points toward the head, so cranial structures (the liver) appear on the left. The global orientation toggle from the cardiac app stays; default abdominal. |
| 3 | Patient positions | **Supine and right lateral decubitus (RLD).** RLD is a torso offset around the fixed organs, plus the contents rule of §2. No semi-recumbent position in v1. |
| 4 | Measurement plane | Antrum in the sagittal epigastric plane at the level of the **aorta**, between contractions. The aorta is a required structure. The SMA is a bonus: named when seen, never required. |
| 5 | CSA method | Two perpendicular outer (serosa-to-serosa) diameters: CSA = π × AP × CC ÷ 4. Free tracing as a second tool. |
| 6 | Volume formula | Perlas 2013: volume (mL) = 27.0 + 14.6 × CSA_RLD (cm²) − 1.28 × age (years). Adults, non-pregnant, BMI ≤ 40. Applies to clear fluid only. |
| 7 | Empty floor | The fasting antrum at its smallest has an outer area of **4.5 cm²** (v0.6, locked by Yuriy on Dr. Perlas's review; 3.0 ⟨tune⟩ before). Empty and below-range cases render at the floor whatever the age. The pylorus renders at ~2 cm², always closed, so it reads clearly smaller than any antrum. |
| 8 | Grade rule | Simplified Perlas rule: **CSA_RLD < 10 cm² → Grade 0–1 antrum**; **CSA_RLD ≥ 10 cm² → full (Grade 2)**. Qualitatively: empty = collapsed supine with at most a small amount of clear fluid in RLD; full = more than trivial clear fluid supine. Grade 0 = no fluid in either position (volume 0); Grade 1 = fluid in RLD only. |
| 9 | Risk line | Above 1.5 mL/kg counts as more than baseline secretions. Reported beside the grade in Measure; never used as the grade. |
| 10 | Content types | Empty; clear fluid; solid ("frosted glass" with an air layer that shadows the posterior wall). No thick fluid in v1. |
| 11 | Solid sizing | Solid has no volume. Size steps **small / moderate / large**, drawn at the areas 100 / 200 / 400 mL of clear fluid would give at the case's age. Measure answers: "solid content — formula not applicable; treat as full." |
| 12 | Pitfalls | Gallbladder (to the right), transverse colon with gas (below the stomach), duodenal bulb; the heart above the diaphragm when aiming cranially. |
| 13 | Modes in v1 | **Explore + Acquire + Measure.** Grade rounds (image rounds like the TEE app's Identify mode) in v1.1. |
| 14 | Pass tolerances | Plane ≤ 25°, beam ≤ 40°, landmark (antrum centre) ≤ 14 mm; ★★ ≤ 12° and 6 mm; ★★★ ≤ 6° and 3 mm. Hints cap at ★★. A centre ray blocked by gas or bone within 40 mm of the skin fails ("footprint on gas or bone"), whatever the plane. Measure passes when the learner's π·d₁·d₂/4 is within ±15 % of the antrum's true outer area **in the frozen image** (so an oblique cut is measured as what it is) **and** the grade is correct, with the patient in RLD. |
| 15 | Out of scope for v1 | Children, pregnancy, peristalsis animation, Doppler, pathology, thick fluid, semi-recumbent position, the fundus view. |

## 2. Case model — ground truth defines the geometry

A case is `{position, contents, volume, age, weight}`.

- Age stepper 18–90 ⟨tune⟩, Explore default 40. Weight: Explore default 70 kg; generated cases 50–110 kg ⟨tune⟩.
- Target RLD area from the formula run backwards: **CSA_RLD = (volume − 27.0 + 1.28 × age) ÷ 14.6, floored at 4.5 cm².** Volume 0 always renders at the floor.
- `tools/case.js` solves the single antral-size parameter so that the rendered outer cross-section in the canonical RLD plane equals CSA_RLD — by pixel count, never by eye. `tools/verify.js` checks rendered area against designed area within 5 % across the case spread.
- Supine appearance follows the grade rule: Grade 0 → antrum at the floor with walls apposed (dry bull's eye); Grade 1 → antrum at the floor with a small anechoic centre of secretions between apposed mucosal folds (v0.6: a fasting antrum is not always dry); Grade 2 → fluid visible, supine outer area = 2/3 × CSA_RLD ⟨tune⟩. Solid content does not redistribute: the same size in both positions, with an air layer over it (35 % of the AP diameter supine, 12 % in RLD ⟨tune⟩) that shadows the posterior wall.
- The stomach settles 8 mm to the patient's right and 3 mm caudally in RLD ⟨tune⟩ (`Gastric.K.RLD_SHIFT`); nothing else moves.
- A learner who measures correctly in RLD recovers the case's volume through the same formula. For a case at the floor, the app reports it as empty / baseline secretions / a small volume below the formula's range instead of treating the formula's number as the truth (at 4.5 cm² the number is 92.7 − 1.28 × age mL: 67 at age 20, 41 at 40, 3 at 70).
- **Baseline secretions (v0.6, Dr. Perlas):** about half of fasting stomachs show a little clear fluid in RLD. An 'empty' case may carry 0–20 mL of secretions (Explore: the *baseline secretions* toggle = 15 mL; Measure: half of the empty cases draw 5–20 mL): a small pool in the antrum in RLD only, nothing supine, Grade 1, always at the floor and below the formula's range. 0 mL of secretions is the dry Grade 0 stomach.

Consequences of the locks — computed, not chosen:

| | Age 20 | Age 40 | Age 80 |
|---|---|---|---|
| 0 mL | floor 3.0 (formula −0.1) · Grade 0 | floor 3.0 (formula 1.7) · Grade 0 | floor 3.0 (formula 4.3) · Grade 0 |
| 50 mL | 3.3 cm² · Grade 1 | 5.1 cm² · Grade 1 | 8.6 cm² · Grade 1 |
| 100 mL | 6.8 cm² · Grade 1 | 8.5 cm² · Grade 1 | 12.0 cm² · Grade 2 |
| 200 mL | 13.6 cm² · Grade 2 | 15.4 cm² · Grade 2 | 18.9 cm² · Grade 2 |
| 400 mL | 27.3 cm² · Grade 2 | 29.1 cm² · Grade 2 | 32.6 cm² · Grade 2 |

- Grade 2 begins at volume 173 − 1.28 × age mL: 147 mL at age 20, 122 at 40, 83 at 70, 58 at 90. The 100 mL preset is Grade 1 up to age 57 and Grade 2 from age 58; 0 and 50 mL never reach Grade 2; 200 and 400 mL always do.
- At a fixed volume the drawn antrum grows with age (50 mL: 3.3 cm² at 20, 8.6 cm² at 80). The formula is followed literally, so the age stepper visibly changes the image.
- The risk line (1.5 mL/kg = 105 mL at 70 kg) and the grade line (122 mL at age 40) disagree in a narrow band. Measure shows both; the pass uses the grade.

## 3. Anatomy

Body frame unchanged from the cardiac app: +X patient's left, +Y anterior, +Z cranial, millimetres, origin at the mitral annulus. The heart, diaphragm, liver, ribs, costal margin, spine and left-upper-quadrant gastric gas stay where they are.

- **Stomach**: one swept tube with an elliptical cross-section — fundus under the left hemidiaphragm (always air), body descending on the left, antrum crossing the midline to the right (its axis 16° off the true transverse, so the sagittal cut is 3–6 % larger than the perpendicular section), pylorus (thick wall, tiny lumen), duodenal bulb (fluid) and descending duodenum (gas). Antral wall 5 mm when empty thinning to 3 mm when full ⟨tune⟩, rendered as five layers (bright mucosal interface, dark mucosa, bright submucosa, dark muscularis propria, bright serosa) so the empty antrum shows its bull's eye. The collapsed lumen is a 6 × 14 mm slit; the distension δ adds to both semi-axes (0.85 δ front-to-back, δ along the other axis). The antral lumen size is the per-case parameter of §2.
- **Contents** as a material: empty (walls apposed); clear fluid (black, distended, optional scattered bright dots for a recent drink); solid (bright, with an air layer that shadows the posterior wall). Position decides where contents sit (§2).
- **Neighbours** in the sagittal epigastric plane, depths below the skin at the midline (the model's own numbers, from `tools/trace.js`): wall 0–22 mm (skin, fat, muscle); left lobe of the liver 31–45; antrum 45–61 when empty (front wall fixed near 45, the lumen grows backward and forward with δ); pancreas 73–88 with the splenic vein just behind it; SMA 102–110 inside a bright fat ring, arising from the aorta at the top of the image, the celiac trunk above it; aorta 123–146 in long axis; vertebral bodies from 146. The IVC runs 24 mm to the patient's right of the aorta. The lumbar spine is 36 mm more anterior than the thoracic spine (lordosis).
- **Pitfalls**: gallbladder, transverse colon gas, duodenal bulb; the heart above the diaphragm.

Before any rendering, a numeric trace along the stomach's axis prints lumen radius, wall thickness and the material each millimetre resolves to. Anatomy changes invalidate every stored reference state: recalculate all views and look at the sheet before reporting.

## 4. Views

| View | Position | Required on screen, unshadowed | Bonus | Unwanted |
|---|---|---|---|---|
| Sagittal antrum, supine (`ant-sag-sup`) | supine | liver (left lobe), antrum, pancreas, aorta | SMA | gallbladder, heart |
| Sagittal antrum, RLD (`ant-sag-rld`) | RLD | liver (left lobe), antrum, pancreas, aorta | SMA | gallbladder, heart |

These two are the Acquire targets. Every target carries `right`/`left` orientation terms and the shadow term (centre ray clear to ≥ 60 mm, shadowed fraction of the sector penalised) from the first calibration.

Advanced views, recognised in Explore once they pass the health check and hidden otherwise (all four pass at v0.1): antrum at the IVC level, transverse antrum (probe rotated 90°), gastric body through the left subcostal plane, pylorus and duodenal bulb. The heart is not a view: when no view matches and the image holds more than 4 cm² of heart chambers, Explore says "Heart — too cranial" and tells the learner to rock back toward the feet. The fundus (left flank, between ribs) is a later version.

## 5. Controls

One epigastric window: 48 mm to the patient's right of the midline to 64 mm to the left (so the left subcostal region is reachable), from 4 mm below the xiphoid to 110 mm below it. Motions as in the cardiac app: slide (u, v in mm, clamped to the window box), rotate (about the beam axis, moves the indicator; 0 = toward the head), fan ±60° (tilt perpendicular to the imaging plane), rock ±60° (tilt within the plane: + toward the head, − toward the feet), press 0–40 mm (compression sinks the face in; within 30 mm of the xiphoid a firm press also turns the face up to 40° cranially, as it does when pushed under the costal margin), depth 8–20 cm (v0.5). Order fixed: rotate → fan → rock. Position toggle: Supine / Right lateral (key P).

Case controls in Explore: content type buttons; volume presets 0 / 50 / 100 / 200 / 400 mL for clear fluid, size steps small / moderate / large for solid; age stepper. Clickable, no rows of sliders. Acquire fixes the case per task.

**Measure mode**: a random case (age 18–85, weight 50–110 kg; 20 % empty, 15 % solid, otherwise 30–400 mL of clear fluid, a third of them with "recent drink" bubbles); the learner is told only age and weight. Freeze (F or the button) locks the probe and puts two calipers on the image; the learner drags their ends to the outer wall; d₁, d₂, π·d₁·d₂/4 and the formula's volume and mL/kg update live. A thumbnail shows the same plane with the patient in the other position, so the learner can grade 0 / 1 / 2. Submit compares the learner's area with the antrum's true outer area in the frozen image, the grade with the case's grade, then reveals the truth (volume or "empty" / "solid", the standard-plane area, mL/kg) and, if the plane was more than 12° off sagittal, says the antrum was cut obliquely. Free tracing is not in v0.1.

## 6. Scoring

Acquire is route-independent: the learner's physical plane is compared with the canonical plane in body space, so any route to the right plane passes. Pass requires the required structures on screen and unshadowed, the unwanted structures absent, and plane, beam and landmark within tolerance. Shadowed pixels never count, so a probe over colon gas fails for the right reason. Feedback separates "wrong plane", "mirror image", "right plane, blocked window" and "footprint on bone or gas", as in the cardiac app. Measure passes when the CSA is within ±15 % of the truth and the grade matches. Hints cap the score at ★★. Every quantity the feedback depends on has a test in `tools/verify.js`.

## 7. Standing conventions (unchanged from Yuriy's other apps)

Static vanilla HTML/CSS/JS, no build step, no framework, no CDN, runs from `file://`. Per-item feedback via Netlify Forms (`view-feedback`). Light email sign-in with progress in localStorage (switch user, export, erase). Footer (since 29 Sep 2026): the teaching-tool disclaimer, the credits line, "v[version] · Last updated: [Month Year] · © 2026 POCUS Bedside Simulator contributors. All rights reserved.", the proprietary-software notice, and "For teaching only; not medical advice and not a diagnostic device." Light and dark mode. No horizontal scroll at 390 px. As much of the screen clickable as possible, simulating the physical actions; keyboard shortcuts in addition to, never instead of, clickable controls.

## 8. Delivery

Zip `gastric-simulator-vX.Y.zip`, same-named folder inside, version in the footer, starting at `gastric-simulator-v0.1`; a zip at the end of every session, even a partial one; never reuse a name. Repository `gastric-simulator` (GitHub account thefyuriy), one Netlify site, build command empty, publish directory `.`, email notification on for the `view-feedback` form. `README.md`, `STATUS.md` and this file describe this app, not the cardiac one.
