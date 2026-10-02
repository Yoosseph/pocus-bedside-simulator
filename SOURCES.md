# Sources

Every external repo, asset and snippet used in this app: what, where from, what for.
Licensing is to be settled later (Yoseph, 1 Oct 2026); record the licence anyway.

| What | Where from | For | Licence | Status |
|---|---|---|---|---|
| Renal-GU POCUS Simulator engine (`js/`, `tools/`, `SPEC.md`) | Yuriy Bronshteyn, original repo (this fork's history up to `bfdf5bf`) | The ultrasound engine, case model, six views, scoring | Proprietary, see `LICENSE.txt` | In use |
| BodyParts3D **4.0** (male anatomy), as processed by female-atlas (`public/models/atlas.json` + `body-*.bin`) | https://github.com/JFFTokki/female-atlas (original: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/; dbarchive/Zenodo blocked from the agent's network). Fetched by `tools/pipeline/fetch_atlas.mjs` | Male body, 7 layers (skin, muscles, arteries, veins, nerves, organs, skeleton) → `public/models/male/*.glb` | CC BY 4.0 — "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International" | In use (phase 2 rework) |
| BodyParts3D 3.0 STL mirror | https://github.com/Kevin-Mattheus-Moerman/BodyParts3D | First phase-2 body (removed, see handoff) | CC BY 4.0 | Removed |
| HRA united-female v1.5 | Browne & Schlehlein, HuBMAP, https://doi.org/10.48539/HBM352.BTSQ.586; processed copy in https://github.com/JFFTokki/female-atlas (`public/models/atlas-female.json` + chunks) — humanatlas.io is blocked from the agent's network | Female body (her skin, breasts, organs, heart, lungs, vertebrae, pelvis, leg bones, main vessels) → `public/models/female/*.glb` | CC BY 4.0 | In use (phase 7) |
| Dental Scope | https://github.com/Yoosseph/dental-scope | Architecture (Vite/React/TS/Zustand + imperative Three.js engine, pure visibility resolver). Copied: `src/engine/animator.ts` (verbatim). Adapted: `src/engine/camera.ts` (fly-to), `src/engine/assets.ts` (GLB loader, meshopt), the tissue shader in `src/engine/anatomy.ts` (data-texture per-part styling, grain, edge darkening, highlight), the studio look | MIT (code) | In use |
| female-atlas | https://github.com/JFFTokki/female-atlas | Processed BP3D 4.0 data (male; and the parts warped into the female) and HRA female data (`atlas-female.json`) | MIT (code), CC BY 4.0 (data) | In use |
| Three.js 0.186 (+ examples: OrbitControls, GLTFLoader, meshopt decoder, RoomEnvironment, RoundedBoxGeometry, EffectComposer, GTAOPass, OutputPass, BufferGeometryUtils) | https://github.com/mrdoob/three.js | 3D engine, studio, AO, bed/probe primitives | MIT | In use |
| three-mesh-bvh | https://github.com/gkjohnson/three-mesh-bvh | Raycasts: part picking, probe on skin, hotspot occlusion, landmark casting in the pipeline | MIT | In use |
| React 19, Zustand 5, Vite 8, TypeScript 7, Vitest, @types/node | npm | App shell, state, build, tests (node types for the alignment test only) | MIT / Apache-2.0 | In use |
| glTF Transform 4, meshoptimizer | https://gltf-transform.dev, https://github.com/zeux/meshoptimizer | GLB weld/quantize/meshopt compression | MIT | In use (pipeline) |
| trimesh, fast-simplification, numpy, scipy, rtree | PyPI | Old BP3D 3.0 pipeline (removed) | MIT / BSD | Removed |
| playwright-core | https://github.com/microsoft/playwright | Screenshot tests (`tools/shots.mjs`) | Apache-2.0 | In use |
| Hospital bed, Foley kit, probe and scan fan | Procedural: `src/engine/bed.ts`, `src/engine/probe.ts` | Bedside scene, probe | — | In use |
| Inter, JetBrains Mono (`@fontsource-variable/inter`, `@fontsource/jetbrains-mono`) | npm / Fontsource | UI and ultrasound panel type | OFL 1.1 | In use |
| Human Atlas (humanatlas.io) | Yoseph's screenshots | Visual reference only (lighting, palette, layer peeling); no code or assets | — | Reference |
| @vercel/functions | https://www.npmjs.com/package/@vercel/functions (pattern from https://vercel.com/docs/routing-middleware/api) | `middleware.ts`: `next()` for the password gate on Vercel | Apache-2.0 | In use (deploy) |
