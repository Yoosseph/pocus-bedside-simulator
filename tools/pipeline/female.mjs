/**
 * The female body: HRA united-female v1.5 (her skin, organs, bones that HRA has) completed with
 * BodyParts3D 4.0 anatomy HRA lacks (muscles, ribs, sternum, shoulder girdle and arm bones,
 * intervertebral disks, the limb and trunk-wall vessels and nerves, stomach, oesophagus, adrenals),
 * warped into her body.
 *
 * Steps (all in body RAS: metres, +x patient right, +y anterior, +z superior):
 *  1. her arms are lowered from the HRA pose (abducted ~25°) to lie at her sides, like the male's:
 *     a smooth rotation about each shoulder, blended over the shoulder so the skin stays whole;
 *  2. correspondences between the male and her body: the spine (C3 → sacrum, resampled by arc
 *     length, so her six lumbar vertebrae and his five still pair up), pelvis, knee and ankle
 *     bone points, and rings of skin points around the trunk, legs, arms and head (each ring
 *     cast from the section's centre at fixed angles, at the same fraction of the segment in
 *     both bodies; her breasts are left out, so his chest muscles stay on her chest wall);
 *  3. a 3D thin-plate spline (kernel r, lightly regularised) from his body to hers, through those
 *     points; every donor part is mapped through it (normals as mapped tangents).
 * The donor parts are a fill, not her own anatomy: their fit is as good as the spline between
 * the correspondences (the report prints the residuals at the points).
 */
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { fitHands } from './hands.mjs';

THREE.Mesh.prototype.raycast = acceleratedRaycast;

// ------------------------------------------------------------------ which parts come from where
/** HRA parts dropped: surface patches that coincide with a whole part (they would z-fight), the
 * inner bone tissue, the pregnancy set, and the 16 HRA muscles (the donor has all of them) */
function keepHRA(p) {
  const n = p.name;
  if (p.system === 'pregnancy' || p.system === 'muscular') return false;
  if (/impression of liver|surface of liver|porta hepatis|bare area of liver|segment1?$|quadrate lobe|caudate lobe/.test(n) && p.system === 'digestive') return false;
  if (/^outer cortex of kidney$/.test(n)) return false;
  if (/^trabecular bone tissue$/.test(n)) return false;
  if (/condyle of|perichondular|enthesis|epicondylar|Intercondylar fossa|Patellar surface of|distal-most point|Articular cartilage of distal epiphysis/.test(n)) return false;
  return true;
}

/** donor (BodyParts3D, male) parts that complete her: what HRA has no equivalent of */
const HRA_VESSELS = /aorta|vena cava|renal (artery|vein)|segmental branch of (right|left) renal|division of (right|left) renal|trunk of (right|left) renal|common iliac|internal iliac vein|mesenteric|celiac|coeliac|splenic|hepatic|portal|gastric|gastro|pancreat|colic|ileocolic|sigmoid|rectal|pulmonary|coronary|cardiac|of heart|carotid|subclavian|brachiocephalic|testicular|pampiniform|penis|penile|scrotal|prostat|vesical|deferent|cremaster|suprarenal|ureteric|cystic|jejunal|ileal|ophthalmic|retinal|ciliary|oesophageal|esophageal|bronchial|azygos|thoracic duct/i;
function keepDonor(p, styleOf) {
  const n = p.name, s = p.system;
  // (the heart's own muscles are hers, from HRA)
  if (s === 'muscular' || s === 'connective') return !/papillary muscle|ventric|atri(um|al)|myocard|trabecul|chordae|septomarginal/i.test(n);
  if (s === 'skeletal') {
    if (/vertebra$|^Atlas$|^Axis$|^Sacrum$|^Coccyx$|femur|patella|tibia|fibula|hip bone/i.test(n)) return false;   // she has these
    if (/thyroid cartilage|cricoid|arytenoid|epiglott|corniculate|tracheal|bronch/i.test(n)) return false;          // her airway
    return true;
  }
  if (s === 'arterial' || s === 'venous') return !HRA_VESSELS.test(n);
  if (s === 'nervous') return styleOf(p) !== 'brain';
  if (s === 'digestive') return /^(Stomach|Esophagus|Tongue)$|tooth|teeth|pharyn|parotid|submandibular gland|sublingual gland/i.test(n);
  if (s === 'endocrine') return /adrenal|thyroid gland|parathyroid/i.test(n);
  return false;
}

/** HRA names → the names the rest of the pipeline and the app use (side from the id) */
function renameHRA(p) {
  const side = /_R(\b|_)|_right_|right/i.test(p.id) ? 'Right' : /_L(\b|_)|_left_|left/i.test(p.id) ? 'Left' : '';
  const n = p.name;
  const map = {
    'skin of body': 'Skin', 'kidney capsule': `${side} kidney`, 'right ureter': 'Right ureter', 'left ureter': 'Left ureter',
    gallbladder: 'Gallbladder', 'capsule of the liver': 'Liver', 'fused sacrum': 'Sacrum', coccyx: 'Coccyx', rectum: 'Rectum',
    'inferior vena cava': 'Inferior vena cava', 'descending aorta': 'Descending aorta', vagina: 'Vagina', 'body of uterus': 'Uterus',
  };
  if (map[n]) return map[n];
  if (n === 'fundus of urinary bladder') return /dome/.test(p.id) ? 'Urinary bladder' : 'Urinary bladder (base)';
  if (/surface of spleen|hilum of spleen/.test(n)) return 'Spleen';
  if (n === 'compact bone tissue') { const b = /pubis/.test(p.id) ? 'pubis' : /ilium/.test(p.id) ? 'ilium' : 'ischium'; return `${side} ${b}`; }
  const m = /^(thoracic|lumbar) vertebra (\d+)$/.exec(n);
  if (m) return `${m[1][0].toUpperCase()}${m[1].slice(1)} vertebra ${m[2]}`;
  if (/^(renal pyramid|renal papilla|minor calyx|major calyx|renal column|renal pelvis|hilum of kidney)$/.test(n) && side) return `${side} ${n}`;
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// ------------------------------------------------------------------ small geometry
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
function centroid(P) { const c = [0, 0, 0], n = P.length / 3; for (let i = 0; i < P.length; i += 3) { c[0] += P[i] / n; c[1] += P[i + 1] / n; c[2] += P[i + 2] / n; } return c; }
function extreme(P, dir) { let best = -Infinity, at = null; for (let i = 0; i < P.length; i += 3) { const d = P[i] * dir[0] + P[i + 1] * dir[1] + P[i + 2] * dir[2]; if (d > best) { best = d; at = [P[i], P[i + 1], P[i + 2]]; } } return at; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function meshOf(P, I) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.boundsTree = new MeshBVH(g);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
}
/** cast from inside outward: the first surface hit (or null) */
function castOut(mesh, o, d, far = 0.5) {
  const rc = new THREE.Raycaster(o, d.clone().normalize(), 0, far);
  rc.firstHitOnly = true;
  const h = rc.intersectObject(mesh)[0];
  return h ? h.point.clone() : null;
}
/** polyline through points, resampled at n points by arc length */
function resample(pts, n) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const out = [];
  for (let k = 0; k < n; k++) {
    const s = (L[L.length - 1] * k) / (n - 1);
    let i = 1; while (i < L.length - 1 && L[i] < s) i++;
    const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
    out.push(pts[i - 1].clone().lerp(pts[i], t));
  }
  return out;
}

