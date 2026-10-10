# Temporary Placeholder Name (yoseph-renal)

A layered 3D adult patient (skin, muscles, vessels, nerves, organs, skeleton) on a hospital bed
in a light studio. Pick a scan — renal, gastric, cardiac, lung, DVT — and one of its regions, and
the camera dives in, peels the layers over the window and puts a probe on the skin that drives
that scan's ultrasound engine: Yuriy Bronshteyn's renal-GU engine (`js/`) or one of his other
simulators stripped to what it adds (`scans/<id>/`, see `scans/README.md`). Every engine is
loaded unchanged in its own Web Worker.

Start here: `handoff.md` (state and next steps), `CLAUDE.md` (rules), `SOURCES.md`, `SPEC.md`.

```
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests + the engine ↔ body alignment test (vitest)
npm run align        # print the alignment report
npm run perf:worker  # ultrasound worker timings (after npm run build)
npm run build        # typecheck + production build into dist/
npm run shots        # screenshots of fixed states of dist/ (Playwright; set CHROMIUM if needed)
npm run engine:verify   # the ultrasound engine's own checks + the engine lock
npm run scans:verify    # each scan's own verify.js against its original app's output
npm run assets:fetch && npm run assets:build   # rebuild public/models/male from BodyParts3D 4.0
node tools/pipeline/build_atlas.mjs sex=female  # rebuild public/models/female (HRA + warped BodyParts3D)
```

Keys: `1`–`9` regions (renal 1–3, epigastric 4, cardiac 5–7, chest 8–9; the legs from the dock) · `0`/`Esc`/`B` bedside · `H`/`Home` reset view · `p`/`P` peel/restore · `i` isolate · `l` labels.
In a region: arrows slide · `Q`/`E` rotate · `W`/`S` fan · `A`/`D` rock · `Z`/`X` press ·
`[`/`]` depth · `F`/space freeze · `R` reset. Drag the probe on the skin; wheel over it rotates.

The modesty gown is on by default (Layers panel → Equipment → Gown).

URL options: `?sex=female` (open on the female body), `?foley=1` (a Foley catheter in the case),
`?case=<preset id>` (open on a preset, ids in `src/state/cases.ts`), `?quality=low` (no AO).

Case: the top bar's Case button opens the presets and the Edit case drawer of the scan in hand
(renal: kidneys, bladder, Foley; gastric: contents, volume, age, weight; DVT: leg, thrombus,
mimics, habitus; lung: the 15 cases; cardiac: none).
Touch: hold the probe with one finger, turn it with a second (two-finger twist).

## Deploy (Vercel)

The site is a public demo. Everything the browser runs is downloadable by visitors, including the
engine in `js/` (served unchanged as `/engine/*.js`); it stays proprietary under `LICENSE.txt`
(the protection is the licence, not the site). `middleware.ts` can still put the site behind a
login:

1. Import the GitHub repo in Vercel (framework Vite; `vercel.json` sets `npm run build` → `dist/`).
2. Deploy. The site is public by default.
3. Optional password: Project → Settings → Environment Variables: `SITE_PASSWORD` and `SITE_USER`
   (default `trainee`), then redeploy. With `SITE_PASSWORD` set, `middleware.ts` asks every
   request for that login (HTTP Basic auth); remove it and redeploy to make the site public again.
4. Analytics: Project → Analytics → Enable, then redeploy. `index.html` loads Vercel Web
   Analytics from `/_vercel/insights/script.js` (cookieless page views, no npm package).
