#!/usr/bin/env node
/**
 * Whole-body anatomy build: BodyParts3D 4.0 (as processed by JFFTokki/female-atlas, the open
 * Human Atlas fork) → one compressed GLB per anatomical layer + a manifest.
 *
 *   node tools/pipeline/fetch_atlas.mjs                       # sparse-checkout the source data
 *   node tools/pipeline/build_atlas.mjs [src=tools/pipeline/raw/atlas] [out=public/models/male]
 *
 * Source frame (female-atlas stage): metres, +x patient LEFT, +y superior, +z anterior.
 * Output frame ("body RAS"): metres, +X patient RIGHT, +Y anterior, +Z superior:
 *   R = -x, A = z, S = y   (a proper rotation, no mirroring).
 *
 * Layers (outer → inner, the order the app peels them): skin, muscles, arteries, veins, nerves,
 * organs, skeleton. BodyParts3D 4.0 has no whole liver: its Couinaud segments are filed under
 * "Hepatovenous segment II…IX" in the venous system; they are moved to the organs as the liver.
 * Each GLB holds one node per part (node name = part id); the app merges them per layer.
 */
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { buildFemale } from './female.mjs';
import { keepUnderSkin } from './contain.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const SRC = args.src ?? 'tools/pipeline/raw/atlas/public/models';
const SEX = args.sex ?? 'male';
const OUT = args.out ?? `public/models/${SEX}`;

const atlas = JSON.parse(readFileSync(join(SRC, 'atlas.json'), 'utf8'));
const chunks = atlas.chunks.map((c) => readFileSync(join(SRC, c.url.split('/').pop())));

// ------------------------------------------------------------------ classification
const LAYER_OF_SYSTEM = {
  integumentary: 'skin',
  muscular: 'muscles', connective: 'muscles',
  arterial: 'arteries', venous: 'veins', nervous: 'nerves',
  digestive: 'organs', urinary: 'organs', reproductive: 'organs', respiratory: 'organs', cardiac: 'organs',
  endocrine: 'organs', lymphatic: 'organs', sensory: 'organs',
  skeletal: 'skeleton',
};
export const LAYERS = ['skin', 'muscles', 'arteries', 'veins', 'nerves', 'organs', 'skeleton'];

/** visual style key per part (the app maps style → colour and shading) */
function styleOf(p) {
  const n = p.name.toLowerCase();
  if (/^hepatovenous segment/.test(n) || /lobe of liver/.test(n)) return 'liver';
  // the pinna (sensory system in the source) is skin to look at, not an eye-grey organ
  if (/^external ear$/.test(n)) return 'skin';
  if (p.system === 'integumentary') return /hair|eyebrow/.test(n) ? 'hair' : /lip/.test(n) ? 'lip' : 'skin';
  if (p.system === 'skeletal') return /cartilage|disk|disc|meniscus/.test(n) ? 'cartilage' : /tooth/.test(n) ? 'tooth' : 'bone';
  if (p.system === 'muscular') return 'muscle';
  if (p.system === 'connective') return 'tendon';
  if (p.system === 'arterial') return 'artery';
  if (p.system === 'venous') return 'vein';
  if (p.system === 'nervous') return /gyrus|lobe|cortex|cerebell|thalamus|nucleus|commissure|colliculus|ventricle|cord|brain|pons|medulla|hippocamp|fornix|corpus|insula|cuneus|precuneus|operculum|uncus|tract|peduncle/.test(n) && !/nerve/.test(n) ? 'brain' : 'nerve';
  if (/kidney/.test(n)) return 'kidney';
  if (/urinary bladder/.test(n)) return 'bladder';
  if (/ureter|urethra/.test(n)) return 'ureter';
  if (/spleen/.test(n)) return 'spleen';
  if (/gallbladder/.test(n)) return 'gallbladder';
  if (/pancrea/.test(n)) return 'pancreas';
  if (/stomach|esophag|duoden|jejun|ileum|colon|cecum|caecum|rectum|appendix|anal|taenia|ileocecal/.test(n)) return 'gut';
  if (/mesentery|mesocolon|mesoappendix|omentum/.test(n)) return 'mesentery';
  if (/adrenal|thyroid|pituitary|pineal|thymus/.test(n)) return 'gland';
  if (/prostate|seminal|testis|epididym|deferent|penis|glans|corpus/.test(n)) return 'reproductive';
  if (p.system === 'cardiac') return /cavity|ventricle|foramen/.test(n) ? 'cavity' : /cusp|leaflet|valve/.test(n) ? 'valve' : 'heart';
  if (p.system === 'respiratory') return 'airway';
  if (p.system === 'sensory') return /lens|cornea|vitreous|chamber/.test(n) ? 'eye-clear' : /sclera/.test(n) ? 'sclera' : 'eye';
  if (/duct|tree/.test(n)) return 'duct';
  return 'organ';
}

