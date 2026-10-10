/**
 * Hair and lips for the female body, so both bodies carry the same: head hair (long, spread on
 * the mattress), eyebrows, pubic hair and the lips' vermilion.
 *
 * The male source (BodyParts3D) has these as parts (FJ2813 Hair of head, FJ2812 Eyebrow,
 * FJ2815 Pubic hair); the female source (HRA united-female) has none. They are grown here from
 * the female skin itself: the skin's triangles inside each zone, pushed out along the skin's
 * normal to a shell (a few mm for the brows and pubic hair, about a centimetre on the scalp),
 * thinning to nothing at the zone's edge so the hairline blends into the skin, with a little
 * low-frequency noise so the surface is not a plain offset. Body RAS metres (+x patient right,
 * +y anterior, +z superior).
 *
 *   node tools/pipeline/female_hair.mjs        (rewrites public/models/female/skin.glb and
 *                                              manifest.json; run once, idempotent)
 *
 * The new parts take the male parts' names and FMA ids, style 'hair', layer 'skin': everything
 * that treats the male hair (colour, the gown hiding pubic hair, the containment pass's
 * exemption, the part picker) treats these the same.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const DIR = join(import.meta.dirname, '../../public/models/female');
const SKIN_KEY = 'VH_F_skin';
const NEW = [
  { key: 'VH_F_hair_head', name: 'Hair of head', fma: 'FMA54241' },
  { key: 'VH_F_eyebrows', name: 'Eyebrow', fma: 'FMA54237' },
  { key: 'VH_F_hair_pubic', name: 'Pubic hair', fma: 'FMA54319' },
  { key: 'VH_F_lips', name: 'Lip', fma: 'FMA59816', style: 'lip' },
];

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(join(DIR, 'skin.glb'));
const root = doc.getRoot();
// a re-run replaces its own parts: their meshes, primitives and accessors (left behind, the data
// would pile up in the file)
for (const n of root.listNodes()) if (NEW.some((x) => x.key === n.getName())) {
  const m = n.getMesh();
  for (const p of m?.listPrimitives() ?? []) { for (const a of [...p.listAttributes(), p.getIndices()]) a?.dispose(); p.dispose(); }
  m?.dispose();
  n.dispose();
}

// ---------------------------------------------------------------- the skin, in body RAS
const skinNode = root.listNodes().find((n) => n.getName() === SKIN_KEY);
if (!skinNode) throw new Error('female skin node not found');
const prim = skinNode.getMesh().listPrimitives()[0];
const M = skinNode.getWorldMatrix();
const posA = prim.getAttribute('POSITION'), idxA = prim.getIndices();
const nv = posA.getCount();
const P = new Float64Array(nv * 3);
const e = [0, 0, 0];
for (let i = 0; i < nv; i++) {
  posA.getElement(i, e);
  const [x, y, z] = e;
  P[i * 3] = M[0] * x + M[4] * y + M[8] * z + M[12];
  P[i * 3 + 1] = M[1] * x + M[5] * y + M[9] * z + M[13];
  P[i * 3 + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
}
const I = idxA.getArray();
// area-weighted vertex normals from the faces (the source's own normals are quantized)
const N = new Float64Array(nv * 3);
for (let f = 0; f < I.length; f += 3) {
  const a = I[f] * 3, b = I[f + 1] * 3, c = I[f + 2] * 3;
  const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
  const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; }
}
// outward: the skin's normals should point away from the body's axis on the trunk
let out = 0;
for (let i = 0; i < nv; i++) {
  const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
  N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
  const z = P[i * 3 + 2];
  if (z > 1.0 && z < 1.3) out += Math.sign(P[i * 3] * N[i * 3] + (P[i * 3 + 1] + 0.05) * N[i * 3 + 1]);
}
if (out < 0) for (let i = 0; i < N.length; i++) N[i] = -N[i];
console.log(`skin: ${nv} vertices, ${I.length / 3} triangles, normals ${out < 0 ? 'flipped to point out' : 'point out'}`);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, y, z) => Math.sin(x * 157 + 1.3) * Math.sin(y * 131 + 0.4) * Math.sin(z * 173 + 2.1);

// ---------------------------------------------------------------- the zones
// head: its top and axis from the skin above the chin
let zTop = -1, hx = 0, hy = 0, hn = 0;
for (let i = 0; i < nv; i++) zTop = Math.max(zTop, P[i * 3 + 2]);
for (let i = 0; i < nv; i++) if (P[i * 3 + 2] > zTop - 0.12) { hx += P[i * 3]; hy += P[i * 3 + 1]; hn++; }
hx /= hn; hy /= hn;
console.log(`head top z ${zTop.toFixed(4)}, axis x ${hx.toFixed(4)} y ${hy.toFixed(4)}`);

/**
 * Each zone: a coarse box (which skin triangles to refine) and the shell's signed thickness at a
 * point (m): positive inside the zone, negative outside. The female skin is coarse (about 1 cm triangles), so the zone's
 * triangles are subdivided first (`n` segments per edge) and the zone is evaluated per new vertex.
 */
