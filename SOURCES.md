# Sources

Every external repo, asset and snippet used in this app: what, where from, what for.
Licensing is to be settled later (Yoseph, 1 Oct 2026); record the licence anyway.

| What | Where from | For | Licence | Status |
|---|---|---|---|---|
| Renal-GU POCUS Simulator engine (`js/`, `tools/`, `SPEC.md`) | Yuriy Bronshteyn, original repo (this fork's history up to `bfdf5bf`) | The ultrasound engine, case model, six views, scoring | Proprietary, see `LICENSE.txt` | In use |
| BodyParts3D **3.0** (male anatomy) — 88 STL parts listed in `tools/pipeline/fma_ids.txt` | Mirror https://github.com/Kevin-Mattheus-Moerman/BodyParts3D (original: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/). 3.0, not 4.0: dbarchive and Zenodo are blocked from the agent's network and the 4.0 export in female-atlas has no whole liver | Male body: skin (posed, arms folded), torso/pelvic skeleton, abdominal and pelvic organs → `public/models/male/*.glb` | CC BY 4.0 — "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International" | In use (phase 2) |
| HRA united-female v1.5 | Browne & Schlehlein, HuBMAP, https://doi.org/10.48539/HBM352.BTSQ.586; processed copy in https://github.com/JFFTokki/female-atlas (`public/models/atlas-female.json` + chunks) — humanatlas.io is blocked from the agent's network | Female body meshes | CC BY 4.0 | Planned (phase 7) |
| Dental Scope | https://github.com/Yoosseph/dental-scope | Architecture (Vite/React/TS/Zustand + imperative Three.js engine, pure visibility resolver). Copied: `src/engine/animator.ts` (verbatim). Adapted: `src/engine/camera.ts` (spherical-arc fly-to, clipping), `src/engine/assets.ts` (GLB loader, meshopt), `tools/pipeline/compress.mjs`, `tools/pipeline/fetch_bodyparts3d.mjs` | MIT (code) | In use (phase 2) |
| female-atlas | https://github.com/JFFTokki/female-atlas | Female data and `scripts/convert-female.py` only | MIT (code), CC BY 4.0 (data) | Planned (phase 7) |
| Three.js 0.186 (+ examples: OrbitControls, GLTFLoader, meshopt decoder, RoomEnvironment, RoundedBoxGeometry) | https://github.com/mrdoob/three.js | 3D engine, studio environment, bed and bag primitives | MIT | In use |
| three-mesh-bvh | https://github.com/gkjohnson/three-mesh-bvh | Fast raycasts on the skin (hotspot occlusion now, probe collision in phase 4) | MIT | In use |
| React 19, Zustand 5, Vite 8, TypeScript 7, Vitest | npm | App shell, state, build, tests | MIT / Apache-2.0 | In use |
| glTF Transform 4, meshoptimizer | https://gltf-transform.dev, https://github.com/zeux/meshoptimizer | GLB weld/quantize/meshopt compression | MIT | In use (pipeline) |
| trimesh, fast-simplification, numpy, scipy, rtree | PyPI | Asset pipeline: load STL, decimate, pose, ray-cast anchors | MIT / BSD | In use (pipeline) |
| playwright-core | https://github.com/microsoft/playwright | Screenshot tests (`tools/shots.mjs`) | Apache-2.0 | In use |
| Hospital bed, Foley bag and catheter | Built procedurally in `src/engine/bed.ts` (no external asset) | Bedside scene | — | In use |