function layerOf(p, style) {
  if (style === 'liver') return 'organs';
  // the brain's ventricles are filed under "cardiac" in this source; keep them with the brain
  if (p.system === 'cardiac' && /third ventricle|fourth ventricle|lateral ventricle|interventricular foramen/i.test(p.name)) return 'nerves';
  return LAYER_OF_SYSTEM[p.system] ?? 'organs';
}

// ------------------------------------------------------------------ geometry
const toRAS = (x, y, z) => [-x, z, y];

function partArrays(p, from = chunks) {
  const buf = from[p.chunk];
  const pos = new Float32Array(buf.buffer, buf.byteOffset + p.positions, p.vertexCount * 3);
  const nrm = new Int16Array(buf.buffer, buf.byteOffset + p.normals, p.vertexCount * 3);
  const idx = new Uint32Array(buf.buffer, buf.byteOffset + p.indices, p.indexCount);
  const P = new Float32Array(p.vertexCount * 3), N = new Float32Array(p.vertexCount * 3);
  for (let i = 0; i < p.vertexCount; i++) {
    const [x, y, z] = toRAS(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    let [nx, ny, nz] = toRAS(nrm[i * 3] / 32767, nrm[i * 3 + 1] / 32767, nrm[i * 3 + 2] / 32767);
    const l = Math.hypot(nx, ny, nz) || 1;
    N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l;
  }
  // the source winds triangles for its own frame; the frame change is a rotation, so winding holds
  return { P, N, I: new Uint32Array(idx) };
}

function bounds(P) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  return [lo, hi];
}

/** principal axis of the vertices (a muscle's rough fibre direction, for the shader's grain) */
function principalAxis(P) {
  const n = P.length / 3, c = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / n;
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) {
    const d = [P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += d[a] * d[b];
  }
  let v = [1, 1, 1];
  for (let it = 0; it < 40; it++) {
    const w = [0, 1, 2].map((a) => C[a][0] * v[0] + C[a][1] * v[1] + C[a][2] * v[2]);
    const l = Math.hypot(...w) || 1;
    v = w.map((x) => x / l);
  }
  return v.map((x) => +x.toFixed(3));
}

const r4 = (v) => v.map((x) => +x.toFixed(4));

// ------------------------------------------------------------------ build
let parts = [];
let geo = new Map();
if (SEX === 'female') {
  const atlasF = JSON.parse(readFileSync(join(SRC, 'atlas-female.json'), 'utf8'));
  const chunksF = atlasF.chunks.map((c) => readFileSync(join(SRC, c.url.split('/').pop())));
  ({ parts, geo } = await buildFemale({ atlasF, chunksF, atlasM: atlas, chunksM: chunks, partArrays, styleOf, layerOf, bounds, principalAxis, r4 }));
}
else for (const p of atlas.parts) {
  const style = styleOf(p);
  const layer = layerOf(p, style);
  const g = partArrays(p);
  const [lo, hi] = bounds(g.P);
  geo.set(p.id, g);
  parts.push({
    key: p.id, name: p.name, fma: p.conceptId, system: p.system, layer, style,
    triangles: p.indexCount / 3,
    bounds: [r4(lo), r4(hi)], centre: r4(lo.map((x, k) => (x + hi[k]) / 2)),
    ...(style === 'muscle' || style === 'tendon' ? { fibre: principalAxis(g.P) } : {}),
  });
}

// arms: parts lying lateral to the trunk between the shoulder and the fingertips (for hiding the
// near arm when a flank is inspected)
const skinPart = parts.find((p) => p.name === 'Skin');
for (const p of parts) {
  const [x, , z] = p.centre;
  const [lo, hi] = p.bounds;
  // beside the hips (z < 1.0) the arm lies further out than the hip's own muscles
  const lateral = z < 1.0 ? Math.abs(x) > 0.2 : Math.abs(x) > 0.165 || (Math.abs(x) > 0.13 && z < 1.25 && hi[2] - lo[2] < 0.5 && Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.12);
  if (p !== skinPart && lateral && z > 0.55 && z < 1.47 && p.layer !== 'organs') p.arm = x > 0 ? 'right' : 'left';
}

