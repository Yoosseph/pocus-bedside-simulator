# v0.6 publishing verification (v0.5 record below)

## v0.6 checks actually run (22 Sep 2026, delivery container)

- `node tools/verify.js` and `POCUS_BUNDLE=dist/js/sim.js node tools/verify.js`: both print the six view lines and **All six views pass. 194 checks passed.** — byte-identical to the v0.5 output.
- `node tools/compare-engines.js <v0.5 checkout>`: 930 previous/current image pairs, 0 differing pixels, statistics and anchors identical (default scale).
- `node tools/compare-render.js`: 540 source/built pairs identical. `node tools/audit-publish.js`: passed (6 files, form and license verbatim, strings/properties/directives preserved, one copyright comment per bundle).
- `node tools/test-motion.js`, `node tools/test-link.js`: all pass. `node tools/build.js --check`: fresh.
- Minifier: Terser is pinned in tools/package.json but could not be installed here (registry blocked); `dist/` was built with **Bun 1.3.13, identifier + whitespace minification only** (recorded in tools/build-manifest.json). The audit's string/property/strict-mode equality and the built-bundle verify/render comparisons are what guarantee equivalence, independent of minifier.
- Headless Chromium checks on the built pages: see STATUS.md (boot http + file://, HD ladder, source/dist hashes, pairing end to end, 390 px, QR decode).
- Not performed: Netlify deployment, live feedback submission, pairing over the public brokers (blocked from the container; the same link.js and broker list are field-proven in the POCUS module).


## Checks actually run

The full generated dist/js/sim.js was executed by the same headless checks as the source (the browser-only UI initializer returns in Node). No test output lines were ignored.

Source output:

```text
R1 — required rendered landmarks and physical plane pass
R2 — required rendered landmarks and physical plane pass
R3 — required rendered landmarks and physical plane pass
L1 — required rendered landmarks and physical plane pass
L2 — required rendered landmarks and physical plane pass
L3 — required rendered landmarks and physical plane pass
All six views pass. 194 checks passed.
```

Built output:

```text
R1 — required rendered landmarks and physical plane pass
R2 — required rendered landmarks and physical plane pass
R3 — required rendered landmarks and physical plane pass
L1 — required rendered landmarks and physical plane pass
L2 — required rendered landmarks and physical plane pass
L3 — required rendered landmarks and physical plane pass
All six views pass. 194 checks passed.
```

Exact text equality: PASS.

`tools/compare-render.js`: 540 source/built image pairs, 0 differing pixels; image statistics and label anchors identical. Covers every case and zone, all three transducers, end-expiratory/end-inspiratory samples. This compares actual renderer byte arrays, not perceptual similarity.

`tools/audit-publish.js`: exact hidden feedback form and license; all quoted strings/templates (including storage keys) and object properties preserved, except the approved namespace rename; one copyright comment in JavaScript; no HTML/CSS comments, source maps, reference images, notes or tools in dist. There are no generated calibration tables to pack.

## Browser checks on the generated copy

Loaded source and dist over localhost in the in-app browser. Frozen Explore full-page PNG screenshots were byte-identical. Acquire screens were visually inspected; their independent respiratory clocks were not synchronized, so no full-screen Acquire pixel-equality claim is made. The deterministic image comparison above verifies the renderer across 540 pairs.

Built interactions exercised: Explore case selection and freeze, Acquire Store & assess rejection, Read correct answer and Next clip, Phenotypes mixed basal selection and enlarged L3, hemidiaphragm shortcut and opposite-side comparison, M-mode. Existing guest progress was displayed. No console warnings/errors in the tested flows. Source and generated HTML match after removing their script elements; stylesheet changes only remove comments.

## Limits

The generated copy was actually seen running over HTTP. Direct file:// launch is not browser-verified: the available in-app browser blocks that scheme. The output retains ordinary relative scripts/assets and the original local-file logic; no modules, network asset loads or fetch-based code loading were introduced. This report does not claim file:// was tested.

No Netlify site was deployed or live feedback submitted. Netlify must use the supplied dist publish setting; the exact static form is preserved for its existing form detection. Historical deploys or previously downloaded files are not removed by this package. Public code and numeric behavior remain recoverable; private source commentary and documents are excluded from the new published directory.

## Release discipline

Use tools/release.js locally before each future ZIP. It rebuilds dist, compares source/built output, compares pixels, audits the publishing inventory, verifies freshness and packages the prebuilt result. Do not run a generator at deploy time. Build dependencies are pinned under tools/; no root package.json is shipped.
