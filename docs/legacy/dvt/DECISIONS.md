# DVT Compression Ultrasound Simulator — decisions log

## 13 Sep 2026 (build session 1, v0.1)

### Decided by Yuriy, before any code

- **Adequate compression = the artery's outer anteroposterior diameter indented by 7 %, i.e. p = 0.7.**
  The handout locked a normal vein's walls touching at p = 0.6 and the artery indenting 10 % at
  p = 1, but never locked how much indentation counts as adequate. Anything below p = 0.6 would
  have left a normal vein with a residual lumen at the moment the clip was judged adequate — the
  app would have called a normal vein non-compressible and scored the clip good. 7 % clears the
  collapse point with margin and stays short of the maximum. `verify.js` now asserts the ordering
  directly: a normal vein is shut at or before the adequate pressure, at every point.
- **Windows open at pressure 0**; 0.2 is kept only as the "release the resting pressure" warning.
  Under the locked collapse law a vein at 0.2 is already a third flattened, so opening there would
  have made every rest frame of every Read clip show a partly collapsed vein.
- **The popliteal screen convention is chosen from the rendered contact sheet**, both ways on both
  legs, rather than guessed now. Still open (STATUS gap 2).
- **The interface adapts the gastric app's Phase B and does not wait for FAST Phase B.** The gastric
  app is the only package with a finished interface; FAST and renal are engine-only and their
  interfaces wait on a session that has not happened. The leg needs three windows, a leg drawing and
  a compression control, so little of FAST's abdominal Phase B would have carried over.

The handout's other twelve section-3 items were accepted as written.

### Engineering decisions made in the session

- **The leg lives in the body frame, offset.** `anatomy.js` owns `classify`, `blocking`, `cull`, the
  material table and the structure registry, and it tests its heart model *before* the registered
  background. A leg authored at the frame origin would sit inside the heart. Mapping the leg frame
  in at `Z_CREASE = −412` (the pubis level of the torso model) puts the limb 260 mm clear of
  anything cardiac, lets `blocking()`'s own `HEART_ZMIN = −72` short-circuit protect the shadow
  pre-pass, and costs no engine change at all.
- **`leg.js` really does replace `body.js`** — the engine's coupling to it is two functions
  (`setPosition`, `surface`) plus the `Anatomy.setBackground` / `setForeground` hooks. But the load
  order is load-bearing: `leg.js` must precede `echo.js` (grey table from `MAT.*`) and `tte.js`
  (which captures `TEE.Body`). `body.js` still ships, unloaded, because `regress.js` substitutes it
  into the other apps.
- **A linear array is not the limit R → ∞.** `yTop = R·cos(half)` diverges, so it gets its own
  branch in six functions of `echo.js`, with the polar path left untouched line for line. Proven by
  regression: FAST and renal differ by 0.00 % of pixels, and gastric by exactly the figure the
  unmodified engine already produced.
- **Depth attenuation is app-scoped, not probe-scoped.** The deep-habitus lesson needs the
  curvilinear Explore option to attenuate too, so the option belongs to the app (`windows.js`), not
  to the linear geometry. `attenAbs = 0.010` per mm is chosen because 0.4 / 40 mm = 0.010, so the
  4 cm default image is pixel-for-pixel what the historic renderer drew.
- **Speckle size is app-scoped for the same reason.** A 5–13 MHz linear array resolves far finer
  speckle than an abdominal curvilinear probe; `texScale = 0.45`.
- **Leg muscle has its own material.** The shared `MAT.MUSCLE` shade rule carries a sine keyed to the
  body's anterior axis, tuned for the abdominal rectus; on a limb it draws diagonal corduroy.
- **Pulsation is not an engine change.** `raster()` has no time argument, but the phase lives in the
  model (`Leg.setPhase`), so nothing was added to the shared renderer for it.
- **`rot = 0` is the short axis**, via `i0 = [-1,0,0]` (the marker toward the patient's right). With
  the abdominal convention this puts the patient's right on screen left, so the medial vein falls
  screen-left on the left leg and screen-right on the right **with no mirroring code** — the target
  landmarks are body-frame points and flip with the leg on their own.
- **The wall is the ellipse shrunk in both semi-axes**, not a radial distance from the surface. The
  radial approximation used for round organs elsewhere reads several millimetres of clearance
  across a lumen a fraction of a millimetre tall, so a fully collapsed vein kept a sliver of lumen
  and the compressibility ground truth would have been wrong.
- **An occluded vein does not widen.** The lateral widening of a squashed vein is scaled by the free
  fraction of its lumen; a lumen full of solid thrombus has nowhere to go.
- **Compressibility is judged on the vein's whole cross-section** — lumen, wall and any thrombus —
  not on the black part. A fully occluded vein shows no black at all, and a lumen-only rule read it
  as compressed. Threshold: flattened to under 25 % of the resting cross-section ⟨tune⟩.
- **The artery's indentation is measured on its OUTER area** (lumen + wall). The lumen alone falls
  faster than the outer diameter, because the wall keeps a fixed thickness while the lumen thins: a
  10 % outer indentation shrinks a 4.6 mm artery's lumen by 12.5 %.
- **Bone clearance is required only as far as the target.** The distal femur lies behind the
  popliteal vessels in every living knee; an objective that penalised it walked point 5 off its own
  plane by 8 mm and 10°, and a fixed 40 mm health rule failed the point outright.
- **Point 3 is 68 mm below the crease and point 6 is 300 mm** (both ⟨tune⟩), moved from 60 and 350
  because at the original heights the two femoral arteries had not separated and the distal vein
  had already turned into the popliteal fossa.
- Vessel node tables must be written from the highest z downward; `vessel()` now throws if they are
  not. Two tables written the other way round made the great saphenous vein and the lateral
  perforator silently invisible — the structures existed and rendered nothing.

### Faults the numeric trace caught before a single pixel was drawn

Four, each in one step: three window height ranges written descending so `clampState` pinned every
footprint to one end; the femur and tibia polylines written `[z, x, y]` where every other polyline
in the file is `[x, y, z]`, which put bone across the groin; two window centre lines whose inward
rays missed their own vessels (an ellipse's normal does not point at its axis); and the distal
femoral vein 57 mm deep from any reachable window. Writing the trace first is cheaper than looking.