// ------------------------------------------------------------------ the skin of the arms
// The source skin is one surface, arms included. The arms lie against the flanks, so a ray at a
// flank window (the alignment, the probe under the pointer) can land on the arm instead of the
// trunk, and hiding the near arm left its skin behind. Each skin vertex goes with the nearest
// muscle; a triangle whose vertices mostly sit over one arm's muscles becomes that arm's skin.
THREE.Mesh.prototype.raycast = acceleratedRaycast;
{
  const muscles = parts.filter((p) => p.layer === 'muscles');
  let nv = 0, nt = 0;
  for (const m of muscles) { nv += geo.get(m.key).P.length / 3; nt += geo.get(m.key).I.length / 3; }
  const MP = new Float32Array(nv * 3), MI = new Uint32Array(nt * 3), triSide = new Int8Array(nt);
  let ov = 0, ot = 0;
  for (const m of muscles) {
    const g = geo.get(m.key), side = m.arm === 'right' ? 1 : m.arm === 'left' ? 2 : 0;
    MP.set(g.P, ov * 3);
    for (let i = 0; i < g.I.length; i++) MI[ot * 3 + i] = g.I[i] + ov;
    triSide.fill(side, ot, ot + g.I.length / 3);
    ov += g.P.length / 3; ot += g.I.length / 3;
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(MP, 3));
  mg.setIndex(new THREE.BufferAttribute(MI, 1));
  // indirect: the BVH leaves the index alone, so a returned face index is the original triangle
  const bvh = new MeshBVH(mg, { indirect: true });
  const sg = geo.get(skinPart.key), nS = sg.P.length / 3, vSide = new Int8Array(nS);
  const target = {}, v = new THREE.Vector3();
  for (let i = 0; i < nS; i++) {
    v.fromArray(sg.P, i * 3);
    // only beside the trunk, from the shoulder down (the head, neck and legs stay with the skin)
    if (Math.abs(v.x) < 0.1 || v.z > 1.5 || v.z < 0.5) continue;
    const hit = bvh.closestPointToPoint(v, target, 0, 0.06);
    if (hit) vSide[i] = triSide[hit.faceIndex];
  }
  const keep = [], arms = { 1: [], 2: [] };
  for (let t = 0; t < sg.I.length; t += 3) {
    const a = vSide[sg.I[t]], b = vSide[sg.I[t + 1]], c = vSide[sg.I[t + 2]];
    const side = a && (a === b || a === c) ? a : b && b === c ? b : 0;
    (side ? arms[side] : keep).push(sg.I[t], sg.I[t + 1], sg.I[t + 2]);
  }
  const subset = (tris) => {
    const map = new Map(), P = [], N = [], I = new Uint32Array(tris.length);
    tris.forEach((vi, k) => {
      if (!map.has(vi)) { map.set(vi, map.size); P.push(sg.P[vi * 3], sg.P[vi * 3 + 1], sg.P[vi * 3 + 2]); N.push(sg.N[vi * 3], sg.N[vi * 3 + 1], sg.N[vi * 3 + 2]); }
      I[k] = map.get(vi);
    });
    return { P: new Float32Array(P), N: new Float32Array(N), I };
  };
  geo.set(skinPart.key, subset(keep));
  skinPart.triangles = keep.length / 3;
  [skinPart.bounds, skinPart.centre] = (() => { const [lo, hi] = bounds(geo.get(skinPart.key).P); return [[r4(lo), r4(hi)], r4(lo.map((x, k) => (x + hi[k]) / 2))]; })();
  for (const [side, name] of [[1, 'right'], [2, 'left']]) {
    const g = subset(arms[side]), [lo, hi] = bounds(g.P), key = `${skinPart.key}-${name[0].toUpperCase()}`;
    geo.set(key, g);
    parts.push({ key, name: `Skin of ${name} upper limb`, fma: skinPart.fma, system: skinPart.system, layer: 'skin', style: 'skin',
      triangles: g.I.length / 3, bounds: [r4(lo), r4(hi)], centre: r4(lo.map((x, k) => (x + hi[k]) / 2)), arm: name });
  }
  console.log('skin split: trunk', keep.length / 3, 'right arm', arms[1].length / 3, 'left arm', arms[2].length / 3, 'triangles');
}

