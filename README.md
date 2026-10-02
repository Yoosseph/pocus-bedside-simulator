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

URL options: `?sex=female` (open on the female body), `?foley=1` (a Foley catheter in the case), `?quality=low` (no AO).
