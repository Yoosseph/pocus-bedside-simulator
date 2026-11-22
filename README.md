# POCUS Bedside Simulator

An open-source, browser-based point-of-care ultrasound (POCUS) trainer. A layered 3D adult
patient (skin, muscles, vessels, nerves, organs, skeleton) lies on a hospital bed in an emergency
department bay. Pick a scan and a region: the camera dives in, peels the layers over the
acoustic window and puts a probe on the skin. Moving that probe drives a real-time simulated
ultrasound image.

**Live demo:** https://yoseph-renal.vercel.app

![Bedside view](docs/shots/phase-3/bedside-desktop.png)

| Scan | Windows | What you can practise |
|---|---|---|
| Renal / bladder | right flank, left flank, suprapubic | kidney long and short axis, hydronephrosis grades and mimics, bladder volume, Foley balloon |
| Gastric | epigastric (supine and right lateral decubitus) | antral views, gastric contents, Perlas volume estimate |
| Cardiac | parasternal, apical, subcostal | PLAX, PSAX, A4C, subcostal and IVC views |
| Lung | six zones per side | A-lines, B-lines, effusion, consolidation, 15 cases |
| DVT | groin, thigh, popliteal | compression ultrasound at six points, thrombus and mimics |

> **For education only.** This is a teaching tool. It is not medical advice, not a medical device
> and not a diagnostic device. The images are simulated from a schematic model, not from patient
> data.

## Who made it

- **Yuriy Bronshteyn, MD** (Duke University) wrote the ultrasound engines and all of their
  clinical content: the anatomy model, the acoustic rendering, the views, the cases and the
  scoring (`js/`, `scans/`, `SPEC.md`, `scans/*/SPEC.md`).
- **Yoseph Naoom** built this app around them: the 3D patient, the bedside scene, the probe,
  the alignment between the 3D body and the engines, and the interface (`src/`, `tools/pipeline/`).

## Quick start

Requirements: Node.js 22 or newer and git. The built 3D models (`public/models/`, about 53 MB)
are committed, so the app runs without the asset pipeline.

```sh
git clone https://github.com/Yoosseph/yoseph-renal.git
cd yoseph-renal
npm install
npm run dev          # http://localhost:5173
```

## Using it

- **Bedside:** orbit with the mouse or one finger, zoom with the wheel or a pinch. Click a
  numbered marker on the body, or a region in the dock on the right.
- **In a region:** drag the probe on the skin to slide it; the wheel over the probe rotates it.
  On touch screens, hold the probe with one finger and turn it with a second.
- **Keys:** `1`–`9` regions · `0` / `Esc` / `B` bedside · `H` / `Home` reset view ·
  `p` / `P` peel / restore a layer · `i` isolate · `l` labels.
  In a region: arrows slide · `Q` / `E` rotate · `W` / `S` fan · `A` / `D` rock ·
  `Z` / `X` press · `[` / `]` depth · `F` / space freeze · `R` reset.
- **Case:** the Case button in the top bar opens presets and an editor for the scan in hand
  (renal: kidneys, bladder, Foley; gastric: contents, volume, age, weight; DVT: leg, thrombus,
  mimics, habitus; lung: 15 cases).
- **Patient:** Male / Female in the top bar. A modesty gown is on by default
  (Layers panel → Equipment → Gown).

URL options: `?sex=female`, `?foley=1`, `?case=<preset id>` (ids in `src/state/cases.ts`),
`?quality=low` (no ambient occlusion), `?quality=high`, `?perf=1` (performance overlay).

## Development

```sh
npm test               # unit tests + the 3D body ↔ engine alignment test (vitest)
npm run typecheck
npm run build          # typecheck + production build into dist/
npm run align          # print the alignment report (organ offsets in mm)
npm run engine:verify  # the renal engine's own checks + the engine lock
npm run scans:verify   # each scan engine against its original app's output
npm run shots          # Playwright screenshots of fixed states of dist/ (needs Chromium)
npm run stability      # context loss, engine failure and memory checks on dist/
npm run assets:fetch && npm run assets:build      # rebuild public/models/male
node tools/pipeline/build_atlas.mjs sex=female    # rebuild public/models/female
```

How the code is organised: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
How to contribute: [`CONTRIBUTING.md`](CONTRIBUTING.md).
Clinical reference for the renal engine: [`SPEC.md`](SPEC.md).
Every external source and its licence: [`SOURCES.md`](SOURCES.md).

## Deploying

The app is a static Vite build (`dist/`), so any static host works. `vercel.json` sets up
Vercel: import the repository, choose the Vite framework and deploy.

- Optional password: set `SITE_PASSWORD` (and optionally `SITE_USER`, default `trainee`) in the
  Vercel project's environment variables and redeploy; `middleware.ts` then asks every request
  for that login (HTTP Basic auth).
- Analytics: the app includes Vercel Web Analytics (cookieless page views). It only reports on
  Vercel, and only once Analytics is enabled in the project. Remove `<Analytics />` from
  `src/ui/App.tsx` if you host it elsewhere or don't want it.

If you host a modified version for others to use, the AGPL requires you to offer them its
source code (see below). The top bar's Source link is there for that: point `SOURCE_URL` in
`src/meta/project.ts` at your fork.

## Licence

Copyright © 2026 Yuriy Bronshteyn and Yoseph Naoom.

The code is licensed under the **GNU Affero General Public License v3.0 or later**
([`LICENSE`](LICENSE)). You may use, study, change and share it, including commercially, as long
as everything you distribute or run as a network service for others is also released under the
AGPL with its source code. For any other licence terms, contact the authors.

The 3D anatomy is derived from BodyParts3D (© The Database Center for Life Science) and the HRA
united-female model (HuBMAP), both under **CC BY 4.0**. See [`NOTICE.md`](NOTICE.md) for the
full attributions and the third-party code this project uses.
