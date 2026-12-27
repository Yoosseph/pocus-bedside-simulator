# POCUS Bedside Simulator

[![Live demo](https://img.shields.io/badge/demo-live-2ea44f)](https://pocus-bedside-simulator.vercel.app)
[![CI](https://github.com/Yoosseph/pocus-bedside-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/Yoosseph/pocus-bedside-simulator/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-r186-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](docs/CONTRIBUTING.md)

An open-source, browser-based point-of-care ultrasound (POCUS) trainer. A layered 3D adult
patient (skin, muscles, vessels, nerves, organs, skeleton) lies on a hospital bed in an emergency
department bay. Pick a scan and a region: the camera dives in, peels the layers over the
acoustic window and puts a probe on the skin. Moving that probe drives a real-time simulated
ultrasound image.

**Live demo:** https://pocus-bedside-simulator.vercel.app

![The bedside view: a layered 3D patient on a hospital bed with scan regions marked](docs/screenshots/bedside.png)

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

![Scanning the right flank: the probe on the 3D body drives the live ultrasound image of the right kidney](docs/screenshots/right-flank.png)

## Quick start

Requirements: Node.js 22 or newer and git. The built 3D models (`public/models/`, about 53 MB)
are committed, so the app runs without the asset pipeline.

```sh
git clone https://github.com/Yoosseph/pocus-bedside-simulator.git
cd pocus-bedside-simulator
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

## Documentation

| | |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the code is organised |
| [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) | How to contribute |
| [`docs/renal-spec.md`](docs/renal-spec.md), `scans/*/SPEC.md` | Clinical reference for each engine |
| [`docs/SOURCES.md`](docs/SOURCES.md) | Every external source and its licence |
| [`docs/SECURITY.md`](docs/SECURITY.md) · [`docs/CODE_OF_CONDUCT.md`](docs/CODE_OF_CONDUCT.md) | Reporting problems, community rules |

## Deploying

The app is a static Vite build (`dist/`), so any static host works. `vercel.json` sets up
Vercel: import the repository, choose the Vite framework and deploy.

- Optional password: set `SITE_PASSWORD` (and optionally `SITE_USER`, default `trainee`) in the
  Vercel project's environment variables and redeploy; `middleware.ts` then asks every request
  for that login (HTTP Basic auth).
- Analytics: the app includes Vercel Web Analytics (cookieless page views). It only reports on
  Vercel, and only once Analytics is enabled in the project. Remove `<Analytics />` from
  `src/ui/App.tsx` if you host it elsewhere or don't want it.
- Umami: `index.html` also loads the project's own Umami counter (cookieless page views). It only
  counts on the addresses in `data-domains`; to use yours, change that list and the website ID, or
  remove the tag.

If you host a modified version for others to use, the AGPL requires you to offer them its
source code (see below). The top bar's Source link is there for that: point `SOURCE_URL` in
`src/meta/project.ts` at your fork.

## Contact form

The Contact button in the top bar opens a form that posts to `api/contact.ts`, a Vercel Function
that forwards the message through [Resend](https://resend.com). No key or address is stored in
this repository; they are read from environment variables in the Vercel project
(Settings → Environment Variables):

| Variable | Required | Value |
|---|---|---|
| `RESEND_API_KEY` | yes | A Resend API key. "Sending access" is enough. |
| `CONTACT_TO_EMAIL` | yes | The inbox that receives the messages. Several addresses can be separated by commas. |
| `CONTACT_FROM_EMAIL` | no | The sender, on a domain verified with Resend. Without it the function sends from `onboarding@resend.dev`, which only delivers to the address the Resend account was registered with. |

Never give these a `VITE_` prefix: Vite copies every `VITE_` variable into the public JavaScript.
Without them the site still builds and runs; the form says it is not set up and points to the
GitHub issues instead. `npm run dev` does not serve the function, so use `vercel dev` to try the
form locally.

## Contributors

| | Contributor | Contribution |
|---|---|---|
| <img src="https://github.com/thefyuriy.png" width="48" alt=""> | **Yuriy, MD, FASE** ([@thefyuriy](https://github.com/thefyuriy))<br>Associate Professor of Anesthesiology, Duke University School of Medicine | The domain knowledge behind the simulator. An intensivist and anesthesiologist with board certification in critical care echocardiography and advanced perioperative TEE, he wrote the five ultrasound engines and all of their clinical content: the anatomy model, the acoustic rendering, the views, the cases and the scoring (`js/`, `scans/`, the clinical specs). |
| <img src="https://github.com/Yoosseph.png" width="48" alt=""> | **Yoseph** ([@Yoosseph](https://github.com/Yoosseph))<br>Computer engineer | Pieced the app together around Yuriy's engines: the layered 3D patient, the bedside scene, the probe, the alignment between the 3D body and the engines, the interface and the asset pipeline (`src/`, `tools/pipeline/`). |

**Co-creators of the original simulators** (credited in those apps): Ben Smith, MD; Ryan Martin;
Nitin Mehdiratta, MD (renal-GU) · Dr. Sundar Krishnan; Dr. Omar Al-Qudsi (cardiac) ·
Dr. Anahi Perlas; Dr. Stephen Haskins (gastric).

**Clinical protocols:** gastric ultrasound after Perlas et al.; DVT compression after
Theophanous et al., J. Vis. Exp. 192, e64601 (2023); lung ultrasound after Pereira et al.,
J. Vis. Exp. 193, e64722 (2023).

**Anatomy data:** BodyParts3D (The Database Center for Life Science), the HRA united-female
model (HuBMAP) and its processed copy in [female-atlas](https://github.com/JFFTokki/female-atlas).

Want to be on this list? See [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md).

## Licence

Copyright © 2026 the POCUS Bedside Simulator contributors (see [Contributors](#contributors)).

The code is licensed under the **GNU Affero General Public License v3.0 or later**
([`LICENSE`](LICENSE)). You may use, study, change and share it, including commercially, as long
as everything you distribute or run as a network service for others is also released under the
AGPL with its source code. For any other licence terms, contact the authors.

The 3D anatomy is derived from BodyParts3D (© The Database Center for Life Science) and the HRA
united-female model (HuBMAP), both under **CC BY 4.0**. See [`docs/NOTICE.md`](docs/NOTICE.md) for the
full attributions and the third-party code this project uses.
