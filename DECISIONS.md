# Renal-GU POCUS Simulator — decisions log

## 12 Sep 2026 (build session 1, v0.1)

Decided by Yuriy before any code (recorded in SPEC.md):
- **Bladder shape is a case parameter** in the paper's four classes — cuboid 0.89, ellipsoid 0.81, triangular prism 0.69, undefined 0.72 — each built so that the paper's factor × the three diameters equals its counted volume. Reason: the FAST bladder is a true ellipsoid, whose volume is 0.52 of its three diameters; a learner measuring it exactly with the paper's 0.81 would land 55 % high and fail. (All four shapes were built in v0.1; the prism did not slip.)
- **FAST Phase B first.** FAST v0.1 has no interface (engine + preview; its interface files are the gastric ones, unadapted; the flank and suprapubic drawings are not drawn), so the renal interface cannot be an adaptation until FAST Phase B exists. Order: renal engine (v0.1, now) → FAST Phase B → renal interface (v0.2) → Read (v0.3) → v1.0.
- **Hydronephrosis grade sizes are ⟨tune⟩ placeholders** (pelvis 8–12 / 12–20 / > 20 mm; calyces > 10 mm and cortex < 5 mm in severe), rendered as proposed (10 / 16 / 26; cups 4 / 7; cortex 4) and fixed from the first contact sheet.
- **The rest of the handout's section 3 accepted as written:** six views; curvilinear R 60 mm / 65° with the phased array in Explore; abdominal convention; supine only in v1 (decubitus v1.1); the kidney and bladder cases; the four bladder states and the algorithm; mimics; cysts, masses and clots; kidney size with the 15 mm left–right flag; Explore + Acquire + Measure first and Read second; adequacy per view; the FAST tolerances; the out-of-scope list.

