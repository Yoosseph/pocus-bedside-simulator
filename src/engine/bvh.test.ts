/**
 * The worker's BVH (indirect, serialized, sent back and deserialized onto the original geometry
 * without touching its index) must pick exactly what the old in-place build picked, and refit
 * after a vertex rewrite must keep it exact.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';

THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;

function viaWorkerPath(geometry: THREE.BufferGeometry) {
  // what bvh.worker.ts does, on copies
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute((geometry.getAttribute('position').array as Float32Array).slice(), 3));
  g.setIndex(new THREE.BufferAttribute((geometry.getIndex()!.array as Uint32Array).slice(), 1));
  const s = MeshBVH.serialize(new MeshBVH(g, { indirect: true }), { cloneBuffers: false });
  // what bvhBuilder.ts does with the reply
  return MeshBVH.deserialize({ version: 1, roots: s.roots, index: geometry.getIndex()!.array, indirectBuffer: s.indirectBuffer } as never, geometry, { setIndex: false });
}

function rays(n: number) {
  const out: THREE.Ray[] = [];
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < n; i++) out.push(new THREE.Ray(new THREE.Vector3(r() * 0.2, r() * 0.2, 3), new THREE.Vector3(r() * 0.3, r() * 0.3, -1).normalize()));
  return out;
}

function hits(mesh: THREE.Mesh, list: THREE.Ray[]) {
  const rc = new THREE.Raycaster();
  return list.map((ray) => {
    rc.ray.copy(ray);
    const h = rc.intersectObject(mesh, false)[0];
    return h ? `${h.faceIndex}:${h.distance.toFixed(6)}` : '-';
  });
}

describe('worker BVH', () => {
  it('picks like the in-place build and leaves the index alone', () => {
    const base = new THREE.TorusKnotGeometry(1, 0.3, 200, 32).toNonIndexed();
    const idx = new Uint32Array(base.getAttribute('position').count).map((_, i) => i);
    const make = () => { const g = base.clone(); g.setIndex(new THREE.BufferAttribute(idx.slice(), 1)); return g; };
    const a = make(), b = make();
    a.computeBoundsTree();
    const before = (b.getIndex()!.array as Uint32Array).slice();
    (b as THREE.BufferGeometry & { boundsTree?: MeshBVH }).boundsTree = viaWorkerPath(b);
    expect(b.getIndex()!.array).toEqual(before);
    const list = rays(400);
    const ha = hits(new THREE.Mesh(a), list), hb = hits(new THREE.Mesh(b), list);
    // face indices differ (the in-place build reorders the index), the hit distances must not
    expect(hb.map((x) => x.split(':')[1])).toEqual(ha.map((x) => x.split(':')[1]));
    expect(hb.filter((x) => x !== '-').length).toBeGreaterThan(100);
  });

  it('stays exact after a vertex rewrite and refit', () => {
    const g = new THREE.TorusKnotGeometry(1, 0.3, 120, 24);
    const bvh = viaWorkerPath(g);
    (g as THREE.BufferGeometry & { boundsTree?: MeshBVH }).boundsTree = bvh;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count / 2; i++) pos.setXYZ(i, pos.getX(i) + 0.3, pos.getY(i), pos.getZ(i) + 0.2);
    bvh.refit();
    const ref = g.clone();
    ref.computeBoundsTree();
    const list = rays(400);
    expect(hits(new THREE.Mesh(g), list).map((x) => x.split(':')[1])).toEqual(hits(new THREE.Mesh(ref), list).map((x) => x.split(':')[1]));
  });
});
