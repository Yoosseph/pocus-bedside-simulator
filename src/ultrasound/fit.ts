/**
 * Phase 3 alignment: one similarity (rotation, uniform scale, translation) that puts Yuriy's
 * engine body on the 3D body where it matters — the skin of the three scanning windows — and the
 * organ moves for what a rigid fit cannot match (kidneys, bladder).
 *
 * The fit is an ICP on the windows' skin. The engine's skin is sampled on a grid of window
 * states (Body.surface: point + inward normal). Each sample is mapped onto the body with the
 * current fit, a ray is cast along its normal to the mesh skin, and the hit is its partner. The
 * pairs (each window weighted equally) plus the two bony midline landmarks (xiphoid tip, top of
 * the symphysis; lower weight, they hold the rotation) are refitted; a few rounds converge.
 * The kidneys are deliberately not in the fit: they are moved to the engine instead (organs.ts).
 *
 * Everything here is pure math on plain arrays, run in the browser and in the alignment test.
 */
import type { Vec3 } from '../anatomy/manifest';
import { applySimilarity, engineAxesToRAS, engineDirToRAS, engineToRAS, fitPairs, type Pair, type Similarity } from './alignment';
import type { EngineWindow, V3 } from './types';

export interface SkinSample { win: EngineWindow; p: V3; n: V3 }
export interface FitLandmark { key: string; engine: V3; body: Vec3; w: number }
/** first hit on the mesh skin along a ray, body RAS metres (null: no skin within `far`) */
export type CastSkin = (origin: Vec3, dir: Vec3, far: number) => Vec3 | null;

export interface WindowFit {
  samples: number; hits: number; rmsMm: number; maxMm: number; meanMm: number;
  /** what remains after the mean is taken out (the window's shape mismatch) */
  sdMm: number;
  /**
   * The window's mean skin offset as a vector (body RAS, m): the probe sits on the mesh skin, so
   * at this window the scan plane is carried by about this much; the organs it images are
   * carried with it (organs.ts) so they stay where the image shows them.
   */
  shift: Vec3;
}
export interface FitResult {
  sim: Similarity;
  /** engine skin vs mesh skin along the engine normal, per window (mesh deeper = positive) */
  skin: Record<string, WindowFit>;
  landmarksMm: Record<string, number>;
  iterations: number;
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** distance along the engine normal from the engine skin to the mesh skin, per sample (m) */
function measure(sim: Similarity, skin: SkinSample[], cast: CastSkin) {
  return skin.map((s) => {
    const q = engineToRAS(sim, s.p), d = engineDirToRAS(sim, s.n);
    const o: Vec3 = [q[0] - d[0] * 0.08, q[1] - d[1] * 0.08, q[2] - d[2] * 0.08];
    const h = cast(o, d, 0.16);
    return h ? { s, h, along: dot([h[0] - q[0], h[1] - q[1], h[2] - q[2]], d) } : { s, h: null, along: 0 };
  });
}

export function fitToSkin(initial: Similarity, skin: SkinSample[], landmarks: FitLandmark[], cast: CastSkin, iterations = 8): FitResult {
  let sim = initial;
  const per = new Map<string, number>();
  for (const s of skin) per.set(s.win, (per.get(s.win) ?? 0) + 1);
  let it = 0;
  for (; it < iterations; it++) {
    const m = measure(sim, skin, cast);
    const pairs: Pair[] = [];
    for (const x of m) if (x.h) pairs.push({ src: engineAxesToRAS(x.s.p), dst: x.h, w: 1 / per.get(x.s.win)! });
    for (const l of landmarks) pairs.push({ src: engineAxesToRAS(l.engine), dst: l.body, w: l.w, key: l.key });
    const next = fitPairs(pairs);
    const moved = Math.abs(next.s - sim.s) + Math.hypot(next.t[0] - sim.t[0], next.t[1] - sim.t[1], next.t[2] - sim.t[2]);
    sim = next;
    if (moved < 2e-5) { it++; break; }
  }
  const m = measure(sim, skin, cast);
  const skinRep: Record<string, WindowFit> = {};
  for (const w of per.keys()) {
    const xs = m.filter((x) => x.s.win === w), hit = xs.filter((x) => x.h).map((x) => x.along * 1000);
    const rms = Math.sqrt(hit.reduce((a, b) => a + b * b, 0) / Math.max(1, hit.length));
    const mean = hit.reduce((a, b) => a + b, 0) / Math.max(1, hit.length);
    const nd = [0, 0, 0];
    for (const x of xs) { const d = engineDirToRAS(sim, x.s.n); nd[0] += d[0]; nd[1] += d[1]; nd[2] += d[2]; }
    const l = Math.hypot(nd[0], nd[1], nd[2]) || 1;
    skinRep[w] = {
      samples: xs.length, hits: hit.length, rmsMm: +rms.toFixed(1), maxMm: +Math.max(0, ...hit.map(Math.abs)).toFixed(1), meanMm: +mean.toFixed(1),
      sdMm: +Math.sqrt(Math.max(0, rms * rms - mean * mean)).toFixed(1),
      shift: [(nd[0] / l) * mean / 1000, (nd[1] / l) * mean / 1000, (nd[2] / l) * mean / 1000],
    };
  }
  const landmarksMm: Record<string, number> = {};
  for (const l of landmarks) {
    const p = applySimilarity(sim, engineAxesToRAS(l.engine));
    landmarksMm[l.key] = Math.round(Math.hypot(p[0] - l.body[0], p[1] - l.body[1], p[2] - l.body[2]) * 1000);
  }
  return { sim, skin: skinRep, landmarksMm, iterations: it };
}

/** the window states whose skin the fit samples: an n×n grid over each window's (u, v) range */
export function skinGrid(windows: Record<string, { id: EngineWindow; u: [number, number]; v: [number, number] }>, ids: EngineWindow[], n = 7) {
  const out: { win: EngineWindow; u: number; v: number }[] = [];
  for (const id of ids) {
    const w = windows[id];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      // stay 10 % inside the range: the window's edges run onto the ribs and the bed
      const fu = 0.1 + (0.8 * i) / (n - 1), fv = 0.1 + (0.8 * j) / (n - 1);
      out.push({ win: id, u: w.u[0] + (w.u[1] - w.u[0]) * fu, v: w.v[0] + (w.v[1] - w.v[0]) * fv });
    }
  }
  return out;
}