// ------------------------------------------------------------------ everything inside the skin
// superficial veins, nerves and muscle edges of the sources reach into or through the skin;
// push them 3 mm under it (contain.mjs). contain=0 skips it.
const containReport = args.contain === '0' ? null : keepUnderSkin({ parts, geo });
if (containReport && containReport.strays > 100) throw new Error(`${containReport.strays} vertices lie more than 5 cm outside the body: a warp went wrong (see the strays line above)`);
if (containReport) for (const p of parts) { const [lo, hi] = bounds(geo.get(p.key).P); p.bounds = [r4(lo), r4(hi)]; p.centre = r4(lo.map((x, k) => (x + hi[k]) / 2)); }

// ------------------------------------------------------------------ skin anchors (three.js ray casts)
function meshOf(key) {
  const g = geo.get(key);
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(g.P, 3));
  bg.setIndex(new THREE.BufferAttribute(g.I, 1));
  bg.boundsTree = new MeshBVH(bg);
  return new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
}
const skin = meshOf(skinPart.key);
const byName = (n) => parts.find((p) => p.name === n);
function trunkAxis(z) {
  // mean anteroposterior position of the trunk's skin at this height (arms excluded by |x|)
  const P = geo.get(skinPart.key).P;
  let s = 0, n = 0;
  for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 2] - z) < 0.008 && Math.abs(P[i]) < 0.12) { s += P[i + 1]; n++; }
  return new THREE.Vector3(0, s / n, z);
}
function cast(origin, dir) {
  const rc = new THREE.Raycaster(origin, dir.clone().normalize(), 0, 1);
  rc.firstHitOnly = true;
  const hit = rc.intersectObject(skin)[0];
  if (!hit) throw new Error(`no skin hit from ${origin.toArray()} toward ${dir.toArray()}`);
  // the surface normal averaged over 3 cm around the hit (one face's normal is noisy)
  const P = geo.get(skinPart.key).P, I = geo.get(skinPart.key).I;
  const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < I.length; t += 3) {
    a.fromArray(P, I[t] * 3); b.fromArray(P, I[t + 1] * 3); c.fromArray(P, I[t + 2] * 3);
    const cen = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    if (cen.distanceTo(hit.point) > 0.03) continue;
    n.add(b.clone().sub(a).cross(c.clone().sub(a)));         // area-weighted
  }
  n.normalize();
  if (n.dot(dir) < 0) n.negate();                            // outward = along the ray
  return { point: r4(hit.point.toArray()), normal: r4(n.toArray()) };
}
const kR = byName('Right kidney'), kL = byName('Left kidney');
const FEMALE = SEX === 'female';
// her pelvis is in parts (pubis, ilium, ischium); the symphysis is on the pubes
const hipR = byName(FEMALE ? 'Right pubis' : 'Right hip bone'), hipL = byName(FEMALE ? 'Left pubis' : 'Left hip bone');
const phi = (115 * Math.PI) / 180;
// symphysis top: highest point of the hip bones within 2.5 cm of the midline
let symTop = -Infinity;
for (const h of [hipR, hipL]) { const P = geo.get(h.key).P; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < 0.025) symTop = Math.max(symTop, P[i + 2]); }
// landmarks the engine also has (rough engine ↔ mesh alignment; the full fit is phase 3)
const xi = byName('Xiphoid process');
let xiTip = null;
{ const P = geo.get(xi.key).P; for (let i = 0; i < P.length; i += 3) if (!xiTip || P[i + 2] < xiTip[2]) xiTip = [P[i], P[i + 1], P[i + 2]]; }
let symFront = null;
for (const h of [hipR, hipL]) { const P = geo.get(h.key).P; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < 0.025 && Math.abs(P[i + 2] - symTop) < 0.01 && (!symFront || P[i + 1] > symFront[1])) symFront = [P[i], P[i + 1], P[i + 2]]; }
// external urethral meatus (where the Foley catheter enters)
const centroid = (P) => { const c = [0, 0, 0], n = P.length / 3; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) c[k] += P[i + k] / n; return c; };
let meatus, meatusDir;
if (!FEMALE) {
  // the tip of the glans along the penis's axis (root of the corpora → glans), 2 mm proud of it
  const glansP = geo.get(byName('Glans penis').key).P, rootC = centroid(geo.get(byName('Corpus cavernosum of penis').key).P), glansC = centroid(glansP);
  meatusDir = new THREE.Vector3(...glansC).sub(new THREE.Vector3(...rootC)).normalize();
  let tip = null, best = -Infinity;
  for (let i = 0; i < glansP.length; i += 3) { const d = glansP[i] * meatusDir.x + glansP[i + 1] * meatusDir.y + glansP[i + 2] * meatusDir.z; if (d > best) { best = d; tip = [glansP[i], glansP[i + 1], glansP[i + 2]]; } }
  meatus = new THREE.Vector3(...tip).addScaledVector(meatusDir, 0.002);
} else {
  // the female urethra (~4 cm, not in HRA) runs from the bladder neck down and forward to the
  // vestibule: from the neck along that line to the skin
  const neck = new THREE.Vector3(...centroid(geo.get(byName('Urinary bladder neck smooth muscle').key).P));
  meatusDir = new THREE.Vector3(0, 0.45, -0.89).normalize();
  const rc = new THREE.Raycaster(neck, meatusDir, 0, 0.3);
  rc.firstHitOnly = true;
  const h = rc.intersectObject(skin)[0];
  if (!h) throw new Error('female meatus: no skin below the bladder neck');
  meatus = h.point.clone().addScaledVector(meatusDir, 0.002);
}
const landmarks = {
  kidneyRight: kR.centre, kidneyLeft: kL.centre, bladder: byName('Urinary bladder').centre,
  xiphoidTip: r4(xiTip), symphysisTop: r4([0, symFront[1] - 0.012, symTop]),
  meatus: r4(meatus.toArray()), meatusDir: r4(meatusDir.toArray()),
};
const anchors = {
  // engine window ruq: mid-axillary line (phi0 -90°) at the right kidney's height
  'right-flank': cast(trunkAxis(kR.centre[2]), new THREE.Vector3(1, 0, 0)),
  // engine window luq: posterior axillary line (phi0 115°) at the left kidney's height;
  // in RAS "phi toward the patient's left from the anterior midline" is (-sin phi, cos phi)
  'left-flank': cast(trunkAxis(kL.centre[2]), new THREE.Vector3(-Math.sin(phi), Math.cos(phi), 0)),
  // engine window pelvis: anterior midline, 30 mm above the symphysis
  suprapubic: cast(trunkAxis(symTop + 0.03), new THREE.Vector3(0, 1, 0)),
};