const zones = {
  // scalp: the hairline runs ~6 cm under the vertex over the forehead, ~12.5 cm at the temples
  // and ~20 cm at the nape (s: 0 front … 1 back)
  VH_F_hair_head: {
    n: 2,
    box: (x, y, z) => z > zTop - 0.24,
    t: (X, Y, z) => {
      const x = X - hx, y = Y - hy;
      const r = Math.hypot(x, y) || 1, s = (1 - y / r) / 2;
      const zh = zTop - (0.058 + 0.145 * Math.pow(s, 1.25));
      let f = z - zh;
      // the ears stay out: the pinna stands off the side of the head at ear height
      // (measured on this skin: |x| over 0.085 at z 1.51–1.57, y −0.077; local y = Y + 0.050):
      // an ellipsoid round each ear, its signed depth in metres
      const ex = (Math.abs(x) - 0.09) / 0.032, ey = (y + 0.027) / 0.03, ez = (z - 1.543) / 0.046;
      const ear = (1 - Math.hypot(ex, ey, ez)) * 0.03;
      if (ear > 0) f = Math.min(f, -ear);
      // thinner toward the nape, where the skin turns sharply into the neck (a thick shell
      // folded over itself there)
      const thick = 0.0055 + 0.004 * s * smooth(zTop - 0.17, zTop - 0.09, z) + 0.004 * smooth(zTop - 0.05, zTop, z);
      return f > 0 ? thick * smooth(0, 0.04, f) * (1 + 0.15 * noise(x, y, z)) : Math.max(-0.0015, f * 0.12);
    },
  },
  // brows: an arch over each eye (eye centres from the female sclerae: x 0.041 and -0.031, z 1.560)
  VH_F_eyebrows: {
    n: 8,
    box: (x, y, z) => y > 0.0 && z > 1.57 && z < 1.61 && Math.abs(x - 0.005) < 0.075,
    t: (x, y, z, ny) => {
      let best = -0.0015;
      if (ny < 0.15) return best;
      for (const [cx, side] of [[0.041, 1], [-0.031, -1]]) {
        const u = (x - cx) * side; // + toward the temple
        const arch = 1.5865 + 0.004 * Math.cos(((u - 0.004) / 0.026) * Math.PI / 2) - (u > 0.012 ? (u - 0.012) * 0.25 : 0);
        const half = 0.0034 * (1 - 0.5 * smooth(0.005, 0.026, u)) + 0.0012 * (1 - smooth(-0.022, -0.012, u));
        // signed distance into the brow (m): across it and along it
        const din = Math.min(half - Math.abs(z - arch), u + 0.022, 0.026 - u);
        const t = din > 0 ? 0.0009 * smooth(0, 0.002, din) + 0.0002 : Math.max(-0.0015, din * 0.3);
        best = Math.max(best, t);
      }
      return best;
    },
  },
  // pubic hair: an inverted triangle over the mons (the body's midline there is x ≈ 0.006), from
  // the top of the cleft up about 6 cm, its outline a little irregular
  VH_F_hair_pubic: {
    n: 5,
    box: (x, y, z) => z > 0.76 && z < 0.85 && Math.abs(x - 0.006) < 0.08 && y > -0.03,
    t: (x, y, z, ny) => {
      const cx = 0.006;
      if (ny < 0.15) return -0.0015;
      // the cleft begins at z 0.78 (this skin's front profile); the mons rises above it
      const lo = 0.774, hi = 0.836;
      const half = (0.008 + 0.046 * smooth(lo, hi - 0.008, z)) * (1 + 0.12 * noise(x * 2, y * 2, z * 2));
      const din = Math.min(half - Math.abs(x - cx), (hi - z) * 1.2, z - lo);
      return din > 0 ? (0.0025 * smooth(0, 0.012, din) + 0.0003) * (1 + 0.25 * noise(x, y, z)) : Math.max(-0.0015, din * 0.12);
    },
  },
  // lips: the vermilion of both lips (the male source has a 'Lip' part, the female none). From
  // this skin's front profile at the midline (x ≈ 0.005): the nose tip at z 1.524, the upper
  // lip's bulge at 1.500, the lower lip's at 1.484, the mouth line between them at ~1.4895.
  // Upper lip ~8.5 mm high with a cupid's bow, lower ~9.5 mm, 5 cm wide, corners turned up a
  // little; a shallow groove along the mouth line.
  VH_F_lips: {
    n: 8,
    box: (x, y, z) => y > 0.02 && z > 1.47 && z < 1.51 && Math.abs(x - 0.005) < 0.045,
    t: (x, y, z, ny) => {
      if (ny < 0.2) return -0.0015;
      const u = x - 0.005;
      const zm = 1.4895 + 0.0025 * (u / 0.025) ** 2;
      const hu = 0.0085 * Math.sqrt(Math.max(0, 1 - (u / 0.025) ** 2)) * (1 - 0.22 * Math.exp(-((u / 0.004) ** 2)));
      const hl = 0.0095 * Math.sqrt(Math.max(0, 1 - (u / 0.023) ** 2));
      const dz = z - zm;
      const din = dz >= 0 ? hu - dz : hl + dz;
      if (din <= 0) return Math.max(-0.0015, din * 0.3);
      return (0.0004 + 0.0013 * smooth(0, 0.003, din)) * (1 - 0.65 * Math.exp(-((dz / 0.0008) ** 2)));
    },
  },
};