Engineering decisions made in the session (Yuriy can overrule any of them):
- **Everything new lives in `renal.js`; `abdomen.js` stays byte-identical to FAST's.** The wrapper registered with `Body.setAbdomen` classifies the kidneys and the bladder first and hands every other point to `Abdomen.classify`; the space of the FAST kidney that a shorter kidney leaves is returned as unclassified so the body classifies it as what lies around (liver or soft tissue). No engine file changed: materials, greys and labels are registered through `Echo.BASE/TEX/LABELLED`.
- **The kidney gains medullary pyramids** (the grades depend on their tips): twelve cones with bases on the inner cortex surface and papillae on the sinus; "cortex" is the shell from the capsule to the pyramids' bases. The sinus is a slit (33 % of the thickness) shifted toward the hilum, so the lateral parenchyma is thick and the hilar lips thin, as in the transverse C.
- **The kidney's turn about its long axis is this app's own** (hilum anteromedial), not the FAST ellipsoid's, which faces the kidney's front anteromedially. The FAST ellipsoid, position and fat are kept. Finding for the FAST spec.
- **Poles and hilum are labels** (like the FAST liver tip) so "pole to pole" and "the C with the hilum" are checkable requirements; the kidney's rendered length is the longest chord between kidney pixels — what two calipers measure.
- **The collecting system is a tree built backwards from the grade definitions**, with a cap: the cavity never enters the outer capsule + cortex (mild, moderate) or capsule + 4 mm (severe), so a dilating system displaces sinus fat and pyramids but never erases the cortex (the FAST lesson about coats that displace). At severe the cups are 0.7 × the pyramid's height, which is what makes the cavity reach the cortex — the first trace showed the fixed 7 mm cups stopping 4 mm short.
- **The renal vein runs anterior to the pelvis and the pelvis is classified before it** — the first trace showed the vein sitting on the sinus centre and hiding the pelvis. The hilum channel is 5.5 mm (7 mm ate the anterior lip to 4.5 mm of cortex) and carries no capsule.
- **The bladder shape family is a rounded box with one squareness number**, fitted to the paper's factors by counting (`tools/case.js fit=1`): n 4 (0.81), n 6 (0.89 — the analytic 5.65 counted 1.3 % low on the voxel grid, so the counted factor decides), n 3.06 (0.72), and the prism n 4.25 with a 70 % taper toward the dome (0.69). Proportions lateral : anteroposterior : cranio-caudal = 55 : 30 : 45 — the FAST ellipsoid helper applies its radii along x, −z, y, so the FAST full bladder is in fact 110 wide, 90 deep and 60 tall; this app's stand-in maps its semi-axes accordingly (the first bladder trace showed a "pouch" in front of the bladder until it did).
- **Truth for Measure = the counted volume inside the wall**; with a balloon the feedback also names its 10 mL (a clarification of SPEC §1 decision 9).
- **One bladder target per view, with alternatives**: the tissue behind the bladder is a uterus or a prostate / seminal vesicles / rectum; the bladder itself may be represented by the balloon (an empty bladder with a balloon is the balloon in a collapsed bladder). A list requirement is satisfied by any alternative at 30 % of its own want (FAST used two targets per view).
- **An unshadowed-organ term in the calibration objective** (the kidney's visible fraction), and a longer shortlist ranked by the full objective before descent: the geometric-only shortlist parked every start under the same rib and the descent could not cross a shadow band. Even so, the long-axis states were finally chosen from a grid over the coronal plane for the one that lights both poles and the pyramid ring (SPEC §4), given to the calibrator as seeds that it keeps only when they render better than its optimum. Wants: kidney 12 cm², poles 2, liver 4 / spleen 3 ("neighbouring"), pyramids 2 as bonus — a want of 20 for the kidney let the area term trade the poles away, and a liver want of 8 pulled the probe up under the ribs.
- **The grading rule reads the rendered image with the model's sample points** (papillae, infundibula, pelvis) and the sinus-fat fraction; the first rule (papillae only) misfired on the left, whose plane cuts fewer papillae. Thresholds ⟨tune⟩: severe fat < 8 %, moderate fat < 40 %, mild cavity ≥ 0.15 cm².
- **Read's sweep (`Views.sweepFor`) presses the probe in**: a steep caudal aim from above the pubis runs into the bone; pressing 30 mm lets the transverse plane reach the balloon at the floor of a small bladder, as it does in life.
- **The extras are placed where the canonical long-axis planes cut the kidney**, per side (cyst and mass at 40° / 27° round the axis; the extra-renal pelvis shifted along the posterior axis), so v0.1 can show every finding at its stored plane; Read may later pick its own plane per finding.
- **Read's algorithm answer set is the four branches a bladder pair can decide**; the kidney branch is taught in the feedback text; a solitary kidney is not a case in v1. **Hypovolaemia hiding a hydronephrosis** is a feedback lesson, not a case.
- Storage keys `renalsim.*`; form `view-feedback`; footer version from `renal-simulator-v0.1`.

Findings for Yuriy (from the sheets and verify): STATUS.md "Findings for Yuriy" — the rib shadow (47 / 59 %, with the measured alternatives), the FAST kidney's turn, the kidney's thickness, the moderate grade's sinus rim, the pelvic depth.

## 13 Sep 2026 (v0.2, the published build)

Decided by Yuriy, project-wide (first applied to the cardiac app at v0.10, then DVT v0.4, gastric v0.3):
- **The live site serves a generated `dist/`, never the repo root.** `netlify.toml` had
  `publish = "."`, so every design note, the assistant instructions, the whole of `tools/`, the
  contact sheets and every annotated source file were on the public URL. The reasoning is a bigger
  giveaway than the code: the code shows *what*, the comments and specs show *why*.
- **`dist/` is committed already built.** Yuriy runs no commands, so nothing may run at deploy
  time; `netlify.toml` has no build command and Netlify only serves files.
- **Rebuilding `dist/` is the last step before zipping any delivery**, because a stale `dist/`
  leaves the live site running old code — the main way the setup fails.

Engineering decisions made in the session:
- **The build reads its file list out of `index.html`**, in real load order, rather than keeping its
  own list — a hand-kept list is the thing that goes stale. This is also what drops the gastric
  app's five interface files: the page never loads them, so they are never published.
- **Only what is provably a local is renamed**: declared somewhere, never used as a property or an
  object key, never named in a string, the markup or the stylesheet. That is why 969 of 1384 names
  survive — most of them double as namespace properties, which is the only way these files talk to
  each other and the way `verify.js` reads the bundle.
- **The tokenizer refuses rather than guesses.** Template literals throw; every token read as a
  regex literal must compile, and the count is reported (there is exactly one, in the keyboard
  handler). A misread `/` is the one way a comment stripper silently corrupts code.
- **The guards are what make this safe, not the care taken writing it.** Two of them fired on the
  first run and caught real faults: the JSON locator had anchored on the namespace initialiser
  `(G.TEE = {})` instead of the data assignment and was packing an empty object — every calibrated
  state would have been lost — and the string-literal comparison then refused the build. Both are
  kept exactly as they are.
- **String literals in hand-written files are compared as a multiset before and after**, which is
  what actually locks the localStorage key, the structure ids and the user-facing text. The three
  generated files are exempt because packing folds their JSON into one base64 literal; their
  content is guaranteed instead by a key-order-aware deep-equality check and a base64 round-trip.
- **One deliberate data change**: the engine stamp's `since` string named the sibling simulators in
  plain English. Nothing reads it (`verify.js` and `regress.js` read `ENGINE.version`), so it is
  blanked and reported on every run; the guard allows that one difference and nothing else.
- **`RENAL_BUNDLE` runs `verify.js` against the published bundle** inside a no-op DOM, and the
  namespace is discovered rather than assumed, since the build renames it.
- **`tools/compare.js` is the only tool that needs Playwright.** Everything else is plain `node`,
  because a build that cannot be run is a build that silently stops being run.

## v0.3 — 23 Sep 2026 (the interface)

- **Started from v0.2, so this was the full Phase-B port** (case B of RENAL-INTERFACE-HANDOFF):
  Yuriy was told before work began.
- **No phone probe in v0.3** (Yuriy, 23 Sep): it needs a second published page, a pairing topic and
  field testing; it follows once the renal views have been checked by hand.
- **Keep the renal engine; do not sync FAST v0.7's model changes in an interface release** (Yuriy,
  23 Sep): the sacrum and the shadow/uterus tones would move renal pixels. echo.js takes only
  FAST v0.8's display split, with renal's tones set back; proved byte-identical by hashing.