// ------------------------------------------------------------------ 1. her arms down
/**
 * Lower the arms of a skin given in RAS (arms abducted in HRA). Returns the per-vertex arm weight
 * (1 = arm, 0 = trunk) and each side's shoulder pivot and new arm axis.
 */
const Y = new THREE.Vector3(0, 1, 0);
function lowerArms(P, N) {
  const n = P.length / 3, w = new Float32Array(n), side = new Int8Array(n);
  const out = {};
  let zTopAll = -Infinity;
  for (let i = 0; i < n; i++) zTopAll = Math.max(zTopAll, P[i * 3 + 2]);
  for (const s of [1, -1]) {             // +1 patient right (+x), -1 left
    // the arm's axis from the arm's cross-sections where it hangs free of the trunk
    const cents = [];
    const gapAt = {};
    for (let z = 0.84; z <= 1.16; z += 0.02) {
      const xs = [];
      for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 2] - z) < 0.006 && s * P[i * 3] > 0.1) xs.push(s * P[i * 3]);
      xs.sort((a, b) => a - b);
      let gap = 0, gx = null;
      for (let k = 1; k < xs.length; k++) if (xs[k] - xs[k - 1] > gap && xs[k - 1] > 0.12 && xs[k - 1] < 0.4) { gap = xs[k] - xs[k - 1]; gx = (xs[k] + xs[k - 1]) / 2; }
      if (!gx || gap < 0.02) continue;
      gapAt[z.toFixed(2)] = gx;
      const c = [0, 0, 0]; let m = 0;
      for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 2] - z) < 0.006 && s * P[i * 3] > gx) { c[0] += P[i * 3]; c[1] += P[i * 3 + 1]; c[2] += P[i * 3 + 2]; m++; }
      if (m) cents.push(new THREE.Vector3(c[0] / m, c[1] / m, c[2] / m));
    }
    // the shoulder joint, from the skin: 4.5 cm in from the shoulder's lateral edge at 81.5 % of
    // the body's height, midway front to back there
    const zSh = 0.815 * zTopAll;
    let edge = 0;
    for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 2] - zSh) < 0.02 && s * P[i * 3] > edge) edge = s * P[i * 3];
    let ys = 0, ny = 0;
    for (let i = 0; i < n; i++) if (Math.abs(P[i * 3 + 2] - zSh) < 0.02 && s * P[i * 3] > edge - 0.06) { ys += P[i * 3 + 1]; ny++; }
    const pivot = new THREE.Vector3(s * (edge - 0.045), ys / ny, zSh);
    // the arm's direction: pivot → the mean of the free-hanging sections
    const mean = cents.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / cents.length);
    const d = mean.clone().sub(pivot).normalize();
    // abduction in the coronal plane, and the gap boundary below which the trunk is not touched
    const abd = Math.atan2(s * d.x, -d.z);
    const zGapTop = Math.max(...Object.keys(gapAt).map(Number));
    const gx = (z) => { const k = Object.keys(gapAt).map(Number).sort((a, b) => Math.abs(a - z) - Math.abs(b - z))[0]; return gapAt[k.toFixed(2)]; };
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (s * x <= 0.05) continue;
      if (z < zGapTop + 0.01) { if (s * x > gx(Math.max(0.84, z))) { w[i] = z < 0.84 && s * x < 0.2 ? 0 : 1; side[i] = s; } continue; }
      // over the shoulder: blend by how far lateral of the pivot and how far down the arm
      const q = new THREE.Vector3(x, y, z).sub(pivot);
      const t = q.dot(d);
      const wl = smooth(-0.07, 0.015, s * (x - pivot.x)) * smooth(-0.06, 0.06, t);
      if (wl > 0) { w[i] = wl; side[i] = s; }
    }
    out[s] = { pivot, d, abd, zGapTop };
  }
  // choose the final abduction: the smallest that keeps the forearm and hand off the hip
  // (trunk skin binned by height, 1 cm)
  const bins = new Map();
  for (let j = 0; j < n; j++) {
    if (w[j] > 0 || P[j * 3 + 2] > 1.2) continue;
    const k = Math.round(P[j * 3 + 2] * 100);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(j);
  }
  // two joints: the upper arm comes down to 6° from vertical at the shoulder, then the forearm
  // is turned out at the elbow (the carrying angle) just enough to clear her hip
  const result = {};
  for (const s of [1, -1]) {
    const { pivot, d, abd } = out[s];
    const tEl = 0.168 * zTopAll;
    let A = 0, B = 0, elbow = pivot, d1 = d;
    const v = new THREE.Vector3();
    const tOf = (i) => v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(pivot).dot(d);
    const wEl = (i) => smooth(tEl - 0.04, tEl + 0.04, tOf(i));
    const move = (i, out_) => {
      const we = w[i] > 0.99 ? wEl(i) : 0;
      out_.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(pivot).applyAxisAngle(Y, s * A * w[i]).add(pivot);
      if (we) out_.sub(elbow).applyAxisAngle(Y, -s * B * we).add(elbow);
      return we;
    };
    // the gap between the moved arm (vertices picked by `which`) and the trunk, metres
    const gap = (which) => {
      let minGap = Infinity;
      const q = new THREE.Vector3();
      for (let i = 0; i < n; i += 2) {
        if (side[i] !== s || w[i] < 0.99 || !which(i)) continue;
        move(i, q);
        if (q.z > 1.15) continue;
        for (const j of bins.get(Math.round(q.z * 100)) ?? []) {
          if (Math.abs(P[j * 3 + 1] - q.y) > 0.03 || s * P[j * 3] < 0) continue;
          minGap = Math.min(minGap, s * (q.x - P[j * 3]));
        }
      }
      return minGap;
    };
    // the upper arm as close to vertical as the chest allows (≥ 6°), then the forearm out at the
    // elbow as little as clears the hip
    for (let deg = 6; deg <= 20; deg++) {
      A = abd - (deg * Math.PI) / 180; B = 0;
      d1 = d.clone().applyAxisAngle(Y, s * A); elbow = pivot.clone().addScaledVector(d1, tEl);
      const g = gap((i) => wEl(i) < 0.01);
      if (process.env.FEMALE_DEBUG) console.log(`  side ${s} upper arm ${deg}° from vertical: gap ${(g * 1000).toFixed(0)} mm`);
      if (g > -0.004) break;   // the upper arm may rest on the chest wall
    }
    for (let deg = 0; deg <= 30; deg++) {
      B = (deg * Math.PI) / 180;
      const g = gap((i) => wEl(i) > 0.5);
      if (process.env.FEMALE_DEBUG) console.log(`  side ${s} elbow out ${deg}°: gap ${(g * 1000).toFixed(0)} mm`);
      if (g > 0.008) break;
    }
    for (let i = 0; i < n; i++) {
      if (side[i] !== s || !w[i]) continue;
      const we = move(i, v);
      if (N) {
        const m = new THREE.Vector3(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyAxisAngle(Y, s * A * w[i]);
        if (we) m.applyAxisAngle(Y, -s * B * we);
        N[i * 3] = m.x; N[i * 3 + 1] = m.y; N[i * 3 + 2] = m.z;
      }
      P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
    }
    result[s] = { pivot, elbow, forearm: d1.clone().applyAxisAngle(Y, -s * B), axis: d1, angleDeg: (A * 180) / Math.PI, elbowDeg: (B * 180) / Math.PI };
  }
  return { weight: w, side, arms: result };
}