/**
 * Long hair (Yoseph, 10 Oct: "longer hair"): she lies supine, so hair longer than the scalp
 * shell falls off the back and sides of her head and spreads on the mattress round it. Built
 * as a height field seen from above (+y, anterior, is up for a supine patient): a 4 mm grid
 * round the head, each point cast down onto her skin. Where the ray finds scalp hair (the
 * shell covers it) or other skin (face, neck, shoulders: no hair on top of them) nothing is
 * made; elsewhere, inside an irregular outline round the head, the hair lies on the pillow
 * (src/engine/pillow.ts: its top is computed here with the same numbers), a few mm thick with
 * radial streaks, and rises over the last 3 cm to the head's outline. (The first version lay
 * on the sheet, 6–7 cm under the floating head: a hanging curtain. The pillow fixed both.)
 */
function hairSpread(zone) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  const bvh = new MeshBVH(g);
  let minY = Infinity;
  for (let i = 1; i < P.length; i += 3) minY = Math.min(minY, P[i]);
  // the pillow's top (src/engine/pillow.ts, same numbers): 2.5 cm above the lowest point of
  // the back of the head, rounding down to the sheet (body's lowest point + 12 mm sink + 4.5 mm
  // sheet) over its last 7 cm; 0.31 m half-width, from 0.27 m below the crown to 0.07 m past it
  let headMin = Infinity;
  for (let i = 0; i < P.length; i += 3) if (P[i + 2] > zTop - 0.2 && Math.abs(P[i]) < 0.12) headMin = Math.min(headMin, P[i + 1]);
  const sheet = minY + 0.012 + 0.0045, H = headMin + 0.025;
  const pillowAt = (x, z) => {
    const edge = Math.min(0.31 - Math.abs(x), z - (zTop - 0.27), zTop + 0.07 - z);
    return sheet + (H - sheet) * (0.08 + 0.92 * Math.sqrt(smooth(0, 0.07, edge)));
  };
  const bedY = H;
  const step = 0.003, x0 = hx - 0.22, x1 = hx + 0.22, z0 = zTop - 0.3, z1 = zTop + 0.07;
  const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1;
  // per cell: 0 empty, 1 scalp hair (y = top of the shell there), 2 other skin
  const kind = new Uint8Array(nx * nz), topY = new Float32Array(nx * nz);
  const ray = new THREE.Ray(), up = new THREE.Vector3(0, -1, 0);
  const zc = zTop - 0.075;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = x0 + i * step, z = z0 + k * step;
    ray.set(new THREE.Vector3(x, 0.4, z), up);
    const h = bvh.raycastFirst(ray, THREE.DoubleSide);
    if (!h) continue;
    const n = h.face.normal.clone();
    if (n.y < 0) n.negate();
    const t = zone.t(h.point.x, h.point.y, h.point.z, n.y);
    kind[i * nz + k] = t > 0 ? 1 : 2;
    topY[i * nz + k] = h.point.y + Math.max(0, t);
  }
  const pos = [], idx = new Int32Array(nx * nz).fill(-1);
  const R = 15;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = x0 + i * step, z = z0 + k * step;
    if (kind[i * nz + k] === 2) continue;
    // over the scalp the field runs just under the shell, so it joins the curtain without a step
    if (kind[i * nz + k] === 1) { idx[i * nz + k] = pos.length / 3; pos.push(x, topY[i * nz + k] - 0.0025, z); continue; }
    // the outline: an irregular oval round the crown, longer toward the shoulders
    const ang = Math.atan2(x - hx, z - zc);
    const rz = z > zc ? 0.15 : 0.23, rx = 0.2;
    const e = Math.hypot((x - hx) / rx, (z - zc) / rz) * (1 + 0.07 * Math.sin(ang * 5 + 1.3) + 0.04 * Math.sin(ang * 13));
    if (e > 1) continue;
    // the nearest scalp-hair cell (curtain) and the nearest skin cell (keep off the face/neck)
    let dHair = Infinity, yHair = H, dSkin = Infinity;
    const base = pillowAt(x, z) + 0.0004;
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      const ii = i + a, kk = k + b;
      if (ii < 0 || kk < 0 || ii >= nx || kk >= nz) continue;
      const c = kind[ii * nz + kk];
      if (!c) continue;
      const d = Math.hypot(a, b) * step;
      if (c === 1 && d < dHair) { dHair = d; yHair = topY[ii * nz + kk]; }
      if (c === 2 && d < dSkin) dSkin = d;
    }
    // lying on the mattress: thicker near the head, thinning to the outline, in radial streaks
    const streak = 1 + 0.18 * Math.sin(ang * 31 + 2.5 * Math.sin(ang * 6) + 4 * noise(x, 0, z)) * smooth(0.3, 0.8, e);
    // thinning to the outline, whose last few mm dip into the pillow (a smooth edge)
    let y = base + (0.001 + 0.007 * (1 - smooth(0.35, 1, e))) * streak - 0.003 * smooth(0.88, 1, e);
    // round the head: up to the scalp's outline, falling over ~3 cm onto the pillow
    // (not where the face, ear or neck is as near as the scalp: there it stays on the pillow)
    if (dHair < 0.035) {
      const rise = (1 - smooth(0.003, 0.035, dHair)) * smooth(0, 0.015, dSkin - dHair);
      y = Math.max(y, THREE.MathUtils.lerp(y, yHair - 0.003, rise));
    }
    idx[i * nz + k] = pos.length / 3;
    pos.push(x, y, z);
  }
  const tri = [];
  for (let i = 0; i < nx - 1; i++) for (let k = 0; k < nz - 1; k++) {
    const a = idx[i * nz + k], b = idx[(i + 1) * nz + k], c = idx[i * nz + k + 1], d = idx[(i + 1) * nz + k + 1];
    if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    // facing up (+y)
    tri.push(a, c, b, b, c, d);
  }
  return { pos, tri, bedY };
}

