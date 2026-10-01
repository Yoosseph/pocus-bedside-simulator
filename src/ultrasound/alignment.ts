/**
 * Rough engine ↔ body alignment (the measured fit with organ moves is phase 3).
 *
 * The engine's body frame is mm with +x patient LEFT, +y anterior, +z cranial — a left-handed
 * frame. The body RAS frame is metres with +x patient RIGHT, +y anterior, +z superior. So the
 * axes first map by (-x, y, z) / 1000 (that reflection is the frame change, not a mirroring of
 * anatomy), then one similarity transform — rotation, uniform scale, translation — is fitted to
 * landmarks both models have: the two kidneys' centres, the xiphoid tip and the top of the pubic
 * symphysis (Horn's closed-form absolute orientation).
 */
import type { Vec3 } from '../anatomy/manifest';
import type { V3 } from './types';

export interface Similarity {
  /** row-major 3×3 rotation */
  R: number[];
  s: number;
  t: Vec3;
  /** per-landmark residual after the fit (mm) */
  residualMm: Record<string, number>;
}

export const engineAxesToRAS = (p: V3): Vec3 => [-p[0] / 1000, p[1] / 1000, p[2] / 1000];
export const rasAxesToEngine = (p: Vec3): V3 => [-p[0] * 1000, p[1] * 1000, p[2] * 1000];

function sub(a: number[], b: number[]) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }

/** largest eigenvector of a symmetric 4×4 (Jacobi rotations) */
function maxEigen4(A: number[][]): number[] {
  const a = A.map((r) => r.slice());
  const V = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-20) break;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(a[p][q]) < 1e-18) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 4; k++) {
        const akp = a[k][p], akq = a[k][q];
        a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < 4; k++) {
        const apk = a[p][k], aqk = a[q][k];
        a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 4; k++) {
        const vkp = V[k][p], vkq = V[k][q];
        V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq;
      }
    }
  }
  let best = 0;
  for (let i = 1; i < 4; i++) if (a[i][i] > a[best][best]) best = i;
  return [V[0][best], V[1][best], V[2][best], V[3][best]];
}

/** Fit dst ≈ s·R·src + t (all in metres, RAS axes). */
export function fitSimilarity(src: Record<string, Vec3>, dst: Record<string, Vec3>): Similarity {
  const keys = Object.keys(src).filter((k) => dst[k]);
  const n = keys.length;
  const cs = [0, 0, 0], cd = [0, 0, 0];
  for (const k of keys) for (let i = 0; i < 3; i++) { cs[i] += src[k][i] / n; cd[i] += dst[k][i] / n; }
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let ss = 0, sd = 0;
  for (const k of keys) {
    const a = sub(src[k], cs), b = sub(dst[k], cd);
    ss += a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
    sd += b[0] * b[0] + b[1] * b[1] + b[2] * b[2];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] += a[i] * b[j];
  }
  const [Sxx, Sxy, Sxz] = S[0], [Syx, Syy, Syz] = S[1], [Szx, Szy, Szz] = S[2];
  const N = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz],
  ];
  const [w, x, y, z] = maxEigen4(N);
  const R = [
    w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), w * w - x * x + y * y - z * z, 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), w * w - x * x - y * y + z * z,
  ];
  const s = Math.sqrt(sd / ss);
  const Rc = [R[0] * cs[0] + R[1] * cs[1] + R[2] * cs[2], R[3] * cs[0] + R[4] * cs[1] + R[5] * cs[2], R[6] * cs[0] + R[7] * cs[1] + R[8] * cs[2]];
  const t: Vec3 = [cd[0] - s * Rc[0], cd[1] - s * Rc[1], cd[2] - s * Rc[2]];
  const sim: Similarity = { R, s, t, residualMm: {} };
  for (const k of keys) {
    const p = applySimilarity(sim, src[k]);
    sim.residualMm[k] = Math.round(Math.hypot(p[0] - dst[k][0], p[1] - dst[k][1], p[2] - dst[k][2]) * 1000);
  }
  return sim;
}

export function applySimilarity(m: Similarity, p: Vec3): Vec3 {
  const { R, s, t } = m;
  return [
    s * (R[0] * p[0] + R[1] * p[1] + R[2] * p[2]) + t[0],
    s * (R[3] * p[0] + R[4] * p[1] + R[5] * p[2]) + t[1],
    s * (R[6] * p[0] + R[7] * p[1] + R[8] * p[2]) + t[2],
  ];
}
export function rotateSimilarity(m: Similarity, d: Vec3): Vec3 {
  const { R } = m;
  return [R[0] * d[0] + R[1] * d[1] + R[2] * d[2], R[3] * d[0] + R[4] * d[1] + R[5] * d[2], R[6] * d[0] + R[7] * d[1] + R[8] * d[2]];
}
export function invertSimilarity(m: Similarity, q: Vec3): Vec3 {
  const { R, s, t } = m;
  const d = [(q[0] - t[0]) / s, (q[1] - t[1]) / s, (q[2] - t[2]) / s];
  return [R[0] * d[0] + R[3] * d[1] + R[6] * d[2], R[1] * d[0] + R[4] * d[1] + R[7] * d[2], R[2] * d[0] + R[5] * d[1] + R[8] * d[2]];
}

/** engine point (mm, engine frame) → body RAS (m) */
export function engineToRAS(m: Similarity, p: V3): Vec3 {
  return applySimilarity(m, engineAxesToRAS(p));
}
/** engine direction → body RAS direction (unit) */
export function engineDirToRAS(m: Similarity, d: V3): Vec3 {
  const r = rotateSimilarity(m, [-d[0], d[1], d[2]]);
  const l = Math.hypot(r[0], r[1], r[2]) || 1;
  return [r[0] / l, r[1] / l, r[2] / l];
}
/** body RAS (m) → engine point (mm, engine frame) */
export function rasToEngine(m: Similarity, q: Vec3): V3 {
  return rasAxesToEngine(invertSimilarity(m, q));
}
