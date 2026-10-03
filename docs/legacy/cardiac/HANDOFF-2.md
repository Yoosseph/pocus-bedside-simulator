# Handoff: POCUS cardiac simulator — session 2

Prepared 11 Sep 2026 by the Claude instance that built the anatomy layer, for the next
instance. Read all of it before changing anything. The package `pocus-engine-wip-v2.2.zip`
is the current state.

---

## 0. How to use this package

**Yuriy:** start a new session with code execution, attach the zip, and say: *"Unzip this,
read HANDOFF-2.md completely, then tell me what you plan to do before you touch anything."*

**Claude, reading order:** this file; then `SPEC.md`; then `js/anatomy.js`, `js/body.js`,
`js/tte.js`, `js/views.js`, `tools/calibrate.js`.

---

## 1. The user and non-negotiable working rules

Yuriy Bronshteyn, MD, FASE — intensivist, anaesthesiologist, echocardiographer, Professor at
Duke. Board certified in advanced perioperative TEE, critical care echo and adult echo.
Chief architect of the ASA Diagnostic POCUS Certificate. **He is the clinical authority.
Never teach him echo. Do ask him to lock conventions.**

- **Explain everything technical at a high-school level.** He asked for this explicitly and
  it is in Claude's memory. No jargon. When you must use a term, define it in one line.
- Concise. Point out contradictions in his requests directly and early.
- **He is non-technical.** No Terminal, no Node. Never ask him to run a command.
- **Two Macs**, used alternately, usually cannot reach the other. Every instruction must work
  from whichever machine he is on. Never rely on a local copy.
- **Delivery:** a zip with a unique versioned name, same-named folder inside, version in the
  footer. He publishes via github.com → Add file → Upload files → drag the *contents* →
  commit to main. Netlify redeploys. GitHub account **thefyuriy**.
- Budget is finite. One polished thing beats three half-built ones.

---

## 2. What exists now

**Anatomy and rendering only. There is no user interface at all.** Everything is driven
through Node tools. Nothing has ever run in a browser.

18 views: 6 basic (Acquire targets) and 12 advanced (recognition-only, named in Explore when
the plane matches, no hints, no scoring).

### Locked spec (see SPEC.md)
One app with a window selector · cardiology orientation, indicator screen right, all views
including IVC · global supine/decubitus toggle, each view calibrated only in the position it
is clinically obtained · ribs and lung modelled, shadowed pixels do not count toward scoring ·
pass 25°/40°/14 mm, ★★ 12°/6 mm, ★★★ 6°/3 mm · **Explore + Acquire in v1, Identify in v1.1**.

### Anatomy built this session (all new since the TEE engine)
- `js/body.js` — torso ellipse (AP semi-axis 118), chest wall layers, ribs (10 mm wide,
  30 mm pitch, 20 mm windows), sternum, xiphoid at z −62, asymmetric diaphragm (right −26,
  central tendon −49, left −56), liver with the left lobe crossing the midline, three
  coplanar hepatic veins, vertebral bodies, **gastric gas** in the left upper quadrant.
- Patient position: torso offset, not heart offset, so there is still one heart model.
- **Subcostal press**: the abdominal wall compresses up to 42 mm AND the imaged surface turns
  cranially by up to 72°. The chest does not compress. This was essential — without it no
  subcostal short axis is reachable.
