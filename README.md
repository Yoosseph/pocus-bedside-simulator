# Bedside Ultrasound (yoseph-renal)

A 3D adult patient lying on a hospital bed in a light studio. Pick a region — right flank, left
flank, suprapubic — and the camera flies in; later phases put a probe on the skin that drives
Yuriy Bronshteyn's renal-GU ultrasound engine (`js/`, loaded unchanged).

Start here: `handoff.md` (state and next steps), `CLAUDE.md` (rules), `SOURCES.md`, `SPEC.md`.

```
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (vitest)
npm run build        # typecheck + production build into dist/
npm run shots        # screenshots of fixed states of dist/ (Playwright; set CHROMIUM if needed)
npm run engine:verify   # the ultrasound engine's own checks + the engine lock
```

Keys: `1` `2` `3` regions · `0`/`Esc` bedside · `S` skin · `K` skeleton · `O` organs · `+`/`-` zoom.
