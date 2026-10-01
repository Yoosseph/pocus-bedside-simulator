# Sources

Every external repo, asset and snippet used in this app: what, where from, what for.
Licensing is to be settled later (Yoseph, 1 Oct 2026); record the licence anyway.

| What | Where from | For | Licence | Status |
|---|---|---|---|---|
| Renal-GU POCUS Simulator engine (`js/`, `tools/`, `SPEC.md`) | Yuriy Bronshteyn, original repo (this fork's history up to `bfdf5bf`) | The ultrasound engine, case model, six views, scoring | Proprietary, see `LICENSE.txt` | In use |
| BodyParts3D 4.0 (male anatomy) | https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ via mirror https://github.com/Kevin-Mattheus-Moerman/BodyParts3D | Male body meshes | CC BY 4.0 — "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International" | Planned (phase 2) |
| HRA united-female v1.5 | Browne & Schlehlein, HuBMAP, https://doi.org/10.48539/HBM352.BTSQ.586; processed copy in https://github.com/JFFTokki/female-atlas (`public/models/atlas-female.json` + chunks) — humanatlas.io is blocked from the agent's network | Female body meshes | CC BY 4.0 | Planned (phase 7) |
| Dental Scope | https://github.com/Yoosseph/dental-scope | Architecture; camera, picking, labels, visibility, section, asset modules; BodyParts3D → GLB pipeline | MIT (code) | Planned (phase 2) |
| female-atlas | https://github.com/JFFTokki/female-atlas | Female data and `scripts/convert-female.py` only | MIT (code), CC BY 4.0 (data) | Planned (phase 7) |
