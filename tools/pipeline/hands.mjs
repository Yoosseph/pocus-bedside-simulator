/**
 * The donor's hands in her hands.
 *
 * The thin-plate spline (female.mjs) has correspondences up to the wrist only, so past the wrist
 * it extrapolates and fans the donor's fingers out of her hand. Each donor hand is placed
 * instead by one rigid motion and her/his arm-length scale, fitted to her hand's skin (ICP from
 * the wrists and the palms' orientation), and blended into the spline across the wrist.
 *
 * Body RAS, metres. His hand: the male source's skin past his wrist; hers: her lowered arm's
 * skin past her wrist (the narrowest section of her forearm's distal part).
 */
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** largest eigenvector of a symmetric 4×4 (Jacobi) */
function topEigen4(A) {
  const a = A.map((r) => r.slice()), v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-20) break;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(a[p][q]) < 1e-30) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 4; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 4; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 4; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
  }
  let best = 0;
  for (let i = 1; i < 4; i++) if (a[i][i] > a[best][best]) best = i;
  return [v[0][best], v[1][best], v[2][best], v[3][best]];
}

/** the rotation R minimising Σ |R (aᵢ − ā) − (bᵢ − b̄)|² (Horn's quaternion method) */
function hornRotation(A, B) {
  const ca = new THREE.Vector3(), cb = new THREE.Vector3();
  A.forEach((p) => ca.add(p)); B.forEach((p) => cb.add(p));
  ca.multiplyScalar(1 / A.length); cb.multiplyScalar(1 / B.length);
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < A.length; i++) {
    const a = [A[i].x - ca.x, A[i].y - ca.y, A[i].z - ca.z], b = [B[i].x - cb.x, B[i].y - cb.y, B[i].z - cb.z];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += a[r] * b[c];
  }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const N = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ];
  const [w, x, y, z] = topEigen4(N);
  return { q: new THREE.Quaternion(x, y, z, w).normalize(), ca, cb };
}

/** principal direction of points perpendicular to an axis (the palm's width) */
function widthDir(pts, axis) {
  const c = new THREE.Vector3();
  pts.forEach((p) => c.add(p)); c.multiplyScalar(1 / pts.length);
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], d = new THREE.Vector3();
  for (const p of pts) {
    d.copy(p).sub(c); d.addScaledVector(axis, -d.dot(axis));
    const a = [d.x, d.y, d.z];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) C[r][k] += a[r] * a[k];
  }
  let v = new THREE.Vector3(1, 0.3, 0.2);
  for (let it = 0; it < 60; it++) {
    v = new THREE.Vector3(C[0][0] * v.x + C[0][1] * v.y + C[0][2] * v.z, C[1][0] * v.x + C[1][1] * v.y + C[1][2] * v.z, C[2][0] * v.x + C[2][1] * v.y + C[2][2] * v.z);
    v.addScaledVector(axis, -v.dot(axis)).normalize();
  }
  return v;
}

/**
 * Her wrist: walking down her forearm from the elbow, the narrowest section (the hand widens
 * past it). Returns the point on the axis.
 */
function findWrist(P, pick, elbow, axis, len) {
  let best = null;
  for (let t = 0.55 * len; t <= 1.15 * len; t += 0.004) {
    const c = elbow.clone().addScaledVector(axis, t);
    let r = 0, n = 0;
    for (const i of pick) {
      const v = new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(c);
      const along = v.dot(axis);
      if (Math.abs(along) > 0.004) continue;
      r = Math.max(r, v.addScaledVector(axis, -along).length());
      n++;
    }
    if (n < 6) continue;
    if (!best || r < best.r) best = { t, r, c };
  }
  return best;
}

/**
 * @param o.skinM  his skin {P, I}; o.skinH her skin {P, I} (arms lowered)
 * @param o.armSideH her per-vertex arm side (+1 right, −1 left, 0 trunk) and o.armWeightH
 * @param o.joints {1: {elM, wrM, elH, forearmH, armLenH, armLenM}, -1: {...}}
 * @returns per side {map(x,y,z,out) → her point or null (not hand), weight(x,y,z)} and a report
 */
