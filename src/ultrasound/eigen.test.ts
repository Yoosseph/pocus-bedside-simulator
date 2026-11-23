import { describe, expect, test } from 'vitest';
import { eigenvector, jacobiEigen } from './eigen';

const OPTS = { sweeps: 60, offTol: 1e-20, skipTol: 1e-18 };
const mulVec = (A: number[][], v: number[]) => A.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));

describe('jacobiEigen', () => {
  test('diagonal matrix: eigenvalues are the diagonal, V is the identity', () => {
    const { values, V } = jacobiEigen([[3, 0, 0], [0, 1, 0], [0, 0, 2]], OPTS);
    expect(values).toEqual([3, 1, 2]);
    expect(V).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
  });

  test('A·v = λ·v for every eigenpair of a symmetric 4×4, and does not modify A', () => {
    const A = [[4, 1, -2, 0.5], [1, 3, 0.2, 1], [-2, 0.2, 5, -1], [0.5, 1, -1, 2]];
    const copy = A.map((r) => r.slice());
    const { values, V } = jacobiEigen(A, OPTS);
    expect(A).toEqual(copy);
    values.forEach((lambda, i) => {
      const v = eigenvector(V, i);
      expect(Math.hypot(...v)).toBeCloseTo(1, 12);
      mulVec(A, v).forEach((x, k) => expect(x).toBeCloseTo(lambda * v[k], 10));
    });
  });
});
