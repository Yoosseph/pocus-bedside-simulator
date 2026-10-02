# Bedside Ultrasound (yoseph-renal)

A layered 3D adult patient (skin, muscles, vessels, nerves, organs, skeleton) on a hospital bed
in a light studio. Pick a region — right flank, left flank, suprapubic — and the camera dives in,
peels the layers over the window and puts a probe on the skin that drives Yuriy Bronshteyn's
renal-GU ultrasound engine (`js/`, loaded unchanged in a Web Worker).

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
npm run assets:fetch && npm run assets:build   # rebuild public/models/male from BodyParts3D 4.0
node tools/pipeline/build_atlas.mjs sex=female  # rebuild public/models/female (HRA + warped BodyParts3D)
```

Keys: `1` `2` `3` regions · `0`/`Esc`/`B` bedside · `H`/`Home` reset view · `p`/`P` peel/restore · `i` isolate · `l` labels.
In a region: arrows slide · `Q`/`E` rotate · `W`/`S` fan · `A`/`D` rock · `Z`/`X` press ·
`[`/`]` depth · `F`/space freeze · `R` reset. Drag the probe on the skin; wheel over it rotates.

The modesty gown is on by default (Layers panel → Equipment → Gown).

URL options: `?sex=female` (open on the female body), `?foley=1` (a Foley catheter in the case),
`?case=<preset id>` (open on a preset, ids in `src/state/cases.ts`), `?quality=low` (no AO).

Case: the top bar's Case button opens the presets and the Edit case drawer (kidneys, bladder, Foley).
Touch: hold the probe with one finger, turn it with a second (two-finger twist).

## Deploy (Vercel)

The engine in `js/` is proprietary (`LICENSE.txt`) and is served as `/engine/*.js`, so the site
must not be public. `middleware.ts` puts every request behind HTTP Basic auth:

1. Import the GitHub repo in Vercel (framework Vite; `vercel.json` sets `npm run build` → `dist/`).
2. Project → Settings → Environment Variables: `SITE_PASSWORD` (required) and `SITE_USER`
   (optional, default `trainee`). Without `SITE_PASSWORD` the site answers 503 (fails closed).
3. Deploy, open the URL, log in with the user and password.
