/**
 * The alignment test (see docs/CONTRIBUTING.md): Yuriy's engine (loaded unchanged, as tools/load.js does) against
 * the male 3D body (the built GLBs). Fits the engine to the windows' skin, moves the kidneys and
 * bladder, and fails if anything the scan depends on is still more than 10 mm off.
 * Prints the report the handoff quotes. ~10 s (it decodes the skin and organ GLBs).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import type { Manifest, Vec3 } from '../anatomy/manifest';
import { engineAxesToRAS, engineDirToRAS, engineToRAS, fitSimilarity, applySimilarity } from './alignment';
import { fitToSkin, skinGrid } from './fit';
import { bladderMove, closestSkinFrom, insideShift, kidneyMove, organShape } from './organs';
import type { EngineWindow, V3 } from './types';

const ROOT = resolve(__dirname, '../..');
const ENGINE = ['vec', 'anatomy', 'body', 'gastric', 'abdomen', 'echo', 'tte', 'windows', 'renal', 'bladder', 'views', 'canonical', 'fluid', 'coach'];

function loadEngine(sex: 'm' | 'f') {
  const ctx: Record<string, unknown> = { console, Math, Date };
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of ENGINE) vm.runInContext(readFileSync(resolve(ROOT, `js/${f}.js`), 'utf8'), ctx, { filename: `${f}.js` });
  const T = ctx.TEE as any;
  T.Renal.setCase({ sex });
  return T;
}

async function loadParts(file: string, sex: string) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(resolve(ROOT, 'public/models', sex, file));
  const out = new Map<string, THREE.BufferGeometry>();
  for (const node of doc.getRoot().listNodes()) {
    const prim = node.getMesh()?.listPrimitives()[0];
    if (!prim) continue;
    const pos = prim.getAttribute('POSITION')!, arr = new Float32Array(pos.getCount() * 3), el = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, el); arr.set(el, i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const nor = prim.getAttribute('NORMAL');
    if (nor) { const na = new Float32Array(nor.getCount() * 3); for (let i = 0; i < nor.getCount(); i++) { nor.getElement(i, el); na.set(el, i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(na, 3)); }
    const idx = prim.getIndices();
    if (idx) g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx.getArray()!), 1));
    g.applyMatrix4(new THREE.Matrix4().fromArray(node.getWorldMatrix()));
    out.set(node.getName(), g);
  }
  return out;
}

describe.each(['male', 'female'] as const)('engine ↔ %s body alignment', (sex) => {
  it('fits the windows\' skin and puts the kidneys and bladder where the engine images them', async () => {
    const T = loadEngine(sex === 'female' ? 'f' : 'm');
    const manifest = JSON.parse(readFileSync(resolve(ROOT, `public/models/${sex}/manifest.json`), 'utf8')) as Manifest;
    // the trunk's skin (the arms' skin is separate parts since the arm split in build_atlas.mjs)
    const skinParts = await loadParts(manifest.files.skin.file, sex);
    const skin = skinParts.get(manifest.parts.find((p) => p.name === 'Skin')!.key)!;
    // the whole skin surface (trunk + the arms' skin) closes the arm holes for the parity test
    const whole = new THREE.Mesh(mergeGeometries(manifest.parts.filter((p) => /^Skin/.test(p.name)).map((p) => skinParts.get(p.key)!.clone().deleteAttribute('normal')), false)!, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    whole.geometry.boundsTree = new MeshBVH(whole.geometry);
    whole.raycast = acceleratedRaycast;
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

    // organs: each a group of parts (her kidneys come with their inner parts), moved as one, then
    // kept inside the skin (insideShift) exactly as Engine.moveOrgans does
    const organs = await loadParts(manifest.files.organs.file, sex);
    const keyOf = (name: string) => manifest.parts.find((p) => p.name === name)!.key;
    const groups = manifest.groups ?? { kidneyRight: [keyOf('Right kidney')], kidneyLeft: [keyOf('Left kidney')], bladder: [keyOf('Urinary bladder')] };
    const verts = (keys: string[]) => {
      const arrs = keys.map((k) => organs.get(k)!.getAttribute('position').array as Float32Array);
      const out = new Float32Array(arrs.reduce((n, a) => n + a.length, 0));
      let o = 0;
      for (const a of arrs) { out.set(a, o); o += a.length; }
      return out;
    };
    const shapeOfV = (v: Float32Array) => organShape(v, Array.from({ length: v.length / 3 }, (_, i) => i));
    const shifted = (p: Vec3, win: string): Vec3 => { const d = fit.skin[win].shift; return [p[0] + d[0], p[1] + d[1], p[2] + d[2]]; };
    const kidneyTarget = (k: any, win: string) => ({
      c: shifted(engineToRAS(fit.sim, k.c), win), L: engineDirToRAS(fit.sim, k.eL), M: engineDirToRAS(fit.sim, k.eM), A: engineDirToRAS(fit.sim, k.eA),
      length: (2 * k.r[0] * fit.sim.s) / 1000,
    });
    const b = T.Renal.bladder();
    if (process.env.ALIGN_DEBUG) console.log('BLADDER', sex, JSON.stringify({ engineC: b.c, ax: b.ax, mL: b.mL, targetRAS: shifted(engineToRAS(fit.sim, b.c), 'pelvis'), mesh: shapeOfV(verts(groups.bladder)) }));
    const targets = {
      kidneyRight: kidneyTarget(eng.kidneyRight, 'ruq').c, kidneyLeft: kidneyTarget(eng.kidneyLeft, 'luq').c, bladder: shifted(engineToRAS(fit.sim, b.c), 'pelvis'),
    };
    const moves = {
      kidneyRight: kidneyMove(shapeOfV(verts(groups.kidneyRight)), kidneyTarget(eng.kidneyRight, 'ruq')),
      kidneyLeft: kidneyMove(shapeOfV(verts(groups.kidneyLeft)), kidneyTarget(eng.kidneyLeft, 'luq')),
      bladder: bladderMove(shapeOfV(verts(groups.bladder)), { c: targets.bladder, volume: b.mL * 1e-6 * fit.sim.s ** 3 }),
    };
    const target = {};
    const rcAll = new THREE.Raycaster();
    const closest = closestSkinFrom((p) => {
      const hit = (skin.boundsTree as MeshBVH).closestPointToPoint(new THREE.Vector3(...p), target as any);
      return hit ? [hit.point.x, hit.point.y, hit.point.z] : null;
    }, (o, d) => { rcAll.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); rcAll.far = 3; return rcAll.intersectObject(whole, false).map((h) => h.distance); });
    // after the move (and the push back inside the body): the organ's centre against the engine's
    const after = (keys: string[], mv: { matrix: number[] }, c: Vec3) => {
      const m = new THREE.Matrix4().fromArray(mv.matrix), v = verts(keys), q = new THREE.Vector3();
      for (let i = 0; i < v.length; i += 3) q.set(v[i], v[i + 1], v[i + 2]).applyMatrix4(m).toArray(v, i);
      if (process.env.ALIGN_DEBUG) {
        let worst = -1, at = null as any;
        for (let i = 0; i < v.length; i += 12) { const p: Vec3 = [v[i], v[i + 1], v[i + 2]]; const c2 = closest(p); if (!c2) continue; const d = -((p[0] - c2.point[0]) * c2.normal[0] + (p[1] - c2.point[1]) * c2.normal[1] + (p[2] - c2.point[2]) * c2.normal[2]); if (0.008 - d > worst) { worst = 0.008 - d; at = { p, c2, d }; } }
        console.log('WORST', sex, keys.length, JSON.stringify(at));
        if (at) { for (const d of [[1, 0.13, 0.07], [-1, 0.11, -0.05], [0.09, 1, 0.12], [-0.07, -1, 0.1], [0.1, -0.08, 1]]) { rcAll.set(new THREE.Vector3(...at.p), new THREE.Vector3(...d).normalize()); rcAll.far = 3; console.log('  ray', d.join(','), rcAll.intersectObject(whole, false).map((h) => h.distance.toFixed(3)).join(',')); } }
      }
      const t = insideShift(v, closest);
      for (let i = 0; i < v.length; i += 3) { v[i] += t[0]; v[i + 1] += t[1]; v[i + 2] += t[2]; }
      const s = shapeOfV(v);
      return { centreMm: Math.round(Math.hypot(s.c[0] - c[0], s.c[1] - c[1], s.c[2] - c[2]) * 1000), insideMm: Math.round(Math.hypot(...t) * 1000) };
    };
    const report = {
      sex,
      scale: +fit.sim.s.toFixed(3),
      iterations: fit.iterations,
      skinBefore: before.skin,
      skinAfter: Object.fromEntries(Object.entries(fit.skin).map(([w, f]) => [w, { meanMm: f.meanMm, sdMm: f.sdMm, maxMm: f.maxMm, hits: `${f.hits}/${f.samples}` }])),
      landmarksMm: fit.landmarksMm,
      organs: Object.fromEntries(Object.entries(moves).map(([k, m]) => [k, { before: m.offsetMm, angleDeg: m.angleDeg, scale: m.scale, moved: m.moved }])),
      organsAfter: {
        kidneyRight: after(groups.kidneyRight, moves.kidneyRight, targets.kidneyRight),
        kidneyLeft: after(groups.kidneyLeft, moves.kidneyLeft, targets.kidneyLeft),
        bladder: after(groups.bladder, moves.bladder, targets.bladder),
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
    for (const v of Object.values(report.organsAfter)) expect(v.centreMm).toBeLessThanOrEqual(10);
  }, 60_000);
});