- **Kidney controls are per side**, heading and side following the window, switchable by hand.
  The preview's one-set-applied-to-the-viewed-side-and-reset-the-other was a preview convenience;
  Measure's left–right length check needs two independent kidneys.
- **Drawings measure through `Renal.classify`** (FAST rule 6c) and the kidney's own ellipsoid for
  the front silhouette — not the FAST kidney ellipsoid, which is a different size and turn.
- **The drawing cache key is the whole case**, so no adjuster can leave a drawing stale.
- **The shot-body states are each window's home, the quarter turn and a mid-slide (FAST's eight,
  with home instead of the flat-phone start), the six calibrated views and a pathology case**:
  the views are where "Go to a view" takes a learner, and the words must be right there too.
- **Depth range 8–24 cm on every window**, as FAST v0.6 — display only.

## v0.4 — 23 Sep 2026

- **Aorta (Yuriy): from the right flank it is always just anterior to the spine or partly hidden
  by it.** Implemented as anatomy, not as a display rule: aorta 20 mm left of the midline on the
  left anterolateral face of the lumbar body, centre at the level of the body's anterior apex;
  lumbar bodies rounded in front; an opt-in 6 mm vertebral slice thickness. Chosen over a
  display-only fix because the rule is about where the organs are. Engine stamp 2026-09-23.2;
  other apps to follow. Canonical states not recalibrated (all views pass, robustness unchanged).
- **Phone probe added (Yuriy)**, FAST v0.8's verbatim, topic prefix `renal1/`, the same flat
  start as FAST and the lung app. The flat-start test checks the nearest-view readout rather
  than rotation distance, because the right-kidney short axis shares the flat rotation.
- **Tilt pad + press + readouts under the image (Yuriy)**, so fanning and rocking can be done
  while the image and both drawings are in view.

