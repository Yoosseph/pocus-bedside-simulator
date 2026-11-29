# Notice

POCUS Bedside Simulator
Copyright © 2026 the POCUS Bedside Simulator contributors

- Ultrasound engines, clinical models, cases, views and scoring (`js/`, `scans/`, `tools/` engine
  tools, `docs/renal-spec.md`, `scans/*/SPEC.md`): Yuriy ([@thefyuriy](https://github.com/thefyuriy)).
- 3D application, bedside scene, alignment and asset pipeline (`src/`, `tools/pipeline/` and the
  rest of the repository): Yoseph ([@Yoosseph](https://github.com/Yoosseph)).

Licensed under the GNU Affero General Public License, version 3 or (at your option) any later
version. See `LICENSE` at the repository root.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without
even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. It is a teaching
tool: it is not medical advice, not a medical device and not a diagnostic device.

## 3D anatomy data (CC BY 4.0)

The models in `public/models/` are derived works of the following datasets and are distributed
under the Creative Commons Attribution 4.0 International licence
(https://creativecommons.org/licenses/by/4.0/). They were converted, simplified, re-posed,
aligned and, for the female body, combined and warped; see `tools/pipeline/`.

- **BodyParts3D**, © The Database Center for Life Science, licensed under CC Attribution 4.0
  International. https://dbarchive.biosciencedbc.jp/en/bodyparts3d/
  Used through the processed copy in https://github.com/JFFTokki/female-atlas.
- **HRA united-female v1.5** (Human Reference Atlas), Browne & Schlehlein, HuBMAP.
  https://doi.org/10.48539/HBM352.BTSQ.586 — CC BY 4.0.
  Used through the processed copy in https://github.com/JFFTokki/female-atlas.

## Third-party code

- **Dental Scope** (https://github.com/Yoosseph/dental-scope), MIT licence, © 2026 Yoseph and Dental Scope contributors.
  `src/engine/animator.ts` is copied from it; `src/engine/camera.ts`, `src/engine/assets.ts` and
  the tissue shader in `src/engine/anatomy.ts` are adapted from it.
- **female-atlas** (https://github.com/JFFTokki/female-atlas), MIT licence (code), © 2026 ashemag: the processed
  atlas data fetched by `tools/pipeline/fetch_atlas.mjs`.
- **three.js** and its examples (MIT), **three-mesh-bvh** (MIT), **React** (MIT), **Zustand**
  (MIT), **glTF Transform** (MIT), **meshoptimizer** (MIT), **Playwright** (Apache-2.0),
  **@vercel/analytics** (MPL-2.0), **@vercel/functions** (Apache-2.0).
- Fonts: **Inter** and **JetBrains Mono** via Fontsource, SIL Open Font License 1.1.

The full list, with what each source is used for, is in `docs/SOURCES.md`. npm dependencies carry their
own licence files in `node_modules/`.