// ------------------------------------------------------------------ 3. thin-plate spline
/** f(x) = a + A x + Σ wᵢ |x − cᵢ|, through (src → dst), λ on the diagonal */
function fitTPS(src, dst, lambda) {
  const n = src.length, N = n + 4;
  const M = Array.from({ length: N }, () => new Float64Array(N));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) { const r = src[i].distanceTo(src[j]); M[i][j] = r; M[j][i] = r; }
    M[i][i] = lambda;
    const p = [1, src[i].x, src[i].y, src[i].z];
    for (let k = 0; k < 4; k++) { M[i][n + k] = p[k]; M[n + k][i] = p[k]; }
  }
  const B = Array.from({ length: N }, (_, i) => (i < n ? [dst[i].x, dst[i].y, dst[i].z] : [0, 0, 0]));
  // Gaussian elimination, partial pivoting (3 right-hand sides)
  for (let c = 0; c < N; c++) {
    let piv = c;
    for (let r = c + 1; r < N; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]]; [B[c], B[piv]] = [B[piv], B[c]];
    const d = M[c][c];
    for (let r = c + 1; r < N; r++) {
      const f = M[r][c] / d;
      if (!f) continue;
      const Mr = M[r], Mc = M[c];
      for (let k = c; k < N; k++) Mr[k] -= f * Mc[k];
      B[r][0] -= f * B[c][0]; B[r][1] -= f * B[c][1]; B[r][2] -= f * B[c][2];
    }
  }
  const X = Array.from({ length: N }, () => [0, 0, 0]);
  for (let r = N - 1; r >= 0; r--) {
    const s = [B[r][0], B[r][1], B[r][2]];
    for (let k = r + 1; k < N; k++) { s[0] -= M[r][k] * X[k][0]; s[1] -= M[r][k] * X[k][1]; s[2] -= M[r][k] * X[k][2]; }
    X[r] = [s[0] / M[r][r], s[1] / M[r][r], s[2] / M[r][r]];
  }
  const cx = new Float64Array(n), cy = new Float64Array(n), cz = new Float64Array(n), wx = new Float64Array(n), wy = new Float64Array(n), wz = new Float64Array(n);
  for (let i = 0; i < n; i++) { cx[i] = src[i].x; cy[i] = src[i].y; cz[i] = src[i].z; wx[i] = X[i][0]; wy[i] = X[i][1]; wz[i] = X[i][2]; }
  const a = X.slice(n);
  return (x, y, z, out) => {
    let fx = a[0][0] + a[1][0] * x + a[2][0] * y + a[3][0] * z;
    let fy = a[0][1] + a[1][1] * x + a[2][1] * y + a[3][1] * z;
    let fz = a[0][2] + a[1][2] * x + a[2][2] * y + a[3][2] * z;
    for (let i = 0; i < n; i++) {
      const dx = x - cx[i], dy = y - cy[i], dz = z - cz[i], r = Math.sqrt(dx * dx + dy * dy + dz * dz);
      fx += wx[i] * r; fy += wy[i] * r; fz += wz[i] * r;
    }
    out[0] = fx; out[1] = fy; out[2] = fz;
    return out;
  };
}

