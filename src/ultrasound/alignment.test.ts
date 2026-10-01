import { describe, expect, it } from 'vitest';
import { applySimilarity, engineAxesToRAS, engineDirToRAS, fitSimilarity, invertSimilarity, rasToEngine, engineToRAS } from './alignment';
import type { Vec3 } from '../anatomy/manifest';

describe('similarity fit', () => {
  it('recovers a known rotation, scale and translation', () => {
    const th = 0.3, c = Math.cos(th), s = Math.sin(th);
    const R = [c, -s, 0, s, c, 0, 0, 0, 1];
    const truth = { R, s: 1.13, t: [0.01, -0.2, 1.3] as Vec3, residualMm: {} };
    const src: Record<string, Vec3> = { a: [0.1, 0, 0], b: [0, 0.2, 0.05], c: [-0.05, 0.03, -0.3], d: [0.02, -0.1, 0.12] };
    const dst = Object.fromEntries(Object.entries(src).map(([k, p]) => [k, applySimilarity(truth, p)])) as Record<string, Vec3>;
    const fit = fitSimilarity(src, dst);
    expect(fit.s).toBeCloseTo(1.13, 6);
    fit.R.forEach((x, i) => expect(x).toBeCloseTo(R[i], 6));
    Object.values(fit.residualMm).forEach((r) => expect(r).toBe(0));
    const q = applySimilarity(fit, [0.3, 0.1, -0.2]);
    invertSimilarity(fit, q).forEach((x, i) => expect(x).toBeCloseTo([0.3, 0.1, -0.2][i], 9));
  });
  it('maps the left-handed engine axes to RAS by flipping x', () => {
    expect(engineAxesToRAS([-98, -58, -175])).toEqual([0.098, -0.058, -0.175]);
    const id = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], s: 1, t: [0, 0, 0] as Vec3, residualMm: {} };
    expect(engineDirToRAS(id, [1, 0, 0])).toEqual([-1, 0, 0]);
    rasToEngine(id, engineToRAS(id, [10, 20, 30])).forEach((x, i) => expect(x).toBeCloseTo([10, 20, 30][i], 9));
  });
});