export function fitHands({ skinM, skinH, armSideH, armWeightH, joints, log = console.log }) {
  const out = {};
  for (const s of [1, -1]) {
    const J = joints[s];
    const dM = J.wrM.clone().sub(J.elM).normalize();
    const k = J.armLenH / J.armLenM;
    // her wrist: the narrowest section of her distal forearm
    const pickH = [];
    for (let i = 0; i < skinH.P.length / 3; i++) if (armSideH[i] === s && armWeightH[i] > 0.99) pickH.push(i);
    const dH = J.forearmH.clone().normalize();
    const lenH = J.elM.distanceTo(J.wrM) * k;
    const wH = findWrist(skinH.P, pickH, J.elH, dH, lenH);
    if (!wH) throw new Error(`hands: no wrist found on her ${s > 0 ? 'right' : 'left'} forearm`);
    const wrH = wH.c;
    // hand points: past the wrist, on the hand's side
    const handM = [], handH = [];
    for (let i = 0; i < skinM.P.length / 3; i++) {
      const v = new THREE.Vector3(skinM.P[i * 3], skinM.P[i * 3 + 1], skinM.P[i * 3 + 2]);
      if (s * v.x < 0.12) continue;
      if (v.clone().sub(J.wrM).dot(dM) > 0.012) handM.push(v);
    }
    const handHIdx = new Set();
    for (const i of pickH) {
      const v = new THREE.Vector3(skinH.P[i * 3], skinH.P[i * 3 + 1], skinH.P[i * 3 + 2]);
      if (v.clone().sub(wrH).dot(dH) > 0.012) { handH.push(v); handHIdx.add(i); }
    }
    // her hand surface (triangles with every corner in the hand)
    const tri = [];
    for (let t = 0; t < skinH.I.length; t += 3) if (handHIdx.has(skinH.I[t]) && handHIdx.has(skinH.I[t + 1]) && handHIdx.has(skinH.I[t + 2])) tri.push(skinH.I[t], skinH.I[t + 1], skinH.I[t + 2]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(skinH.P, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(tri), 1));
    const bvh = new MeshBVH(g);
    // his hand's centre, scaled about his wrist, is what is fitted (scale fixed: arm lengths)
    const scaled = handM.map((p) => p.clone().sub(J.wrM).multiplyScalar(k));
    const fit = (q0) => {
      let q = q0.clone(), t = wrH.clone();
      let err = Infinity;
      const target = {};
      for (let it = 0; it < 40; it++) {
        const A = [], B = [];
        let e = 0;
        for (let i = 0; i < scaled.length; i += 2) {
          const p = scaled[i].clone().applyQuaternion(q).add(t);
          const h = bvh.closestPointToPoint(p, target, 0, 0.05);
          if (!h) continue;
          A.push(scaled[i]); B.push(h.point.clone());
          e += h.distance * h.distance;
        }
        // and from her hand to his (so his hand cannot shrink into one part of hers)
        const placed = scaled.map((p) => p.clone().applyQuaternion(q).add(t));
        for (let i = 0; i < handH.length; i += 3) {
          let bi = -1, bd = Infinity;
          for (let j = 0; j < placed.length; j += 3) { const d = placed[j].distanceToSquared(handH[i]); if (d < bd) { bd = d; bi = j; } }
          if (bi >= 0 && bd < 0.05 * 0.05) { A.push(scaled[bi]); B.push(handH[i].clone()); e += bd; }
        }
        err = Math.sqrt(e / A.length);
        const { q: dq, ca, cb } = hornRotation(A, B);
        q = dq;
        t = cb.clone().sub(ca.clone().applyQuaternion(q));
      }
      return { q, t, err };
    };
    // start: forearm axis onto hers, then the palm's width onto hers (both senses tried)
    const q1 = new THREE.Quaternion().setFromUnitVectors(dM, dH);
    const wm = widthDir(handM, dM).applyQuaternion(q1), wh = widthDir(handH, dH);
    let ang = Math.acos(Math.max(-1, Math.min(1, wm.dot(wh))));
    if (new THREE.Vector3().crossVectors(wm, wh).dot(dH) < 0) ang = -ang;
    const tries = [0, Math.PI].map((extra) => fit(new THREE.Quaternion().setFromAxisAngle(dH, ang + extra).multiply(q1)));
    const best = tries.sort((a, b) => a.err - b.err)[0];
    log(`hand ${s > 0 ? 'right' : 'left'}: her wrist ${wrH.toArray().map((x) => x.toFixed(3))}, scale ${k.toFixed(3)}, fit rms ${(best.err * 1000).toFixed(1)} mm (other sense ${(tries[1].err * 1000).toFixed(1)} mm), ${handM.length}/${handH.length} skin points`);
    const wrM = J.wrM;
    out[s] = {
      /** his point (original) → hers by the hand's motion */
      map: (x, y, z, o) => {
        const p = new THREE.Vector3(x, y, z).sub(wrM).multiplyScalar(k).applyQuaternion(best.q).add(best.t);
        o[0] = p.x; o[1] = p.y; o[2] = p.z;
        return o;
      },
      /** 0 up the forearm … 1 in the hand: blended across 3 cm at the wrist */
      weight: (x, y, z) => (s * x < 0.1 ? 0 : smooth(-0.025, 0.01, (x - wrM.x) * dM.x + (y - wrM.y) * dM.y + (z - wrM.z) * dM.z)),
      rmsMm: best.err * 1000,
    };
  }
  return out;
}