// ------------------------------------------------------------------ 2. correspondences
/** rings of skin points: at `levels` along a segment, `angles` rays in the plane ⟂ axis */
function rings(mesh, seg, levels, angles, ref, skip, far = 0.5) {
  const out = [];
  for (const s of levels) {
    const c = seg.a.clone().lerp(seg.b, s), ax = seg.b.clone().sub(seg.a).normalize();
    const u = ref.clone().sub(ax.clone().multiplyScalar(ref.dot(ax))).normalize(), v = new THREE.Vector3().crossVectors(ax, u);
    for (let k = 0; k < angles; k++) {
      const th = (2 * Math.PI * k) / angles;
      const dir = u.clone().multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th));
      const h = castOut(mesh, c, dir, far);
      out.push(h && !(skip && skip(h)) ? h : null);
    }
  }
  return out;
}

export async function buildFemale({ atlasF, chunksF, atlasM, chunksM, partArrays, styleOf, layerOf, bounds, principalAxis, r4, log = console.log }) {
  // ---- load
  const her = new Map(), his = new Map();
  const herParts = atlasF.parts.filter(keepHRA);
  let flippedN = 0, flippedW = 0;
  for (const p of herParts) {
    const g = partArrays(p, chunksF);
    // some HRA meshes come with inward normals and/or reversed winding (they render black and
    // inside-out): normals point away from the part's centre, winding follows the normals
    const c = centroid(g.P);
    let sn = 0;
    for (let i = 0; i < g.P.length; i += 3) sn += g.N[i] * (g.P[i] - c[0]) + g.N[i + 1] * (g.P[i + 1] - c[1]) + g.N[i + 2] * (g.P[i + 2] - c[2]);
    if (sn < 0) { for (let i = 0; i < g.N.length; i++) g.N[i] = -g.N[i]; flippedN++; if (process.env.FEMALE_DEBUG) log(`  normals flipped: ${p.name}`); }
    let sw = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3(), n = new THREE.Vector3();
    for (let t = 0; t < g.I.length; t += 3) {
      a.fromArray(g.P, g.I[t] * 3); b.fromArray(g.P, g.I[t + 1] * 3); cc.fromArray(g.P, g.I[t + 2] * 3);
      n.fromArray(g.N, g.I[t] * 3).add(new THREE.Vector3().fromArray(g.N, g.I[t + 1] * 3)).add(new THREE.Vector3().fromArray(g.N, g.I[t + 2] * 3));
      sw += b.sub(a).cross(cc.sub(a)).dot(n);
    }
    if (sw < 0) { for (let t = 0; t < g.I.length; t += 3) { const x = g.I[t + 1]; g.I[t + 1] = g.I[t + 2]; g.I[t + 2] = x; } flippedW++; }
    her.set(p.id, g);
  }
  log(`HRA parts: ${herParts.length}; normals turned outward on ${flippedN}, winding reversed on ${flippedW}`);
  const byNameH = (n) => { const p = herParts.find((q) => renameHRA(q) === n); if (!p) throw new Error(`HRA: no ${n}`); return her.get(p.id); };
  const byNameM = (n) => { const p = atlasM.parts.find((q) => q.name === n); if (!p) throw new Error(`BP3D: no ${n}`); return his.get(p.id) ?? (his.set(p.id, partArrays(p, chunksM)), his.get(p.id)); };

  // ---- 1. her arms down
  const skinH = byNameH('Skin');
  const armsH = lowerArms(skinH.P, skinH.N);
  for (const s of [1, -1]) log(`female ${s > 0 ? 'right' : 'left'} arm lowered by ${armsH.arms[s].angleDeg.toFixed(1)}° at the shoulder, forearm out ${armsH.arms[s].elbowDeg}° at the elbow; shoulder ${armsH.arms[s].pivot.toArray().map((x) => x.toFixed(3))}`);
  // ---- 2. correspondences
  const spineM = ['Third cervical vertebra', 'Fourth cervical vertebra', 'Fifth cervical vertebra', 'Sixth cervical vertebra', 'Seventh cervical vertebra',
    'First thoracic vertebra', 'Second thoracic vertebra', 'Third thoracic vertebra', 'Fourth thoracic vertebra', 'Fifth thoracic vertebra', 'Sixth thoracic vertebra', 'Seventh thoracic vertebra', 'Eighth thoracic vertebra', 'Ninth thoracic vertebra', 'Tenth thoracic vertebra', 'Eleventh thoracic vertebra', 'Twelfth thoracic vertebra',
    'First lumbar vertebra', 'Second lumbar vertebra', 'Third lumbar vertebra', 'Fourth lumbar vertebra', 'Fifth lumbar vertebra', 'Sacrum'];
  const spineF = ['Mammalian cervical vertebra 3', 'Mammalian cervical vertebra 4', 'Mammalian cervical vertebra 5', 'Mammalian cervical vertebra 6', 'Mammalian cervical vertebra 7',
    ...Array.from({ length: 12 }, (_, i) => `Thoracic vertebra ${i + 1}`), ...Array.from({ length: 6 }, (_, i) => `Lumbar vertebra ${i + 1}`), 'Sacrum'];
  const cenM = (n) => V(centroid(byNameM(n).P)), cenH = (n) => V(centroid(byNameH(n).P));
  const src = [], dst = [], kinds = [];
  // a pair whose points lie on opposite sides of the body is a ray that crossed over: dropped
  const add = (a, b, kind) => { if (a && b && !(Math.abs(a.x) > 0.03 && Math.abs(b.x) > 0.03 && Math.sign(a.x) !== Math.sign(b.x))) { src.push(a); dst.push(b); kinds.push(kind); } };
  const spM = resample(spineM.map(cenM), 32), spH = resample(spineF.map(cenH), 32);
  spM.forEach((p, i) => add(p, spH[i], 'spine'));
  // pelvis: his hip bone vs her pubis + ilium + ischium
  const unionH = (side) => { const a = [`${side} pubis`, `${side} ilium`, `${side} ischium`].map((n) => byNameH(n).P); const P = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { P.set(x, o); o += x.length; } return P; };
  for (const side of ['Right', 'Left']) {
    const PM = byNameM(`${side} hip bone`).P, PH = unionH(side), sx = side === 'Right' ? 1 : -1;
    for (const dir of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [sx, 0, 0], [-sx, 0.3, -0.3], [0, -1, 0]]) add(V(extreme(PM, dir)), V(extreme(PH, dir)), 'pelvis');
  }
  // legs: femur, patella, tibia, fibula points
  for (const side of ['Right', 'Left']) {
    for (const b of ['femur', 'tibia', 'fibula']) {
      const PM = byNameM(`${side} ${b}`).P, PH = byNameH(`${side} ${b}`).P;
      add(V(extreme(PM, [0, 0, 1])), V(extreme(PH, [0, 0, 1])), 'leg');
      add(V(extreme(PM, [0, 0, -1])), V(extreme(PH, [0, 0, -1])), 'leg');
      add(V(centroid(PM)), V(centroid(PH)), 'leg');
    }
    add(cenM(`${side} patella`), cenH(`${side} patella`), 'leg');
  }
  // skin meshes: his trunk and arms (the arm parts of his skin come from the male build's split,
  // re-done here by the same rule as in build_atlas.mjs would be heavy; the arms are separated
  // by his hanging-arm gap instead: |x| beyond the trunk at each height)
  const skinM = byNameM('Skin');
  const meshM = meshOf(skinM.P, skinM.I);
  // her trunk and arm skin as separate meshes (arm weight > 0.5)
  const splitMesh = (P, I, isArm) => {
    const keep = [], arms = [];
    for (let t = 0; t < I.length; t += 3) (isArm(I[t]) && isArm(I[t + 1]) && isArm(I[t + 2]) ? arms : keep).push(I[t], I[t + 1], I[t + 2]);
    return { trunk: meshOf(P, new Uint32Array(keep)), arms: meshOf(P, new Uint32Array(arms)) };
  };
  const sH = splitMesh(skinH.P, skinH.I, (i) => armsH.weight[i] > 0.5);
  // his arms: gap per height like hers, from the arm bones' lateral extent
  const armBoneM = (side) => ['humerus', 'radius', 'ulna'].map((b) => byNameM(`${side} ${b}`).P);
  const minAbsX = (side) => Math.min(...armBoneM(side).map((P) => { let m = Infinity; for (let i = 0; i < P.length; i += 3) m = Math.min(m, Math.abs(P[i])); return m; }));
  const armInnerM = { R: minAbsX('Right') - 0.035, L: minAbsX('Left') - 0.035 };
  const sM = splitMesh(skinM.P, skinM.I, (i) => { const x = skinM.P[i * 3], z = skinM.P[i * 3 + 2]; return z < 1.42 && z > 0.6 && (x > 0 ? x > armInnerM.R : -x > armInnerM.L); });
  // her breasts (left out of the trunk rings)
  const breastBoxes = herParts.filter((p) => p.system === 'integumentary' && p.name !== 'skin of body').map((p) => { const [lo, hi] = bounds(her.get(p.id).P); return [lo.map((x) => x - 0.025), hi.map((x) => x + 0.025)]; });
  const inBreast = (h) => breastBoxes.some(([lo, hi]) => h.x > lo[0] && h.x < hi[0] && h.y > lo[1] && h.y < hi[1] && h.z > lo[2] && h.z < hi[2]);
  // trunk rings: from the sacrum's level up to C4, along the spine, centred on the section
  const trunkSeg = (sp) => {
    const segs = [];
    for (let k = 1; k <= 22; k++) {
      const s = k / 23, p = sp[Math.round(s * (sp.length - 1))];
      segs.push(p);
    }
    return segs;
  };
  // her breast tissue as one mesh: where a ray meets the breast, her point is the back of the
  // breast tissue (the chest wall over pectoralis major), which is what his chest skin lies on
  const breastMesh = (() => {
    const list = herParts.filter((p) => p.system === 'integumentary' && p.name !== 'skin of body').map((p) => her.get(p.id));
    const nP = list.reduce((s2, g) => s2 + g.P.length, 0), nI = list.reduce((s2, g) => s2 + g.I.length, 0);
    const P = new Float32Array(nP), I = new Uint32Array(nI);
    let op = 0, oi = 0;
    for (const g of list) { P.set(g.P, op); for (let k = 0; k < g.I.length; k++) I[oi + k] = g.I[k] + op / 3; op += g.P.length; oi += g.I.length; }
    return meshOf(P, I);
  })();
  const chestWall = (c, d) => { const h = castOut(breastMesh, c, d); return h ? h.addScaledVector(d, -0.004) : null; };
  const hitTrunk = (mesh, c, d, female) => {
    const h = castOut(mesh, c, d);
    if (!h || !female) return h;
    // through the breast: its tissue is met before the skin
    const b = chestWall(c, d);
    return b && b.distanceTo(c) < h.distanceTo(c) ? b : h;
  };
  const ringTrunk = (mesh, sp, female) => {
    const out = [];
    for (const p of trunkSeg(sp)) {
      // section centre: midway between the back and the front (for her, the front of the chest
      // wall: the breast is bridged, see below)
      const back = castOut(mesh, p.clone().add(new THREE.Vector3(0, 0.02, 0)), new THREE.Vector3(0, -1, 0));
      const dirs = Array.from({ length: 24 }, (_, k) => new THREE.Vector3(Math.cos((2 * Math.PI * k) / 24), Math.sin((2 * Math.PI * k) / 24), 0));
      const ring = (c) => dirs.map((d) => castOut(mesh, c, d));
      let c = p.clone();
      let hits = ring(c);
      // her breasts: the rays that meet breast tissue get the radius bridged around the ring
      // from the neighbouring rays that don't (his chest skin lies on the chest wall, not on a breast)
      const bridge = (hs, cc) => {
        if (!female) return hs;
        const breast = hs.map((h, k) => !!h && ((() => { const b = castOut(breastMesh, cc, dirs[k]); return !!b && b.distanceTo(cc) < h.distanceTo(cc); })()));
        if (!breast.some(Boolean) || breast.every(Boolean)) return hs;
        const r = hs.map((h) => (h ? h.distanceTo(cc) : null));
        return hs.map((h, k) => {
          if (!breast[k]) return h;
          let a = k, b = k, da = 0, db = 0;
          do { a = (a + 23) % 24; da++; } while (breast[a] || r[a] == null);
          do { b = (b + 1) % 24; db++; } while (breast[b] || r[b] == null);
          const rr = (r[a] * db + r[b] * da) / (da + db);
          return cc.clone().addScaledVector(dirs[k], rr);
        });
      };
      hits = bridge(hits, c);
      const fwd = hits[6];                    // straight forward (+y)
      if (fwd && back) { c = fwd.clone().add(back).multiplyScalar(0.5); hits = bridge(ring(c), c); }
      out.push(...hits);
    }
    return out;
  };
  const tM = ringTrunk(sM.trunk, spM, false), tH = ringTrunk(sH.trunk, spH, true);
  tM.forEach((p, i) => add(p, tH[i], 'trunk'));
  // leg rings: from 6 cm below the crotch to the ankle (femur top → tibia bottom, by fraction)
  for (const side of ['Right', 'Left']) {
    const segM = { a: V(extreme(byNameM(`${side} femur`).P, [0, 0, 1])), b: V(extreme(byNameM(`${side} tibia`).P, [0, 0, -1])) };
    const segH = { a: V(extreme(byNameH(`${side} femur`).P, [0, 0, 1])), b: V(extreme(byNameH(`${side} tibia`).P, [0, 0, -1])) };
    const lv = Array.from({ length: 12 }, (_, i) => 0.18 + (0.62 * i) / 11);
    const rM = rings(sM.trunk, segM, lv, 12, new THREE.Vector3(0, 1, 0), null, 0.12), rH = rings(sH.trunk, segH, lv, 12, new THREE.Vector3(0, 1, 0), null, 0.12);
    rM.forEach((p, i) => add(p, rH[i], 'leg-skin'));
  }
  // arm rings: shoulder joint → elbow → wrist (his from the bones; hers from the posed arm's
  // joints, the forearm's length in his proportion)
  const joints = {};
  for (const [side, s] of [['Right', 1], ['Left', -1]]) {
    const hum = byNameM(`${side} humerus`).P, rad = byNameM(`${side} radius`).P;
    const shM = V(extreme(hum, [0, 0, 1])).add(new THREE.Vector3(0, 0, -0.025)), elM = V(extreme(hum, [0, 0, -1])).add(new THREE.Vector3(0, 0, 0.015)), wrM = V(extreme(rad, [0, 0, -1]));
    const a = armsH.arms[s];
    const elH = a.elbow, shH = a.pivot, wrH = elH.clone().addScaledVector(a.forearm, shH.distanceTo(elH) * (elM.distanceTo(wrM) / shM.distanceTo(elM)));
    const lv = Array.from({ length: 6 }, (_, i) => 0.15 + (0.75 * i) / 5);
    for (const [sm, sh] of [[{ a: shM, b: elM }, { a: shH, b: elH }], [{ a: elM, b: wrM }, { a: elH, b: wrH }]]) {
      const rM = rings(sM.arms, sm, lv, 10, new THREE.Vector3(0, 1, 0), null, 0.08), rH = rings(sH.arms, sh, lv, 10, new THREE.Vector3(0, 1, 0), null, 0.08);
      rM.forEach((p, i) => add(p, rH[i], 'arm'));
    }
    add(elM, elH, 'arm'); add(wrM, wrH, 'arm');
    joints[s] = { elM, wrM, elH, forearmH: a.forearm.clone(), armLenH: shH.distanceTo(elH), armLenM: shM.distanceTo(elM) };
  }
  // head rings: C3 → top of the head
  {
    const topM = V(extreme(skinM.P, [0, 0, 1])), topH = V(extreme(skinH.P, [0, 0, 1]));
    const segM = { a: cenM('Third cervical vertebra'), b: topM }, segH = { a: cenH('Mammalian cervical vertebra 3'), b: topH };
    const lv = Array.from({ length: 8 }, (_, i) => 0.1 + (0.8 * i) / 7);
    const rM = rings(sM.trunk, segM, lv, 12, new THREE.Vector3(0, 1, 0), null, 0.15), rH = rings(sH.trunk, segH, lv, 12, new THREE.Vector3(0, 1, 0), null, 0.15);
    rM.forEach((p, i) => add(p, rH[i], 'head'));
    add(topM, topH, 'head');
  }
  // feet: heel, toe tip, the sole under the ankle
  for (const s of [1, -1]) {
    const foot = (P) => { const q = []; for (let i = 0; i < P.length; i += 3) if (s * P[i] > 0.02 && P[i + 2] < 0.1) q.push(P[i], P[i + 1], P[i + 2]); return new Float32Array(q); };
    const FM = foot(skinM.P), FH = foot(skinH.P);
    for (const dir of [[0, 1, 0], [0, -1, 0], [0, 0, -1], [s, 0, 0], [-s, 0, 0]]) add(V(extreme(FM, dir)), V(extreme(FH, dir)), 'foot');
  }
  if (process.env.FEMALE_DEBUG) for (let i = 0; i < src.length; i++) if (kinds[i] === 'trunk' && src[i].y > 0.04 && src[i].z > 1.08 && src[i].z < 1.3 && src[i].x > -0.01) log(`  pair his ${src[i].toArray().map((v) => v.toFixed(3))} her ${dst[i].toArray().map((v) => v.toFixed(3))}`);
  if (process.env.FEMALE_DEBUG) { const q = new THREE.Vector3(0.092, 0.100, 1.200); src.map((p, i) => [p.distanceTo(q), i]).sort((a, b) => a[0] - b[0]).slice(0, 14).forEach(([d, i]) => log(`  near ${(d * 1000).toFixed(0)}mm ${kinds[i]} his ${src[i].toArray().map((v) => v.toFixed(3))} → her ${dst[i].toArray().map((v) => v.toFixed(3))}`)); }
  log(`correspondences: ${src.length} (${Object.entries(kinds.reduce((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {})).map(([k, v]) => `${k} ${v}`).join(', ')})`);

  // ---- 3. the spline
  const t0 = Date.now();
  const f = fitTPS(src, dst, 2e-4);
  const tmp = [0, 0, 0];
  const res = src.map((p, i) => { f(p.x, p.y, p.z, tmp); return Math.hypot(tmp[0] - dst[i].x, tmp[1] - dst[i].y, tmp[2] - dst[i].z) * 1000; });
  const byKind = {};
  res.forEach((r, i) => { (byKind[kinds[i]] ??= []).push(r); });
  log(`spline fitted in ${((Date.now() - t0) / 1000).toFixed(1)} s; residual mm (mean/max): ${Object.entries(byKind).map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}/${Math.max(...v).toFixed(1)}`).join(', ')}`);

  if (process.env.FEMALE_DEBUG) {
    const order = res.map((r, i) => i).sort((a, b) => res[b] - res[a]).slice(0, 25);
    for (const i of order) log(`  ${kinds[i]} ${res[i].toFixed(0)} mm  his ${src[i].toArray().map((x) => x.toFixed(3))}  her ${dst[i].toArray().map((x) => x.toFixed(3))}`);
  }
  // folds: where the spline's Jacobian determinant is ≤ 0 the donor anatomy turns inside out
  {
    let neg = 0, tot = 0;
    const e = 0.003, a0 = [0, 0, 0], ax = [0, 0, 0], ay = [0, 0, 0], az = [0, 0, 0];
    for (const p of atlasM.parts) {
      if (!keepDonor(p, styleOf)) continue;
      const g = his.get(p.id) ?? partArrays(p, chunksM);
      his.set(p.id, g);
      for (let i = 0; i < g.P.length; i += 3 * 50) {
        const x = g.P[i], y = g.P[i + 1], z = g.P[i + 2];
        f(x, y, z, a0); f(x + e, y, z, ax); f(x, y + e, z, ay); f(x, y, z + e, az);
        const J = [[ax[0] - a0[0], ay[0] - a0[0], az[0] - a0[0]], [ax[1] - a0[1], ay[1] - a0[1], az[1] - a0[1]], [ax[2] - a0[2], ay[2] - a0[2], az[2] - a0[2]]];
        const det = (J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) - J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) + J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0])) / (e * e * e);
        tot++; if (det <= 0.05) { neg++; if (process.env.FEMALE_DEBUG) (globalThis.__folds ??= []).push([x, y, z, det, p.name]); }
      }
    }
    if (process.env.FEMALE_DEBUG) {
      const h = {};
      for (const [x, y, z, , n] of globalThis.__folds) { const k = `z${(Math.floor(z * 10) / 10).toFixed(1)} ${Math.abs(x) > 0.2 ? 'lateral' : 'core'} ${y > 0 ? 'front' : 'back'}`; h[k] = (h[k] ?? 0) + 1; }
      log(JSON.stringify(Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 15)));
      log(globalThis.__folds.slice(0, 12).map((q) => q.map((v) => (typeof v === 'number' ? v.toFixed(3) : v)).join(' ')).join('\n'));
    }
    log(`spline folds: ${neg} of ${tot} sampled donor vertices (${((100 * neg) / tot).toFixed(2)} %) have a Jacobian determinant ≤ 0.05`);
  }
  // ---- assemble
  const parts = [], geo = new Map();
  const push = (p, g, name, donor) => {
    const style = styleOf({ ...p, name });
    const layer = layerOf({ ...p, name }, style);
    const [lo, hi] = bounds(g.P);
    geo.set(p.id, g);
    parts.push({
      key: p.id, name, fma: p.conceptId, system: p.system, layer, style,
      triangles: g.I.length / 3, bounds: [r4(lo), r4(hi)], centre: r4(lo.map((x, k) => (x + hi[k]) / 2)),
      ...(style === 'muscle' || style === 'tendon' ? { fibre: principalAxis(g.P) } : {}),
      ...(donor ? { donor: true } : {}),
    });
  };
  for (const p of herParts) {
    const name = renameHRA(p);
    push(p, her.get(p.id), name, false);
    // the HRA liver capsule is the liver (its segments and surface patches were left out above)
    if (name === 'Liver') Object.assign(parts[parts.length - 1], { style: 'liver', layer: 'organs' });
    // HRA's "heart left ventricle" etc. are the chambers' walls, not BodyParts3D's cavities
    if (p.system === 'cardiac' && parts[parts.length - 1].style === 'cavity') parts[parts.length - 1].style = 'heart';
  }
  // the hands: placed rigidly in hers (hands.mjs), blended into the spline across the wrist
  const hands = fitHands({ skinM, skinH, armSideH: armsH.side, armWeightH: armsH.weight, joints, log });
  const hq = [0, 0, 0];
  // only the donor's ARM parts take the hand's motion (the same lateral rule as build_atlas.mjs
  // uses for his arm flags): past his wrist along the forearm's axis also lie his thighs and
  // feet, which the hand's motion threw out of her legs (streaks under the bed)
  const armSideOf = (P, style) => {
    if (style === 'liver') return 0;
    const [lo, hi] = bounds(P), [x, , z] = lo.map((v, k) => (v + hi[k]) / 2);
    const lateral = z < 1.0 ? Math.abs(x) > 0.2 : Math.abs(x) > 0.165 || (Math.abs(x) > 0.13 && z < 1.25 && hi[2] - lo[2] < 0.5 && Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.12);
    return lateral && z > 0.55 && z < 1.47 ? Math.sign(x) : 0;
  };
  let armSide = 0;
  const warp = (x, y, z, o) => {
    f(x, y, z, o);
    for (const s of [1, -1]) {
      if (s !== armSide) continue;
      const w = hands[s].weight(x, y, z);
      if (w <= 0) continue;
      hands[s].map(x, y, z, hq);
      o[0] += (hq[0] - o[0]) * w; o[1] += (hq[1] - o[1]) * w; o[2] += (hq[2] - o[2]) * w;
    }
    return o;
  };
  const t1 = Date.now();
  let nv = 0;
  for (const p of atlasM.parts) {
    if (!keepDonor(p, styleOf)) continue;
    const g = his.get(p.id) ?? partArrays(p, chunksM);
    const P = g.P, N = g.N, q = [0, 0, 0], q2 = [0, 0, 0], eps = 0.002;
    armSide = layerOf(p, styleOf(p)) === 'organs' ? 0 : armSideOf(P, styleOf(p));
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      warp(x, y, z, q);
      warp(x + N[i] * eps, y + N[i + 1] * eps, z + N[i + 2] * eps, q2);
      P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2];
      const nx = q2[0] - q[0], ny = q2[1] - q[1], nz = q2[2] - q[2], l = Math.hypot(nx, ny, nz) || 1;
      N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
    }
    nv += P.length / 3;
    push(p, g, p.name, true);
  }
  log(`donor parts warped: ${parts.filter((p) => p.donor).length} parts, ${nv} vertices in ${((Date.now() - t1) / 1000).toFixed(0)} s; her parts ${parts.filter((p) => !p.donor).length}`);

  // ---- 4. keep the donor anatomy under her skin: the spline is exact only at the
  // correspondences; between them a muscle can end up in or through the skin. Every donor vertex
  // outside her skin or closer than 3 mm under it needs a push to 3 mm under it (along her skin
  // normal); the pushes are spread as a smooth field (σ 1 cm) over all donor vertices nearby, so
  // a thin muscle sheet moves as a sheet instead of being folded through itself.
  {
    const t2 = Date.now();
    const skinMesh = meshOf(skinH.P, skinH.I), bvh = skinMesh.geometry.boundsTree;
    const target = {}, v = new THREE.Vector3(), nrm = new THREE.Vector3();
    const pushes = [];                       // [x, y, z, dx, dy, dz]
    for (const p of parts) {
      if (!p.donor) continue;
      const P = geo.get(p.key).P;
      for (let i = 0; i < P.length; i += 3) {
        v.set(P[i], P[i + 1], P[i + 2]);
        const hit = bvh.closestPointToPoint(v, target, 0, 0.04);
        if (!hit) continue;
        const f = hit.faceIndex * 3, I = skinH.I, N = skinH.N;
        nrm.set(0, 0, 0);
        for (let k = 0; k < 3; k++) { nrm.x += N[I[f + k] * 3]; nrm.y += N[I[f + k] * 3 + 1]; nrm.z += N[I[f + k] * 3 + 2]; }
        nrm.normalize();
        const depth = -v.clone().sub(hit.point).dot(nrm);          // > 0: under the skin
        if (depth >= 0.003) continue;
        const k = 0.003 - depth;
        pushes.push(v.x, v.y, v.z, -nrm.x * k, -nrm.y * k, -nrm.z * k);
      }
    }
    // spatial hash of the pushes (2 cm cells)
    const cell = 0.02, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    for (let i = 0; i < pushes.length; i += 6) { const k = key(pushes[i], pushes[i + 1], pushes[i + 2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
    const s2 = 0.01 * 0.01;
    let moved = 0;
    for (const p of parts) {
      if (!p.donor) continue;
      const P = geo.get(p.key).P;
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2];
        const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
        let sw = 0, dx = 0, dy = 0, dz = 0;
        for (let a = -1; a <= 1; a++) for (let b2 = -1; b2 <= 1; b2++) for (let c = -1; c <= 1; c++) {
          const list = grid.get(`${cx + a},${cy + b2},${cz + c}`);
          if (!list) continue;
          for (const j of list) {
            const ex = x - pushes[j], ey = y - pushes[j + 1], ez = z - pushes[j + 2];
            const w = Math.exp(-(ex * ex + ey * ey + ez * ez) / s2);
            if (w < 1e-3) continue;
            sw += w; dx += w * pushes[j + 3]; dy += w * pushes[j + 4]; dz += w * pushes[j + 5];
          }
        }
        if (!sw) continue;
        const d = Math.max(1, sw);
        P[i] = x + dx / d; P[i + 1] = y + dy / d; P[i + 2] = z + dz / d;
        moved++;
      }
    }
    // what the averaged field left too shallow goes exactly to 3 mm under the skin
    let exact = 0;
    for (const p of parts) {
      if (!p.donor) continue;
      const P = geo.get(p.key).P;
      for (let i = 0; i < P.length; i += 3) {
        v.set(P[i], P[i + 1], P[i + 2]);
        const hit = bvh.closestPointToPoint(v, target, 0, 0.04);
        if (!hit) continue;
        const f = hit.faceIndex * 3, I = skinH.I, N = skinH.N;
        nrm.set(0, 0, 0);
        for (let k = 0; k < 3; k++) { nrm.x += N[I[f + k] * 3]; nrm.y += N[I[f + k] * 3 + 1]; nrm.z += N[I[f + k] * 3 + 2]; }
        nrm.normalize();
        if (-v.clone().sub(hit.point).dot(nrm) >= 0.0025) continue;
        v.copy(hit.point).addScaledVector(nrm, -0.003);
        P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z;
        exact++;
      }
    }
    log(`donor anatomy kept under her skin: ${pushes.length / 6} vertices too shallow, ${moved} moved (smooth field), ${exact} placed exactly, in ${((Date.now() - t2) / 1000).toFixed(0)} s`);
  }
  return { parts, geo, arms: armsH.arms };
}