// ---------------------------------------------------------------- shells
const parts = [];
for (const spec of NEW) {
  const zone = zones[spec.key], n = zone.n;
  const vmap = new Map(), pos = [], tk = [], tri = [];
  // a refined vertex: barycentric point of a skin triangle, deduplicated by position
  const vert = (a, b, c, i, j) => {
    const u = i / n, v = j / n, w0 = 1 - u - v;
    const q = [0, 1, 2].map((d) => w0 * P[a * 3 + d] + u * P[b * 3 + d] + v * P[c * 3 + d]);
    const key = q.map((x) => Math.round(x * 2e5)).join(',');
    let k = vmap.get(key);
    if (k != null) return k;
    const nn = [0, 1, 2].map((d) => w0 * N[a * 3 + d] + u * N[b * 3 + d] + v * N[c * 3 + d]);
    const l = Math.hypot(nn[0], nn[1], nn[2]) || 1;
    nn[0] /= l; nn[1] /= l; nn[2] /= l;
    // signed: outside the zone the shell dips under the skin, so its edge is where it crosses
    // the skin, a smooth line between the refined vertices
    const t = zone.t(q[0], q[1], q[2], nn[1]);
    k = pos.length / 3;
    pos.push(q[0] + nn[0] * t, q[1] + nn[1] * t, q[2] + nn[2] * t);
    tk.push(t);
    vmap.set(key, k);
    return k;
  };
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f], b = I[f + 1], c = I[f + 2];
    if (![a, b, c].some((i) => zone.box(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]))) continue;
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      const sub = [[vert(a, b, c, i, j), vert(a, b, c, i + 1, j), vert(a, b, c, i, j + 1)]];
      if (i + j < n - 1) sub.push([vert(a, b, c, i + 1, j), vert(a, b, c, i + 1, j + 1), vert(a, b, c, i, j + 1)]);
      for (const s3 of sub) if (s3.some((k) => tk[k] > 0)) tri.push(...s3);
    }
  }
  // keep only the vertices the kept triangles use
  const used = new Map(), P2 = [];
  const tri2 = tri.map((k) => { let m = used.get(k); if (m == null) { m = P2.length / 3; used.set(k, m); P2.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); } return m; });
  if (!tri2.length) throw new Error(`${spec.key}: empty zone`);
  if (spec.key === 'VH_F_hair_head') {
    const sp = hairSpread(zone), off = P2.length / 3;
    P2.push(...sp.pos);
    for (const k of sp.tri) tri2.push(k + off);
    console.log(`long hair: ${sp.pos.length / 3} vertices on the pillow (top y ${sp.bedY.toFixed(4)})`);
  }
  const nrm = new Float32Array(P2.length);
  for (let f = 0; f < tri2.length; f += 3) {
    const a = tri2[f] * 3, b = tri2[f + 1] * 3, c = tri2[f + 2] * 3;
    const ux = P2[b] - P2[a], uy = P2[b + 1] - P2[a + 1], uz = P2[b + 2] - P2[a + 2];
    const vx = P2[c] - P2[a], vy = P2[c + 1] - P2[a + 1], vz = P2[c + 2] - P2[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) { nrm[k] += nx; nrm[k + 1] += ny; nrm[k + 2] += nz; }
  }
  for (let k = 0; k < nrm.length; k += 3) { const l = Math.hypot(nrm[k], nrm[k + 1], nrm[k + 2]) || 1; nrm[k] /= l; nrm[k + 1] /= l; nrm[k + 2] /= l; }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < P2.length; k += 3) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], P2[k + d]); hi[d] = Math.max(hi[d], P2[k + d]); }
  // quantized as the rest of the file (KHR_mesh_quantization): int16 positions under a node
  // transform, int8 normals
  const c = lo.map((v, d) => (v + hi[d]) / 2), sc = Math.max(...lo.map((v, d) => (hi[d] - v) / 2)) || 1;
  const q = new Int16Array(P2.length);
  for (let k = 0; k < P2.length; k++) q[k] = Math.round(((P2[k] - c[k % 3]) / sc) * 32767);
  const qn = new Int8Array(nrm.length);
  for (let k = 0; k < nrm.length; k++) qn[k] = Math.round(nrm[k] * 127);
  const buf = root.listBuffers()[0];
  const pa = doc.createAccessor().setType('VEC3').setArray(q).setNormalized(true).setBuffer(buf);
  const na = doc.createAccessor().setType('VEC3').setArray(qn).setNormalized(true).setBuffer(buf);
  const ia = doc.createAccessor().setType('SCALAR').setArray(P2.length / 3 < 65536 ? new Uint16Array(tri2) : new Uint32Array(tri2)).setBuffer(buf);
  const p = doc.createPrimitive().setAttribute('POSITION', pa).setAttribute('NORMAL', na).setIndices(ia);
  const mesh = doc.createMesh(spec.key).addPrimitive(p);
  const node = doc.createNode(spec.key).setMesh(mesh).setTranslation(c).setScale([sc, sc, sc]);
  root.listScenes()[0].addChild(node);
  const r4 = (v) => +v.toFixed(4);
  parts.push({ ...spec, triangles: tri2.length / 3, bounds: [lo.map(r4), hi.map(r4)], centre: lo.map((v, d) => r4((v + hi[d]) / 2)) });
  console.log(`${spec.name}: ${P2.length / 3} vertices, ${tri2.length / 3} triangles, z ${lo[2].toFixed(3)}…${hi[2].toFixed(3)}`);
}
await io.write(join(DIR, 'skin.glb'), doc);

// ---------------------------------------------------------------- the manifest
const mf = JSON.parse(await readFile(join(DIR, 'manifest.json'), 'utf8'));
mf.parts = mf.parts.filter((p) => !NEW.some((x) => x.key === p.key));
for (const p of parts) mf.parts.push({ key: p.key, name: p.name, fma: p.fma, system: 'integumentary', layer: 'skin', style: p.style ?? 'hair', triangles: p.triangles, bounds: p.bounds, centre: p.centre });
const { size } = await import('node:fs').then((fs) => fs.promises.stat(join(DIR, 'skin.glb')));
const skinParts = mf.parts.filter((p) => p.layer === 'skin');
mf.files.skin = { ...mf.files.skin, bytes: size, parts: skinParts.length, triangles: skinParts.reduce((a, p) => a + p.triangles, 0) };
await writeFile(join(DIR, 'manifest.json'), JSON.stringify(mf));
console.log(`manifest: ${mf.parts.length} parts; skin.glb ${size} bytes`);