- `js/tte.js` — pose generator, three windows, state `{u, v, rot, fan, rock, press}`.
- Changes to `js/anatomy.js`: bone occludes the heart via a foreground hook; IVC tilted 25°
  posteriorly as it descends; **SVC and LA appendage deleted entirely** (never seen on TTE);
  coronary sinus added; RV rebuilt as an ellipsoid `ell(H(28,-33,6), U, LH, [46,31,29])`;
  RVOT a flared tube; RV wall 4.5 mm (half the LV's 9 mm), pericardial halo 1.5 mm.

### Two ground-truth rules, both from Yuriy, both load-bearing
1. **No right-sided cavity inside the LV epicardium** (`RIGHT_SIDED`). Guarantees the septum
   is always a slice of the LV's own concentric wall, so it can only bow into the RV.
2. **The outflow tract is trimmed only at a 6 mm collar around the LV cavity**
   (`RIGHT_OUTFLOW`). Rule 1 applied to the RVOT deleted the proximal infundibulum and
   relabelled it septum, which rendered as a fixed RVOT obstruction. Do not merge these.

### Calibration objective (`tools/calibrate.js`)
Two stages. Stage 1 grids on plane geometry. Stage 2 runs coordinate descent with
`areaCost`, which **rasterises coarsely inside the objective** and penalises required
structures that are not visible. Because the raster includes acoustic blocking, this catches
"in the plane but behind a rib", which no geometric proxy could. Also: a free band on the
plane-normal term (`normBand`, default 8°), per-view `want` overrides for structure areas,
and optional `seed` states with a no-regression rule.

---

## 3. State of the 18 views

**Working:** PLAX, PSAX-mid, A4C, SC4C, IVC LAX, IVC SAX, PS RV outflow, PSAX-AoV,
A5C, A2C, A3C, SC SAX mid, SC SAX apical (now correctly hard — see below).

**Broken, with my best diagnosis:**

| View | State | Diagnosis |
|---|---|---|
| `ps-rvin` | Near-empty. Has **never** worked in any revision. Lands on a different 180° rotation every recalculation. | The target is unsatisfiable, not unlucky. It pushes the plane away from the aortic valve, pulmonic valve and mitral annulus simultaneously, and the tricuspid annulus sits right beside the mitral annulus. Rebuild from scratch: anchor on TVC and RA_C, require RA/RV/TV/IVC/CS, exclude only the outflow tract and left heart. Do not add more `away` terms. |
| `sc-rvio` | A jumble. Five or six attempts, each differently wrong. | Should be the **same anatomic plane as `psax-ao`**, obtained from below, with the IVC entering the RA and the liver in the near field. Currently `normal: AR`, `normBand: 8`, both ends pinned. Renders with roughly twice as many structures as the parasternal equivalent, suggesting the sector is too wide or too deep rather than the plane being wrong. **Start by measuring, not by re-aiming.** |
| `sc-basal` | Orientation correct (outflow right, cranial right) but fit score 721 and no mitral valve. | It is obeying the orientation rule by sacrificing the plane. There is a real trade-off between `normBand` and the left/right terms here that has not been resolved. |
| `psax-basal` | No mitral valve. | Plane sits at the wrong level; the footprint that reaches the mitral level lands on a rib. |
| `psax-apical` | A sliver. | Regressed after an RV change; likely collateral, not deep. |

**Note on SC SAX apical:** it is *meant* to be hard. Gastric gas now blocks the beam at
49 mm. Do not "fix" this — Yuriy asked for it.

---

## 4. Mistakes I made. Do not repeat these.

1. **I adjusted shapes by eye instead of measuring.** The RVOT "obstruction" took four rounds
   of reshaping. One numeric trace along the outflow path found it in a single step: cavity
   width read 0, 0, 0, 0, 0, 0, then jumped to 34. Write the trace first. Every time.
2. **I reported work as done without rendering it.** I built three hepatic veins, said
   "done", and never looked. They were invisible because `HEPV` was missing from the label
   list in `echo.js`. He reasonably concluded I had invented the work.
3. **I tuned objective weights reactively.** Several rounds went into nudging weights when
   the objective was structurally wrong (no term for whether required structures were
   visible). Fix the structure, not the numbers.
4. **Several views had no left/right orientation constraint at all**, so the mirror image was
   chosen arbitrarily. This caused the A3C reversal and the subcostal reversals. **Every view
   needs `right`/`left` terms.** A2C silently depended on the LA appendage for orientation
   and broke when the appendage was deleted.
5. **I did not re-render after anatomy changes before reporting.** Anatomy changes invalidate
   every stored canonical state. Recalculate all 18 and look at the sheet before saying
   anything.

---

## 5. Running the tools

```
node tools/calibrate.js [viewId ...]     # rewrites js/canonical.js; ~60 s per view
node tools/tte-sheet.js out.json --canon # renders all canonical views
python3 tools/sheet.py out.json out.png 6
```
Calibration of all 18 exceeds a single command's time limit — run in batches of 4 or 5.
`tte-sheet.js` also takes explicit states: `'window:u,v,rot,fan,rock,depth,press'`.

**Environment:** Node works. There is **no network and no browser**, so Playwright UI testing
is unavailable and nothing can be installed.

---

## 6. What to do next, in order

1. **Fix the subcostal family.** Nearly every remaining failure lives in that one window,
   which suggests something structural rather than three unrelated bugs. Measure before
   changing anything.
2. **Rebuild `ps-rvin`** from scratch.
3. **Then build the UI** — Explore and Acquire, per the locked spec. This has not started.
   `js/app.js`, `js/probeui.js`, `js/scene3d.js`, `js/profile.js` and `js/feedback.js` are
   still the inherited TEE versions and have not been touched or adapted.

---

## 7. Two threads left open

**Memory.** An export of Yuriy's context exists (`MEMORY-IMPORT.md` in the original handoff)
but could not be imported: this chat only has the legacy memory-edit scratchpad, not the
memory-store write tools. The built-in importer at
`claude.ai/settings/capabilities?open_memory_import=true` is the correct route.

**Protecting the model.** Yuriy asked how to stop the geometry being copied from the live
site. Conclusion reached: the site is a static app, so all source is readable by anyone; a
private repo does not help; moving the model server-side would break interactivity because
the image is computed continuously as the probe moves; an executable does not help unless
rewritten in a compiled language. **WebAssembly is the right answer** — compile the anatomy
and renderer to a binary, keep the interface as ordinary JavaScript, publish exactly as now,
and gain 2–4× speed as a bonus. Do it **after** the anatomy settles, and it needs a session
with network access to install a compiler. A `LICENSE.txt` is already in the package and is
written to be app-agnostic so he can reuse it across his other apps. He was also advised to
check Duke's intellectual property policy before relying on any of this.
