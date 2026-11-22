# POCUS Cardiac Simulator — locked spec

> **Note for this repository:** this is the specification of the original standalone POCUS Cardiac
> Simulator. Its clinical content is the reference for the engine in `scans/cardiac/js/`. Sections about
> the original app's interface, conventions, publishing and delivery do not apply to this project.

© 2026 Yuriy Bronshteyn, MD, FASE · locked 11 Sep 2026 · built on the TEE Probe Simulator v1.3 engine

## Locked decisions

| # | Decision | Setting |
|---|---|---|
| 1 | Scope | **One app** with a window selector. One repo, one Netlify site. |
| 2 | Screen orientation | **Cardiology: indicator on screen right**, all six views including both IVC views. One global toggle flips every view for EM-trained learners. |
| 3 | Patient position | **Global supine / left lateral decubitus toggle.** Each view is calibrated only in the position it is clinically obtained: parasternal and apical in decubitus, subcostal supine. |
| 4 | Artefacts | **Rib and lung modelled.** Shadowed pixels are not visible and do **not** count toward structure areas, so finding a clear window is part of the score. |
| 5 | Pass tolerances | Plane ≤ 25°, beam ≤ 40°, anchor ≤ 14 mm (looser than TEE's 20/35/10). |
| 6 | Star tolerances | ★★ ≤ 12° and 6 mm; ★★★ ≤ 6° and 3 mm — unchanged from TEE. Hints cap at ★★. |
| 7 | Modes in v1 | **Explore + Acquire.** Identify deferred to v1.1. |

## Views and windows

| View | Window | Position | Depth |
|---|---|---|---|
| PLAX | parasternal | decubitus | 17 cm |
| PSAX-mid | parasternal | decubitus | 16 cm |
| A4C | apical | decubitus | 18 cm |
| SC4C | subcostal | supine | 21 cm |
| IVC LAX | subcostal | supine | 17 cm |
| IVC SAX | subcostal | supine | 17 cm |

## Controls per window

| Motion | Definition |
|---|---|
| **Slide** | Footprint translation on the skin (u, v in mm), clamped to the window region. |
| **Rotate** | About the beam axis; moves the indicator. |
| **Fan** | Tilt perpendicular to the imaging plane, about the indicator axis. The plane sweeps through tissue. |
| **Rock** | Tilt within the imaging plane, about the plane normal. Brings an off-centre structure to the centre. |

Order is fixed: rotate → fan → rock. Compression is out of scope.

Limits: parasternal fan ±62°, rock ±45°; apical fan ±35°, rock ±30°; subcostal fan ±62°, rock ±35°.

## Standing conventions (unchanged from your other apps)

Static vanilla HTML/CSS/JS, no build step, no framework, no CDN, runs from `file://`. Per-item
feedback via Netlify Forms. Light email sign-in with progress in localStorage. Footer credit
"Created by Yuriy Bronshteyn, MD, FASE, with co-creators Dr. Sundar Krishnan and Dr. Omar Al-Qudsi",
© 2026, plus teaching-tool disclaimer. Light and dark mode.
No horizontal scroll at 390 px. Clickable controls first, keyboard shortcuts in addition.

## Scoring

Route-independent **within a window**: the learner's plane is compared with the view's
canonical plane in heart space, so any route to the right plane passes. Shadowing makes it
window-dependent by design (decision 4); Acquire distinguishes "wrong plane" from "right
plane, blocked window" so the learner knows whether to re-aim or to move a rib space.
