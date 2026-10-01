/**
 * Organ moves (phase 3): after the skin fit, the 3D kidneys and bladder are put where the engine
 * images them, so the scan plane drawn in 3D cuts the 3D kidney where the screen shows it.
 *
 * Each move is rigid plus one uniform scale — never a warp of the organ's shape:
 *   kidney  — centre to the engine kidney's centre, long axis to eL, hilum side to eM, scaled so
 *             its length equals the case's kidney length (2·r[0]);
 *   bladder — centre to the engine bladder's centre, orientation kept, scaled to the case
 *             volume (the engine's mL against the mesh's ellipsoid volume).
 * An organ is moved only when it is off by more than the tolerance (10 mm, 10°, or 10 % in size);
 * the report lists every offset either way.
 */
import type { Vec3 } from '../anatomy/manifest';

export interface OrganShape { c: Vec3; axes: [Vec3, Vec3, Vec3]; half: Vec3 }
export interface OrganMove {
  /** column-major 4×4 (three.js Matrix4.fromArray order), body RAS → body RAS; identity when not moved */
  matrix: number[];
  moved: boolean;
  offsetMm: number;
  angleDeg: number;
  scale: number;
}

const sub = (a: number[], b: number[]): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: number[]): Vec3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const scale = (a: number[], k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

/** symmetric 3×3 eigenvectors (Jacobi), sorted by eigenvalue, largest first */
function eigen3(A: number[][]): Vec3[] {
  const a = A.map((r) => r.slice());
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 3; q++) off += a[p][q] * a[p][q];
    if (off < 1e-24) break;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 3; q++) {
      if (Math.abs(a[p][q]) < 1e-30) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
  }
  return [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]).map((i) => [V[0][i], V[1][i], V[2][i]] as Vec3);
}

/** centre (box middle along the principal axes), principal axes and half extents of a point set */
export function organShape(pos: ArrayLike<number>, verts: ArrayLike<number>): OrganShape {
  const n = verts.length, m = [0, 0, 0];
  for (let k = 0; k < n; k++) { const i = verts[k] * 3; m[0] += pos[i] / n; m[1] += pos[i + 1] / n; m[2] += pos[i + 2] / n; }
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let k = 0; k < n; k++) {
    const i = verts[k] * 3, d = [pos[i] - m[0], pos[i + 1] - m[1], pos[i + 2] - m[2]];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r][c] += d[r] * d[c] / n;
  }
  const axes = eigen3(C) as [Vec3, Vec3, Vec3];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < n; k++) {
    const i = verts[k] * 3, d = [pos[i] - m[0], pos[i + 1] - m[1], pos[i + 2] - m[2]];
    for (let a = 0; a < 3; a++) { const t = dot(d, axes[a]); lo[a] = Math.min(lo[a], t); hi[a] = Math.max(hi[a], t); }
  }
  let c: Vec3 = [m[0], m[1], m[2]];
  for (let a = 0; a < 3; a++) c = [c[0] + axes[a][0] * (lo[a] + hi[a]) / 2, c[1] + axes[a][1] * (lo[a] + hi[a]) / 2, c[2] + axes[a][2] * (lo[a] + hi[a]) / 2];
  return { c, axes, half: [(hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2] };
}

/** column-major matrix of x' = c' + k·R·(x − c) */
function toMatrix(R: number[][], k: number, c: Vec3, c2: Vec3): number[] {
  const t = [0, 1, 2].map((r) => c2[r] - k * (R[r][0] * c[0] + R[r][1] * c[1] + R[r][2] * c[2]));
  return [k * R[0][0], k * R[1][0], k * R[2][0], 0, k * R[0][1], k * R[1][1], k * R[2][1], 0, k * R[0][2], k * R[1][2], k * R[2][2], 0, t[0], t[1], t[2], 1];
}
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const TOL = { mm: 10, deg: 10, size: 0.1 };

/**
 * Kidney: mesh shape → engine kidney (RAS). `L` the long axis toward the upper pole, `M` toward
 * the midline, `A` anterior, `length` the engine kidney's pole-to-pole length (m).
 */
export function kidneyMove(mesh: OrganShape, target: { c: Vec3; L: Vec3; M: Vec3; A: Vec3; length: number }): OrganMove {
  // mesh axes, signed like the engine's: long axis up (+z), the second toward the midline
  let mL = mesh.axes[0]; if (mL[2] < 0) mL = scale(mL, -1);
  const mid: Vec3 = [-Math.sign(mesh.c[0]) || 1, 0, 0];
  let mM = norm(sub(mesh.axes[1], scale(mL, dot(mesh.axes[1], mL))));
  if (dot(mM, mid) < 0) mM = scale(mM, -1);
  // target basis (orthonormalised); its handedness decides the mesh's third axis so R is proper
  const tL = norm(target.L), tM = norm(sub(target.M, scale(tL, dot(target.M, tL))));
  const hand = Math.sign(dot(cross(tL, tM), target.A)) || 1;
  const tA = scale(cross(tL, tM), hand), mA = scale(cross(mL, mM), hand);
  // R = T·Bᵀ (columns of T, B are the axes)
  const T = [tL, tM, tA], B = [mL, mM, mA];
  const R = [0, 1, 2].map((r) => [0, 1, 2].map((c) => T[0][r] * B[0][c] + T[1][r] * B[1][c] + T[2][r] * B[2][c]));
  const k = target.length / (2 * mesh.half[0]);
  const offsetMm = Math.hypot(...sub(target.c, mesh.c)) * 1000;
  const angleDeg = (Math.acos(Math.max(-1, Math.min(1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2))) * 180) / Math.PI;
  const moved = offsetMm > TOL.mm || angleDeg > TOL.deg || Math.abs(k - 1) > TOL.size;
  return { matrix: moved ? toMatrix(R, k, mesh.c, target.c) : IDENTITY, moved, offsetMm: Math.round(offsetMm), angleDeg: Math.round(angleDeg), scale: +k.toFixed(2) };
}

/** Bladder: translate to the engine bladder's centre, uniform scale to the case volume (m³). */
export function bladderMove(mesh: OrganShape, target: { c: Vec3; volume: number }): OrganMove {
  const meshV = (4 / 3) * Math.PI * mesh.half[0] * mesh.half[1] * mesh.half[2];
  const k = Math.cbrt(target.volume / meshV);
  const offsetMm = Math.hypot(...sub(target.c, mesh.c)) * 1000;
  const moved = offsetMm > TOL.mm || Math.abs(k - 1) > TOL.size;
  const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return { matrix: moved ? toMatrix(I, k, mesh.c, target.c) : IDENTITY, moved, offsetMm: Math.round(offsetMm), angleDeg: 0, scale: +k.toFixed(2) };
}
