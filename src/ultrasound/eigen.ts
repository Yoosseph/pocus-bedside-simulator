/**
 * Eigen-decomposition of a small symmetric matrix by cyclic Jacobi rotations (organs.ts: the
 * principal axes of an organ; alignment.ts: Horn's quaternion).
 */
export interface JacobiOptions {
  /** most sweeps over the off-diagonal */
  sweeps: number;
  /** stop once the sum of squared off-diagonal entries falls below this */
  offTol: number;
  /** skip a rotation whose off-diagonal entry is below this */
  skipTol: number;
}

/**
 * Diagonalise the symmetric n×n matrix A (A is not modified). Returns the eigenvalues (the
 * diagonal after the last sweep) and V, whose columns are the matching unit eigenvectors.
 */
export function jacobiEigen(A: number[][], { sweeps, offTol, skipTol }: JacobiOptions): { values: number[]; V: number[][] } {
  const n = A.length;
  const a = A.map((r) => r.slice());
  const V: number[][] = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < sweeps; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (off < offTol) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < skipTol) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
  }
  return { values: a.map((r, i) => r[i]), V };
}

/** column i of V */
export const eigenvector = (V: number[][], i: number) => V.map((r) => r[i]);
