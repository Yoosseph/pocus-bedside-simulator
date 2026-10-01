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
  /** how far it was pushed back inside the body after the move (mm; see insideShift) */
  insideMm?: number;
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

/** the skin's nearest point and outward normal to a point (body RAS), or null if none near */
export type ClosestSkin = (p: Vec3) => { point: Vec3; normal: Vec3 } | null;

/**
 * A moved organ must stay inside the body: the engine's bladder (or kidney) is placed by the
 * engine's own body, which is not her or his skin everywhere. Returns the translation (m) that
 * keeps every sampled vertex at least `margin` under the skin (zero if it already is).
 */
export function insideShift(points: ArrayLike<number>, closest: ClosestSkin, margin = 0.008, iterations = 6): Vec3 {
  let t: Vec3 = [0, 0, 0];
  for (let it = 0; it < iterations; it++) {
    let worst = 0;
    let dir: Vec3 = [0, 0, 0];
    // at most ~800 samples (each costs five ray casts)
    const step = 3 * Math.max(1, Math.floor(points.length / 3 / 800));
    for (let i = 0; i < points.length; i += step) {
      const p: Vec3 = [points[i] + t[0], points[i + 1] + t[1], points[i + 2] + t[2]];
      const c = closest(p);
      if (!c) continue;
      const depth = -dot(sub(p, c.point), c.normal);           // > 0: under the skin
      const need = margin - depth;
      if (need > worst) { worst = need; dir = c.normal; }
    }
    if (worst <= 0.0005) break;
    t = [t[0] - dir[0] * worst, t[1] - dir[1] * worst, t[2] - dir[2] * worst];
  }
  return t;
}

/**
 * A closest-skin function: the nearest skin point, and the outward direction there taken from
 * whether the query point is inside the body (ray parity, majority of five rays through the
 * whole skin; a shell's two surfaces count once). Face winding and vertex normals are not used: the source skins have neither
 * consistently outward, and the male skin has doubled patches.
 */
export function closestSkinFrom(
  closestPointToPoint: (p: Vec3) => Vec3 | null,
  hitDistances: (origin: Vec3, dir: Vec3) => number[],
): ClosestSkin {
  // the male source skin is a thin shell (outer and inner surface ~2 mm apart): crossings
  // closer than 6 mm count as one
  const crossings = (o: Vec3, d: Vec3) => {
    const ds = hitDistances(o, d).sort((a, b) => a - b);
    let n = 0, last = -1;
    for (const x of ds) { if (last < 0 || x - last > 0.006) n++; last = x; }
    return n;
  };
  const DIRS: Vec3[] = [norm([1, 0.13, 0.07]), norm([-1, 0.11, -0.05]), norm([0.09, 1, 0.12]), norm([-0.07, -1, 0.1]), norm([0.1, -0.08, 1])];
  return (p) => {
    const c = closestPointToPoint(p);
    if (!c) return null;
    let odd = 0;
    for (const d of DIRS) if (crossings(p, d) % 2 === 1) odd++;
    const inside = odd >= 3;
    const v = sub(c, p), l = Math.hypot(v[0], v[1], v[2]) || 1e-9;
    // inside: the nearest skin lies outward of the point; outside: inward of it
    const n: Vec3 = inside ? [v[0] / l, v[1] / l, v[2] / l] : [-v[0] / l, -v[1] / l, -v[2] / l];
    return { point: c, normal: n };
  };
}
