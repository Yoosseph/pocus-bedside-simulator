/**
 * The alignment test (CLAUDE.md): Yuriy's engine (loaded unchanged, as tools/load.js does) against
 * the male 3D body (the built GLBs). Fits the engine to the windows' skin, moves the kidneys and
 * bladder, and fails if anything the scan depends on is still more than 10 mm off.
 * Prints the report the handoff quotes. ~10 s (it decodes the skin and organ GLBs).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import type { Manifest, Vec3 } from '../anatomy/manifest';
import { engineAxesToRAS, engineDirToRAS, engineToRAS, fitSimilarity, applySimilarity } from './alignment';
import { fitToSkin, skinGrid } from './fit';
import { bladderMove, kidneyMove, organShape } from './organs';
import type { EngineWindow, V3 } from './types';

const ROOT = resolve(__dirname, '../..');
const ENGINE = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid', 'coach'];

function loadEngine() {
  const ctx: Record<string, unknown> = { console, Math, Date };
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of ENGINE) vm.runInContext(readFileSync(resolve(ROOT, `js/${f}.js`), 'utf8'), ctx, { filename: `${f}.js` });
  const T = ctx.TEE as any;
  T.Renal.setCase({ sex: 'm' });
  return T;
}

async function loadParts(file: string) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(resolve(ROOT, 'public/models/male', file));
  const out = new Map<string, THREE.BufferGeometry>();
  for (const node of doc.getRoot().listNodes()) {
    const prim = node.getMesh()?.listPrimitives()[0];
    if (!prim) continue;
    const pos = prim.getAttribute('POSITION')!, arr = new Float32Array(pos.getCount() * 3), el = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, el); arr.set(el, i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const idx = prim.getIndices();
    if (idx) g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx.getArray()!), 1));
    g.applyMatrix4(new THREE.Matrix4().fromArray(node.getWorldMatrix()));
    out.set(node.getName(), g);
  }
  return out;
}

describe('engine ↔ male body alignment', () => {
  it('fits the windows\' skin and puts the kidneys and bladder where the engine images them', async () => {
    const T = loadEngine();
    const manifest = JSON.parse(readFileSync(resolve(ROOT, 'public/models/male/manifest.json'), 'utf8')) as Manifest;
    // the trunk's skin (the arms' skin is separate parts since the arm split in build_atlas.mjs)
    const skin = (await loadParts(manifest.files.skin.file)).get(manifest.parts.find((p) => p.name === 'Skin')!.key)!;
    skin.boundsTree = new MeshBVH(skin);
    const mesh = new THREE.Mesh(skin, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    mesh.raycast = acceleratedRaycast;
    const rc = new THREE.Raycaster();
    (rc as any).firstHitOnly = true;
    const cast = (o: Vec3, d: Vec3, far: number): Vec3 | null => {
      rc.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); rc.far = far;
      const h = rc.intersectObject(mesh, false)[0];
      return h ? [h.point.x, h.point.y, h.point.z] : null;
    };

    // the same engine numbers the worker reports (engine.worker.ts: init, geometry)
    const P = T.Body.P, yFront = (z: number) => T.Body.skinY(P.X0, z);
    const eng = {
      kidneyRight: T.Renal.kidney('right'), kidneyLeft: T.Renal.kidney('left'),
      xiphoidTip: [P.X0, yFront(P.xiphoid) - P.sternDeep / 2, P.xiphoid] as V3,
      symphysisTop: [P.X0, yFront(P.pubis.z[1]) - (P.pubis.d0 + P.pubis.d1) / 2, P.pubis.z[1]] as V3,
    };
    const lm = manifest.landmarks;
    const rough = fitSimilarity(
      { kidneyRight: engineAxesToRAS(eng.kidneyRight.c), kidneyLeft: engineAxesToRAS(eng.kidneyLeft.c), xiphoidTip: engineAxesToRAS(eng.xiphoidTip), symphysisTop: engineAxesToRAS(eng.symphysisTop) },
      { kidneyRight: lm.kidneyRight, kidneyLeft: lm.kidneyLeft, xiphoidTip: lm.xiphoidTip, symphysisTop: lm.symphysisTop },
    );
    const W = T.TTE.WINDOWS;
    const grid = skinGrid(W, ['ruq', 'luq', 'pelvis']);
    const samples = grid.map((g) => ({ g, s: T.Body.surface(g.u, g.v, W[g.win]) })).filter((x) => x.s)
      .map((x) => ({ win: x.g.win as EngineWindow, p: x.s.p as V3, n: x.s.n as V3 }));
    const before = fitToSkin(rough, samples, [], cast, 0);
    const fit = fitToSkin(rough, samples, [
      { key: 'xiphoidTip', engine: eng.xiphoidTip, body: lm.xiphoidTip, w: 0.25 },
      { key: 'symphysisTop', engine: eng.symphysisTop, body: lm.symphysisTop, w: 0.25 },
    ], cast);

    // organs
    const organs = await loadParts(manifest.files.organs.file);
    const shapeOf = (key: string) => {
      const g = organs.get(key)!;
      const n = g.getAttribute('position').count;
      return organShape(g.getAttribute('position').array, Array.from({ length: n }, (_, i) => i));
    };
    const keyOf = (name: string) => manifest.parts.find((p) => p.name === name)!.key;
    const shifted = (p: Vec3, win: string): Vec3 => { const d = fit.skin[win].shift; return [p[0] + d[0], p[1] + d[1], p[2] + d[2]]; };
    const kidneyTarget = (k: any, win: string) => ({
      c: shifted(engineToRAS(fit.sim, k.c), win), L: engineDirToRAS(fit.sim, k.eL), M: engineDirToRAS(fit.sim, k.eM), A: engineDirToRAS(fit.sim, k.eA),
      length: (2 * k.r[0] * fit.sim.s) / 1000,
    });
    const b = T.Renal.bladder();
    const moves = {
      kidneyRight: kidneyMove(shapeOf(keyOf('Right kidney')), kidneyTarget(eng.kidneyRight, 'ruq')),
      kidneyLeft: kidneyMove(shapeOf(keyOf('Left kidney')), kidneyTarget(eng.kidneyLeft, 'luq')),
      bladder: bladderMove(shapeOf(keyOf('Urinary bladder')), { c: shifted(engineToRAS(fit.sim, b.c), 'pelvis'), volume: b.mL * 1e-6 * fit.sim.s ** 3 }),
    };
    // after the move: the moved organ's centre against the engine's
    const after = (key: string, mv: { matrix: number[] }, target: Vec3) => {
      const g = organs.get(key)!.clone().applyMatrix4(new THREE.Matrix4().fromArray(mv.matrix));
      const s = organShape(g.getAttribute('position').array, Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
      return Math.round(Math.hypot(s.c[0] - target[0], s.c[1] - target[1], s.c[2] - target[2]) * 1000);
    };
    const report = {
      scale: +fit.sim.s.toFixed(3),
      iterations: fit.iterations,
      skinBefore: before.skin,
      skinAfter: fit.skin,
      landmarksMm: fit.landmarksMm,
      organs: Object.fromEntries(Object.entries(moves).map(([k, m]) => [k, { before: m.offsetMm, angleDeg: m.angleDeg, scale: m.scale, moved: m.moved }])),
      organsAfterMm: {
        kidneyRight: after(keyOf('Right kidney'), moves.kidneyRight, kidneyTarget(eng.kidneyRight, 'ruq').c),
        kidneyLeft: after(keyOf('Left kidney'), moves.kidneyLeft, kidneyTarget(eng.kidneyLeft, 'luq').c),
        bladder: after(keyOf('Urinary bladder'), moves.bladder, shifted(engineToRAS(fit.sim, b.c), 'pelvis')),
      },
      roughLandmarksMm: rough.residualMm,
    };
    console.log('ALIGNMENT', JSON.stringify(report, null, 1));
    void applySimilarity;

    for (const w of Object.values(fit.skin)) {
      expect(w.hits).toBe(w.samples);
      // a uniform depth offset is carried by the probe snapping to the skin (and the organs with
      // it); what must stay small is the window's shape mismatch around that mean
      expect(w.sdMm).toBeLessThan(10);
    }
    for (const v of Object.values(report.organsAfterMm)) expect(v).toBeLessThanOrEqual(10);
  }, 60_000);
});
