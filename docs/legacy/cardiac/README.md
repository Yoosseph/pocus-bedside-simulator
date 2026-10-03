# POCUS Cardiac Simulator

© 2026 POCUS Bedside Simulator contributors

A free, browser-based simulator for learning how **where you put the probe and how you aim it** determines the cardiac ultrasound image. You place a probe on a schematic chest, slide, rotate, fan, rock (and press, under the xiphoid), and the image updates live. A 3D inset shows the plane cutting through the heart.

It is a teaching model, not a diagnostic device. The geometry is schematic.

## Modes

- **Explore** — every control is unlocked. A live "nearest standard view" readout names the view when the plane matches. "Go to a view" animates the probe to any view; four guided moves show the classic transitions (PLAX → PSAX, PSAX fan to the apex, the apical rotation sweep, subcostal 4C → IVC).
- **Acquire** — obtain one of the six basic views, then press **Store image** to score it. Pass = the defining structures are on screen and unshadowed, unwanted structures absent, plane within 25° and key landmark within 14 mm. ★★ within 12°/6 mm, ★★★ within 6°/3 mm. Hints cap the score at ★★. Scoring compares the plane in the heart, so any route to the right plane passes; "right plane, blocked window" is reported separately from "wrong plane".
- **Identify** — planned for v1.1.

## Views

Six basic views (Acquire targets): PLAX, PSAX mid-ventricular, A4C, SC4C, IVC long axis, IVC short axis.
Twelve advanced views are recognised in Explore when their reference image passes the health check (`node tools/verify.js` lists which). In v0.8 seven are recognised; five are hidden until their anatomy is fixed.

## Controls

| Motion | On screen | Keys |
|---|---|---|
| Slide | drag the footprint on the chest; tap a window to move there | arrows |
| Rotate | drag the knob on the ring | Q / E |
| Fan / rock | drag the dot on the tilt pad | W / S · A / D |
| Press (subcostal) | drag the gauge | Z / X |
| Window | segmented control or tap the box | 1 / 2 / 3 |
| Patient position | Left lateral / Supine | — |
| Screen | Cardiology (indicator right) / EM (left) | — |

## Phone as the probe

**📱 Phone probe** (top of the Probe panel) links a phone as a hand-held probe: the app
shows a code and QR, the phone opens `probe.html` and enters it. Held upright like a probe,
tilting the phone **fans**, turning it in the palm **rotates**, heeling it sideways
**rocks**; a thumb-drag on its screen **slides** and a slider **presses** (subcostal).
**Zero** on the phone re-centres at the window's start position. Needs internet on both
devices; pairing meets on a public relay and upgrades to a direct connection when it can.

## Image detail

The **Detail** control under the image sets how finely the settled image is redrawn:
Auto (up to 4× when the machine keeps up), High (2×), Max (4×), Off. While the probe moves,
a coarse image keeps the frame rate; the sharp pass runs in the background and never blocks.

Shift = fine steps. R resets the probe in the current window. L toggles labels.

## Files

| File | What it is |
|---|---|
| `index.html`, `styles.css` | page and layout |
| `js/anatomy.js` | the heart model (3D solids in one body frame) |
| `js/body.js` | torso, chest wall, ribs, sternum, lungs, diaphragm, liver, stomach gas |
| `js/tte.js` | probe pose for the three windows; patient position; screen convention |
| `js/echo.js` | renders the imaging plane as a shadowed sector image |
| `js/views.js` | view definitions, scoring, health check |
| `js/canonical.js` | **generated** — reference probe state per view |
| `js/scene3d.js` | 3D inset and the heart silhouette used by the chest drawing |
| `js/torsoui.js` | the chest / probe control, tilt pad, press gauge, keyboard |
| `js/profile.js` | email sign-in, progress in localStorage |
| `js/feedback.js` | per-view comments via Netlify Forms |
| `js/app.js` | modes and wiring |
| `tools/` | developer checks (Node) — not needed to run the site |

## Feedback email

Comments go to the Netlify form **view-feedback**. To receive them by email: Netlify dashboard → the site → **Forms** → `view-feedback` → **Settings and usage** → **Form notifications** → **Add notification → Email notification** and enter your address.

## Developer notes

```
node tools/verify.js                    # health, self-score, robustness and speed of every view
node tools/calibrate.js [viewId ...]    # re-derives js/canonical.js (~60 s per view; run in batches)
node tools/tte-sheet.js out.json --canon && python3 tools/sheet.py out.json out.png 6
```

`verify.js` must be run after any change to `anatomy.js`, `body.js`, `tte.js` or `views.js`. It ends with "all views pass" only when every basic view's reference image is recognisable; advanced views that fail are hidden from the app automatically.