// ------------------------------------------------------------------ regions
const ids = (names) => parts.filter((p) => names.some((n) => (n instanceof RegExp ? n.test(p.name) : p.name === n))).map((p) => p.key);
const liver = parts.filter((p) => p.style === 'liver').map((p) => p.key);
const regions = FEMALE ? {
  'right-flank': {
    targets: [...ids([/^Right (kidney|renal|minor calyx|major calyx|hilum of kidney)/, 'Right ureter', 'Right adrenal gland', 'Gallbladder']), ...liver],
    isolate: [...ids([/^Right (kidney|renal|minor calyx|major calyx|hilum of kidney)/, 'Right ureter', 'Right adrenal gland', 'Gallbladder', 'Right psoas major', 'Diaphragm', 'Inferior vena cava', 'Descending aorta',
      /^Right (eighth|ninth|tenth|eleventh|twelfth) rib$/, /^Thoracic vertebra (11|12)$/, /^Lumbar vertebra [123]$/, 'Right quadratus lumborum']), ...liver],
  },
  'left-flank': {
    targets: ids([/^Left (kidney|renal|minor calyx|major calyx|hilum of kidney)/, 'Left ureter', 'Left adrenal gland', 'Spleen']),
    isolate: ids([/^Left (kidney|renal|minor calyx|major calyx|hilum of kidney)/, 'Left ureter', 'Left adrenal gland', 'Spleen', 'Left psoas major', 'Diaphragm', 'Descending aorta', 'Stomach', /pancrea/i,
      /^Left (eighth|ninth|tenth|eleventh|twelfth) rib$/, /^Thoracic vertebra (11|12)$/, /^Lumbar vertebra [123]$/, 'Left quadratus lumborum']),
  },
  suprapubic: {
    targets: ids([/^Urinary bladder/, /urinary bladder/i, 'Uterus', /uter(us|ine)|cervi|ovar/i, 'Vagina', 'Rectum']),
    isolate: ids([/^Urinary bladder/, /urinary bladder/i, 'Uterus', /uter(us|ine)|cervi|ovar/i, 'Vagina', 'Rectum', 'Sacrum', /^(Right|Left) (pubis|ilium|ischium)$/, 'Left ureter', 'Right ureter']),
  },
} : {
  'right-flank': {
    targets: [...ids(['Right kidney', 'Right ureter', 'Right adrenal gland', 'Gallbladder']), ...liver],
    isolate: [...ids(['Right kidney', 'Right ureter', 'Right adrenal gland', 'Gallbladder', 'Right psoas major', 'Diaphragm', 'Inferior vena cava', 'Abdominal aorta',
      /^Right (eighth|ninth|tenth|eleventh|twelfth) rib$/, /^(Eleventh|Twelfth) thoracic vertebra$/, /^(First|Second|Third) lumbar vertebra$/, 'Right quadratus lumborum']), ...liver],
  },
  'left-flank': {
    targets: ids(['Left kidney', 'Left ureter', 'Left adrenal gland', 'Spleen']),
    isolate: ids(['Left kidney', 'Left ureter', 'Left adrenal gland', 'Spleen', 'Left psoas major', 'Diaphragm', 'Abdominal aorta', 'Stomach', 'Pancreas',
      /^Left (eighth|ninth|tenth|eleventh|twelfth) rib$/, /^(Eleventh|Twelfth) thoracic vertebra$/, /^(First|Second|Third) lumbar vertebra$/, 'Left quadratus lumborum']),
  },
  suprapubic: {
    targets: ids(['Urinary bladder', 'Prostate', 'Left seminal vesicle', 'Right seminal vesicle', 'Rectum', 'Urethra']),
    isolate: ids(['Urinary bladder', 'Prostate', 'Left seminal vesicle', 'Right seminal vesicle', 'Rectum', 'Urethra', 'Sacrum', 'Right hip bone', 'Left hip bone',
      'Left ureter', 'Right ureter', /deferent duct/]),
  },
};
// organ groups that move together in the alignment (organs.ts): the kidney's own internal parts
// (HRA models them), the bladder's pieces
const groups = {
  kidneyRight: FEMALE ? ids([/^Right (kidney|renal (pyramid|papilla|column|pelvis)|minor calyx|major calyx|hilum of kidney)$/]) : ids(['Right kidney']),
  kidneyLeft: FEMALE ? ids([/^Left (kidney|renal (pyramid|papilla|column|pelvis)|minor calyx|major calyx|hilum of kidney)$/]) : ids(['Left kidney']),
  bladder: FEMALE ? ids([/^Urinary bladder/, /urinary bladder/i, /ureteral orifice/i]) : ids(['Urinary bladder']),
};

// ------------------------------------------------------------------ write GLBs
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
mkdirSync(OUT, { recursive: true });
const files = {};
for (const layer of LAYERS) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(layer);
  for (const p of parts.filter((x) => x.layer === layer)) {
    const g = geo.get(p.key);
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(g.P).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(g.N).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(g.I).setBuffer(buffer));
    const mesh = doc.createMesh(p.key).addPrimitive(prim);
    scene.addChild(doc.createNode(p.key).setMesh(mesh));
  }
  await doc.transform(weld(), dedup(), prune(), reorder({ encoder: MeshoptEncoder, target: 'size' }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const file = `${layer}.glb`;
  await io.write(join(OUT, file), doc);
  files[layer] = { file, bytes: statSync(join(OUT, file)).size, parts: parts.filter((x) => x.layer === layer).length, triangles: parts.filter((x) => x.layer === layer).reduce((s, x) => s + x.triangles, 0) };
  console.log(`${layer.padEnd(9)} ${String(files[layer].parts).padStart(5)} parts ${String(files[layer].triangles).padStart(8)} tris → ${(files[layer].bytes / 1e6).toFixed(2)} MB`);
}

const manifest = {
  sex: SEX,
  source: FEMALE
    ? 'HRA united-female v1.5 (HuBMAP, CC BY 4.0) + BodyParts3D 4.0 (© DBCLS, CC BY 4.0) parts warped into her body, both as processed by JFFTokki/female-atlas (MIT)'
    : 'BodyParts3D 4.0 (© DBCLS, CC BY 4.0), as processed by JFFTokki/female-atlas (MIT)',
  frame: 'body RAS, metres: +X patient right, +Y anterior, +Z superior',
  layers: LAYERS,
  files,
  parts,
  anchors,
  landmarks,
  regions,
  groups,
  ...(containReport ? { contain: { marginMm: 3, outsideBefore: containReport.before.outside, outsideAfter: containReport.after.outside, worstAfterMm: containReport.after.worstMm } } : {}),
  generated: new Date().toISOString().slice(0, 10),
};
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest));
console.log('anchors', JSON.stringify(anchors));
console.log('arm parts', parts.filter((p) => p.arm).length, 'liver parts', liver.length);
